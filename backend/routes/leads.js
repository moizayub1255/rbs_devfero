const router = require('express').Router();
const supabase = require('../config/supabase');
const { requireAuth, requirePermission } = require('../middleware/auth');

router.use(requireAuth, requirePermission('leads'));

// GET /api/leads?search=&type=&stage=&assigned_to=&created_by=
router.get('/', async (req, res) => {
  const { search, type, stage, assigned_to, created_by } = req.query;
  let query = supabase
    .from('leads')
    .select('*, assignee:assigned_to(id, full_name), creator:created_by(id, full_name)')
    .order('created_at', { ascending: false });

  if (!['admin', 'manager'].includes(req.user.role)) query = query.eq('assigned_to', req.user.id);
  if (search) query = query.or(`name.ilike.%${search}%,business.ilike.%${search}%`);
  if (type && type !== 'all') query = query.eq('type', type);
  if (stage && stage !== 'all') query = query.eq('stage', stage);
  if (assigned_to && assigned_to !== 'all') query = query.eq('assigned_to', assigned_to);
  if (created_by && created_by !== 'all') query = query.eq('created_by', created_by);

  const { data, error } = await query;
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

// GET /api/leads/stats
router.get('/stats', async (req, res) => {
  let query = supabase.from('leads').select('stage');
  if (!['admin', 'manager'].includes(req.user.role)) query = query.eq('assigned_to', req.user.id);
  const { data, error } = await query;
  if (error) return res.status(500).json({ message: error.message });

  const stats = { total: data.length, new: 0, contacted: 0, quoted: 0, negotiating: 0, lost: 0, no_stage: 0 };
  data.forEach((l) => { stats[l.stage] = (stats[l.stage] || 0) + 1; });
  res.json(stats);
});

// POST /api/leads
router.post('/', async (req, res) => {
  const payload = { ...req.body, created_by: req.user.id };
  const { data, error } = await supabase.from('leads').insert([payload]).select().single();
  if (error) return res.status(500).json({ message: error.message });
  res.status(201).json(data);
});

// PUT /api/leads/:id
router.put('/:id', async (req, res) => {
  const updates = { ...req.body, updated_at: new Date().toISOString() };
  const { data, error } = await supabase.from('leads').update(updates).eq('id', req.params.id).select().single();
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

// DELETE /api/leads/:id
router.delete('/:id', async (req, res) => {
  const { error } = await supabase.from('leads').delete().eq('id', req.params.id);
  if (error) return res.status(500).json({ message: error.message });
  res.json({ message: 'Lead deleted' });
});

module.exports = router;
