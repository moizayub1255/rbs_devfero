const router = require('express').Router();
const supabase = require('../config/supabase');
const { requireAuth, requirePermission } = require('../middleware/auth');

router.use(requireAuth, requirePermission('payroll'));

async function myEmployeeId(userId) {
  const { data } = await supabase.from('employees').select('id').eq('user_id', userId).single();
  return data?.id || null;
}

// GET /api/payroll?search=&month=
router.get('/', async (req, res) => {
  const { search, month } = req.query;
  let query = supabase.from('payroll').select('*, employees(id, name, department)').order('created_at', { ascending: false });

  if (!['admin', 'manager'].includes(req.user.role)) {
    const empId = await myEmployeeId(req.user.id);
    query = query.eq('employee_id', empId || '00000000-0000-0000-0000-000000000000');
  }
  if (month) query = query.eq('month', month);

  const { data, error } = await query;
  if (error) return res.status(500).json({ message: error.message });
  const filtered = search ? data.filter((r) => r.employees?.name?.toLowerCase().includes(search.toLowerCase())) : data;
  res.json(filtered);
});

// POST /api/payroll — admin/manager only
router.post('/', async (req, res) => {
  if (!['admin', 'manager'].includes(req.user.role)) return res.status(403).json({ message: 'Not allowed' });
  const { employee_id, month, base, bonus, deduction, status } = req.body;
  const { data, error } = await supabase
    .from('payroll')
    .insert([{ employee_id, month, base, bonus, deduction, status }])
    .select('*, employees(name, department)')
    .single();
  if (error) return res.status(500).json({ message: error.message });
  res.status(201).json(data);
});

// PUT /api/payroll/:id
router.put('/:id', async (req, res) => {
  if (!['admin', 'manager'].includes(req.user.role)) return res.status(403).json({ message: 'Not allowed' });
  const { data, error } = await supabase
    .from('payroll')
    .update(req.body)
    .eq('id', req.params.id)
    .select('*, employees(name, department)')
    .single();
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

// GET /api/payroll/export/csv
router.get('/export/csv', async (req, res) => {
  const { data, error } = await supabase.from('payroll').select('*, employees(name)');
  if (error) return res.status(500).json({ message: error.message });
  const rows = data.map((r) => [r.employees?.name, r.month, r.base, r.bonus, r.deduction, r.net_pay, r.status].join(','));
  const csv = ['Employee,Month,Base,Bonus,Deduction,NetPay,Status', ...rows].join('\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename=payroll.csv');
  res.send(csv);
});

module.exports = router;
