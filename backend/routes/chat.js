const router = require('express').Router();
const supabase = require('../config/supabase');
const { requireAuth, requirePermission } = require('../middleware/auth');

router.use(requireAuth, requirePermission('team_chat'));

// GET /api/chat/channels — only channels visible to this user's department/role
router.get('/channels', async (req, res) => {
  const { data, error } = await supabase.from('chat_channels').select('*').order('name');
  if (error) return res.status(500).json({ message: error.message });

  const isAdmin = ['admin', 'manager'].includes(req.user.role);
  const allowedOverride = req.user.permissions?.allowed_channels;

  const visible = data.filter((c) => {
    if (isAdmin) return true;
    if (Array.isArray(allowedOverride) && allowedOverride.length > 0) return allowedOverride.includes(c.key);
    return c.departments.length === 0 || c.departments.includes(req.user.department);
  });
  res.json(visible);
});

// GET /api/chat/channels/:id/messages
router.get('/channels/:id/messages', async (req, res) => {
  const { data, error } = await supabase
    .from('channel_messages')
    .select('*, sender:sender_id(id, full_name, avatar_url)')
    .eq('channel_id', req.params.id)
    .order('created_at', { ascending: true })
    .limit(200);
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

// GET /api/chat/dm/:userId — conversation history with another user
router.get('/dm/:userId', async (req, res) => {
  const other = req.params.userId;
  const { data, error } = await supabase
    .from('direct_messages')
    .select('*')
    .or(
      `and(sender_id.eq.${req.user.id},receiver_id.eq.${other}),and(sender_id.eq.${other},receiver_id.eq.${req.user.id})`
    )
    .order('created_at', { ascending: true })
    .limit(300);
  if (error) return res.status(500).json({ message: error.message });

  // Mark incoming messages as seen
  await supabase
    .from('direct_messages')
    .update({ status: 'seen' })
    .eq('sender_id', other)
    .eq('receiver_id', req.user.id)
    .neq('status', 'seen');

  res.json(data);
});

// GET /api/chat/conversations — list of users the current user has DM'd, with last message
router.get('/conversations', async (req, res) => {
  const { data, error } = await supabase
    .from('direct_messages')
    .select('*')
    .or(`sender_id.eq.${req.user.id},receiver_id.eq.${req.user.id}`)
    .order('created_at', { ascending: false });
  if (error) return res.status(500).json({ message: error.message });

  const map = new Map();
  data.forEach((m) => {
    const otherId = m.sender_id === req.user.id ? m.receiver_id : m.sender_id;
    if (!map.has(otherId)) map.set(otherId, m);
  });
  res.json([...map.entries()].map(([userId, lastMessage]) => ({ userId, lastMessage })));
});

module.exports = router;
