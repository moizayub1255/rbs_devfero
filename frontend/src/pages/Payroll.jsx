import { useEffect, useState } from 'react';
import { Pencil, Download } from 'lucide-react';
import { payrollApi, employeesApi } from '../services/endpoints';
import { useAuth } from '../context/AuthContext';
import DataTable from '../components/common/DataTable';
import Toolbar from '../components/common/Toolbar';
import Modal from '../components/common/Modal';
import Badge from '../components/common/Badge';
import { downloadCsv } from '../utils/downloadCsv';

const emptyForm = { employee_id: '', month: '', base: '', bonus: '0', deduction: '0', status: 'pending' };

export default function Payroll() {
  const { isAdminLike } = useAuth();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [employees, setEmployees] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);

  const load = () => { setLoading(true); payrollApi.list({ search }).then(({ data }) => setRows(data)).finally(() => setLoading(false)); };
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [search]);
  useEffect(() => { if (isAdminLike) employeesApi.list().then(({ data }) => setEmployees(data)); }, []);

  const openAdd = () => { setForm(emptyForm); setEditingId(null); setModalOpen(true); };
  const openEdit = (row) => {
    setForm({ employee_id: row.employee_id, month: row.month, base: row.base, bonus: row.bonus, deduction: row.deduction, status: row.status });
    setEditingId(row.id);
    setModalOpen(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    const payload = { ...form, base: Number(form.base) || 0, bonus: Number(form.bonus) || 0, deduction: Number(form.deduction) || 0 };
    if (editingId) await payrollApi.update(editingId, payload);
    else await payrollApi.create(payload);
    setModalOpen(false);
    load();
  };

  const columns = [
    ...(isAdminLike ? [{ key: 'name', header: 'Employee', render: (r) => r.employees?.name }] : []),
    { key: 'month', header: 'Month' },
    { key: 'base', header: 'Base' },
    { key: 'bonus', header: 'Bonus' },
    { key: 'deduction', header: 'Deduction' },
    { key: 'net_pay', header: 'Net Pay' },
    { key: 'status', header: 'Status', render: (r) => <Badge status={r.status} /> },
    ...(isAdminLike ? [{
      key: 'actions', header: '', render: (r) => (
        <button className="btn-ghost !p-2" onClick={(e) => { e.stopPropagation(); openEdit(r); }}><Pencil size={15} /></button>
      ),
    }] : [{
      key: 'download', header: '', render: () => (
        <button className="btn-ghost !p-2" onClick={(e) => { e.stopPropagation(); downloadCsv('/payroll/export/csv', 'payroll.csv'); }}><Download size={15} /></button>
      ),
    }]),
  ];

  return (
    <div>
      <Toolbar
        search={search} onSearchChange={setSearch} placeholder="Search by employee…"
        onAdd={isAdminLike ? openAdd : undefined} addLabel="Add Payroll"
        onExport={() => downloadCsv('/payroll/export/csv', 'payroll.csv')}
      />
      <DataTable columns={columns} rows={rows} loading={loading} emptyText="No payroll records yet" />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Payroll' : 'Add Payroll'}>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label">Employee</label>
            <select required className="input" value={form.employee_id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })}>
              <option value="">Select employee…</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Month</label>
            <input required type="month" className="input" value={form.month} onChange={(e) => setForm({ ...form, month: e.target.value })} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div><label className="label">Base</label><input type="number" className="input" value={form.base} onChange={(e) => setForm({ ...form, base: e.target.value })} /></div>
            <div><label className="label">Bonus</label><input type="number" className="input" value={form.bonus} onChange={(e) => setForm({ ...form, bonus: e.target.value })} /></div>
            <div><label className="label">Deduction</label><input type="number" className="input" value={form.deduction} onChange={(e) => setForm({ ...form, deduction: e.target.value })} /></div>
          </div>
          <div>
            <label className="label">Status</label>
            <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="pending">Pending</option>
              <option value="paid">Paid</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button className="btn-primary">{editingId ? 'Save Changes' : 'Add Payroll'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
