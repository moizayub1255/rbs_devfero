const router = require('express').Router();
const supabase = require('../config/supabase');
const { requireAuth, requirePermission } = require('../middleware/auth');
const { notifyUser } = require('../utils/notify');

router.use(requireAuth, requirePermission('tasks'));

// GET /api/tasks?search=
router.get('/', async (req, res) => {
  const { search } = req.query;
  let query = supabase
    .from('tasks')
    .select('*, assignee:assigned_to(id, full_name), assigner:assigned_by(id, full_name)')
    .order('created_at', { ascending: false });

  if (!['admin', 'manager'].includes(req.user.role)) {
    query = query.or(`assigned_to.eq.${req.user.id},assigned_by.eq.${req.user.id}`);
  }
  if (search) query = query.ilike('description', `%${search}%`);

  const { data, error } = await query;
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

// POST /api/tasks
router.post('/', async (req, res) => {
  const payload = { ...req.body, assigned_by: req.body.assigned_by || req.user.id };
  const { data, error } = await supabase.from('tasks').insert([payload]).select('*, assignee:assigned_to(id, full_name)').single();
  if (error) return res.status(500).json({ message: error.message });

  if (data.assigned_to && data.assigned_to !== req.user.id) {
    const io = req.app.get('io');
    await notifyUser(io, data.assigned_to, {
      type: 'task', title: 'New task assigned', message: data.description, related_id: data.id,
    });
  }
  res.status(201).json(data);
});

// PUT /api/tasks/:id
router.put('/:id', async (req, res) => {
  const updates = { ...req.body, updated_at: new Date().toISOString() };
  const { data, error } = await supabase.from('tasks').update(updates).eq('id', req.params.id).select('*, assignee:assigned_to(id, full_name)').single();
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

// DELETE /api/tasks/:id
router.delete('/:id', async (req, res) => {
  const { error } = await supabase.from('tasks').delete().eq('id', req.params.id);
  if (error) return res.status(500).json({ message: error.message });
  res.json({ message: 'Task deleted' });
});

module.exports = router;
