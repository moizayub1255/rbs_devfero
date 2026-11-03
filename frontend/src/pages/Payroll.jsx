import { useEffect, useState } from "react";
import { Pencil, Download, StickyNote, Trash2 } from "lucide-react";
import { payrollApi, employeesApi } from "../services/endpoints";
import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../context/NotificationContext";
import { getErrorMessage } from "../utils/apiError";
import { downloadCsv } from "../utils/downloadCsv";
import DataTable from "../components/common/DataTable";
import Toolbar from "../components/common/Toolbar";
import Modal from "../components/common/Modal";
import Badge from "../components/common/Badge";
import ConfirmDialog from "../components/common/ConfirmDialog";

const emptyForm = {
  employee_id: "",
  month: "",
  period_start: "",
  period_end: "",
  transfer_date: "",
  base: "",
  bonus: "0",
  commission: "0",
  commission_month: "",
  deduction: "0",
  status: "pending",
  admin_note: "",
};

const getCurrentMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

export default function Payroll() {
  const { isAdminLike, user } = useAuth();
  const { pushToast } = useNotifications();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth);
  const [employees, setEmployees] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [noteRow, setNoteRow] = useState(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deleteRow, setDeleteRow] = useState(null);

  const load = (month = selectedMonth) => {
    setLoading(true);
    payrollApi
      .list({ search, month })
      .then(({ data }) => setRows(data))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [search, selectedMonth]);
  useEffect(() => {
    if (isAdminLike) employeesApi.list().then(({ data }) => setEmployees(data));
  }, []);

  const exportPayroll = () =>
    downloadCsv(
      `/payroll/export/csv?month=${encodeURIComponent(selectedMonth)}`,
      `payroll-${selectedMonth}.csv`,
    );

  const openAdd = () => {
    setForm({ ...emptyForm, month: selectedMonth });
    setEditingId(null);
    setModalOpen(true);
  };
  const openEdit = (row) => {
    setForm({
      employee_id: row.employee_id,
      month: row.month,
      period_start: row.period_start || "",
      period_end: row.period_end || "",
      transfer_date: row.transfer_date || "",
      base: row.base,
      bonus: row.bonus,
      commission: row.commission || 0,
      commission_month: row.commission_month || "",
      deduction: row.deduction,
      status: row.status,
      admin_note: row.admin_note || "",
    });
    setEditingId(row.id);
    setModalOpen(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        base: Number(form.base) || 0,
        bonus: Number(form.bonus) || 0,
        commission: Number(form.commission) || 0,
        deduction: Number(form.deduction) || 0,
      };
      if (editingId) {
        await payrollApi.update(editingId, payload);
        pushToast({
          title: "Payroll Updated",
          message: "Payroll saved successfully.",
          tone: "success",
        });
      } else {
        await payrollApi.create(payload);
        pushToast({
          title: "Payroll Created",
          message: "New payroll record added successfully.",
          tone: "success",
        });
      }
      setModalOpen(false);
      setSelectedMonth(payload.month);
      load(payload.month);
    } catch (err) {
      pushToast({
        title: "Payroll Error",
        message: getErrorMessage(err),
        tone: "danger",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openNote = (row) => {
    setNoteRow(row);
    setNoteDraft(row.employee_note || "");
  };
  const saveNote = async () => {
    try {
      await payrollApi.updateNote(noteRow.id, noteDraft);
      pushToast({
        title: "Note Saved",
        message: "Your note was saved successfully.",
        tone: "success",
      });
      setNoteRow(null);
      load();
    } catch (err) {
      pushToast({
        title: "Note Error",
        message: getErrorMessage(err),
        tone: "danger",
      });
    }
  };

  const removePayroll = async () => {
    try {
      await payrollApi.remove(deleteRow.id);
      pushToast({
        title: "Payroll Deleted",
        message: "The payroll record was permanently deleted.",
        tone: "success",
      });
      setDeleteRow(null);
      load();
    } catch (err) {
      pushToast({
        title: "Delete Error",
        message: getErrorMessage(err),
        tone: "danger",
      });
    }
  };

  const columns = [
    ...(isAdminLike
      ? [{ key: "name", header: "Employee", render: (r) => r.employees?.name }]
      : []),
    { key: "month", header: "Payroll Month" },
    {
      key: "period",
      header: "Payroll Period",
      render: (r) =>
        `${formatDate(r.period_start)} – ${formatDate(r.period_end)}`,
    },
    {
      key: "transfer_date",
      header: "Transfer Date",
      render: (r) => formatDate(r.transfer_date),
    },
    {
      key: "commission_month",
      header: "Commission Earned",
      render: (r) => r.commission_month || "—",
    },
    { key: "base", header: "Base" },
    { key: "bonus", header: "Bonus" },
    { key: "commission", header: "Commission" },
    { key: "deduction", header: "Deduction" },
    { key: "net_pay", header: "Net Pay" },
    {
      key: "status",
      header: "Status",
      render: (r) => <Badge status={r.status} />,
    },
    {
      key: "actions",
      header: "",
      render: (r) => (
        <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            className="btn-ghost !p-2"
            title="Note"
            onClick={() => openNote(r)}
          >
            <StickyNote size={15} />
          </button>
          {isAdminLike && (
            <button
              className="btn-ghost !p-2"
              title="Edit"
              onClick={() => openEdit(r)}
            >
              <Pencil size={15} />
            </button>
          )}
          {user?.role === "admin" && (
            <button
              className="btn-ghost !p-2 text-red-500"
              title="Delete permanently"
              onClick={() => setDeleteRow(r)}
            >
              <Trash2 size={15} />
            </button>
          )}
          {!isAdminLike && (
            <button
              className="btn-ghost !p-2"
              title="Download"
              onClick={exportPayroll}
            >
              <Download size={15} />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <Toolbar
        search={search}
        onSearchChange={setSearch}
        placeholder="Search by employee…"
        filters={
          <div className="min-w-[170px]">
            <label className="sr-only" htmlFor="payroll-month-filter">
              Payroll month
            </label>
            <input
              id="payroll-month-filter"
              type="month"
              className="input"
              value={selectedMonth}
              onChange={(e) => {
                if (e.target.value) setSelectedMonth(e.target.value);
              }}
            />
          </div>
        }
        onAdd={isAdminLike ? openAdd : undefined}
        addLabel="Add Payroll"
        onExport={exportPayroll}
      />
      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        emptyText="No payroll records yet"
      />

      <ConfirmDialog
        open={Boolean(deleteRow)}
        title="Delete payroll record?"
        message="This payroll record will be permanently deleted and cannot be recovered."
        onCancel={() => setDeleteRow(null)}
        onConfirm={removePayroll}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Payroll" : "Add Payroll"}
      >
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label">Employee</label>
            <select
              required
              className="input"
              value={form.employee_id}
              onChange={(e) =>
                setForm({ ...form, employee_id: e.target.value })
              }
            >
              <option value="">Select employee…</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Month</label>
            <input
              required
              type="month"
              className="input"
              value={form.month}
              onChange={(e) => setForm({ ...form, month: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Payroll Period Start</label>
              <input
                type="date"
                className="input"
                value={form.period_start}
                onChange={(e) =>
                  setForm({ ...form, period_start: e.target.value })
                }
              />
            </div>
            <div>
              <label className="label">Payroll Period End</label>
              <input
                type="date"
                className="input"
                value={form.period_end}
                onChange={(e) =>
                  setForm({ ...form, period_end: e.target.value })
                }
              />
            </div>
            <div>
              <label className="label">Salary Transfer Date</label>
              <input
                type="date"
                className="input"
                value={form.transfer_date}
                onChange={(e) =>
                  setForm({ ...form, transfer_date: e.target.value })
                }
              />
            </div>
            <div>
              <label className="label">Commission Earned Month</label>
              <input
                type="month"
                className="input"
                value={form.commission_month}
                onChange={(e) =>
                  setForm({ ...form, commission_month: e.target.value })
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Base</label>
              <input
                type="number"
                className="input"
                value={form.base}
                onChange={(e) => setForm({ ...form, base: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Bonus</label>
              <input
                type="number"
                className="input"
                value={form.bonus}
                onChange={(e) => setForm({ ...form, bonus: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Commission</label>
              <input
                type="number"
                className="input"
                value={form.commission}
                onChange={(e) =>
                  setForm({ ...form, commission: e.target.value })
                }
              />
            </div>
            <div>
              <label className="label">Deduction</label>
              <input
                type="number"
                className="input"
                value={form.deduction}
                onChange={(e) =>
                  setForm({ ...form, deduction: e.target.value })
                }
              />
            </div>
          </div>
          <div>
            <label className="label">Status</label>
            <select
              className="input"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="pending">Pending</option>
              <option value="hold">Hold / Under Review</option>
              <option value="paid">Paid</option>
            </select>
          </div>
          <div>
            <label className="label">Admin Note</label>
            <textarea
              className="input"
              rows={2}
              value={form.admin_note}
              onChange={(e) => setForm({ ...form, admin_note: e.target.value })}
              placeholder="Visible to the employee"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </button>
            <button disabled={submitting} className="btn-primary">
              {submitting
                ? "Saving…"
                : editingId
                  ? "Save Changes"
                  : "Add Payroll"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!noteRow}
        onClose={() => setNoteRow(null)}
        title={`Notes — ${noteRow?.month || ""}`}
      >
        <div className="space-y-4">
          <div>
            <label className="label">Admin Note</label>
            <p className="text-sm text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-white/5 rounded-xl px-3.5 py-2.5 min-h-[44px]">
              {noteRow?.admin_note || "No note from admin yet."}
            </p>
          </div>
          <div>
            <label className="label">
              {isAdminLike
                ? "Employee's Note"
                : "Your Note (ask admin anything about this payslip)"}
            </label>
            {isAdminLike ? (
              <p className="text-sm text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-white/5 rounded-xl px-3.5 py-2.5 min-h-[44px]">
                {noteRow?.employee_note || "No note from employee yet."}
              </p>
            ) : (
              <textarea
                className="input"
                rows={3}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
              />
            )}
          </div>
          {!isAdminLike && (
            <div className="flex justify-end gap-2">
              <button
                className="btn-secondary"
                onClick={() => setNoteRow(null)}
              >
                Cancel
              </button>
              <button className="btn-primary" onClick={saveNote}>
                Save Note
              </button>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
