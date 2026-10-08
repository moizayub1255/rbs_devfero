import { useEffect, useState } from "react";
import { employeesApi, usersApi } from "../../services/endpoints";
import DataTable from "../../components/common/DataTable";
import Toolbar from "../../components/common/Toolbar";
import Modal from "../../components/common/Modal";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import Badge from "../../components/common/Badge";
import titleCase from "../../utils/titleCase";
import { Pencil, Trash2 } from "lucide-react";
import { downloadCsv } from "../../utils/downloadCsv";
import { useNotifications } from "../../context/NotificationContext";
import { getErrorMessage } from "../../utils/apiError";

const DEPARTMENTS = ["HR", "Sales", "Objections", "Management", "General"];
const STATUSES = ["active", "onleave", "absent", "resigned", "terminated"];

const emptyForm = {
  user_id: "",
  name: "",
  designation: "",
  role: "",
  department: "General",
  primary_phone: "",
  secondary_phone: "",
  email: "",
  address: "",
  cnic_number: "",
  joining_date: "",
  salary: "",
  bank_name: "",
  bank_account_number: "",
  account_title: "",
  status: "active",
};

export default function Employees() {
  const { pushToast } = useNotifications();
  const [rows, setRows] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const load = () => {
    setLoading(true);
    employeesApi
      .list(search)
      .then(({ data }) => setRows(data))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    usersApi
      .list("")
      .then(({ data }) => setUsers(data))
      .catch(() => setUsers([]));
  }, []);

  const openAdd = () => {
    setForm(emptyForm);
    setEditingId(null);
    setModalOpen(true);
  };
  const openEdit = (row) => {
    setForm({
      ...emptyForm,
      ...row,
      joining_date: row.joining_date?.slice(0, 10) || "",
    });
    setEditingId(row.id);
    setDetail(null);
    setModalOpen(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const payload = { ...form, salary: Number(form.salary) || 0 };
      if (editingId) {
        await employeesApi.update(editingId, payload);
        pushToast({
          title: "Employee Updated",
          message: "Employee details saved.",
          tone: "success",
        });
      } else {
        await employeesApi.create(payload);
        pushToast({
          title: "Employee Created",
          message: "New employee added successfully.",
          tone: "success",
        });
      }
      setModalOpen(false);
      load();
    } catch (err) {
      pushToast({
        title: "Employee Error",
        message: getErrorMessage(err),
        tone: "danger",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async () => {
    try {
      await employeesApi.remove(confirmDelete.id);
      pushToast({
        title: "Employee Deleted",
        message: "Employee removed successfully.",
        tone: "success",
      });
      setConfirmDelete(null);
      setDetail(null);
      load();
    } catch (err) {
      pushToast({
        title: "Delete Error",
        message: getErrorMessage(err),
        tone: "danger",
      });
    }
  };

  const field = (key, label, type = "text", extra = {}) => (
    <div>
      <label className="label">{label}</label>
      <input
        type={type}
        className="input"
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        {...extra}
      />
    </div>
  );

  const columns = [
    { key: "name", header: "Name" },
    { key: "designation", header: "Designation" },
    { key: "department", header: "Department" },
    { key: "email", header: "Email" },
    { key: "primary_phone", header: "Phone" },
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
          <button className="btn-ghost !p-2" onClick={() => openEdit(r)}>
            <Pencil size={15} />
          </button>
          <button
            className="btn-ghost !p-2 text-red-500"
            onClick={() => setConfirmDelete(r)}
          >
            <Trash2 size={15} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <Toolbar
        search={search}
        onSearchChange={setSearch}
        placeholder="Search employees…"
        onAdd={openAdd}
        addLabel="Add Employee"
        onExport={() => downloadCsv("/employees/export/csv", "employees.csv")}
      />
      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        onRowClick={setDetail}
        emptyText="No employees added yet"
      />

      {/* Add / Edit modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Employee" : "Add Employee"}
        width="max-w-3xl"
      >
        <form onSubmit={submit} className="grid sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="label">Linked Login Account (optional)</label>
            <select
              className="input"
              value={form.user_id}
              onChange={(e) => setForm({ ...form, user_id: e.target.value })}
            >
              <option value="">Unlinked</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.full_name} ({u.email})
                </option>
              ))}
            </select>
          </div>
          {field("name", "Employee Name")}
          {field("designation", "Designation")}
          {field("role", "Role")}
          <div>
            <label className="label">Department</label>
            <select
              className="input"
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          {field("primary_phone", "Primary Phone")}
          {field("secondary_phone", "Secondary Phone")}
          {field("email", "Email", "email")}
          {field("address", "Address")}
          {field("cnic_number", "CNIC Number")}
          {field("joining_date", "Joining Date", "date")}
          {field("salary", "Salary", "number")}
          {field("bank_name", "Bank Name")}
          {field("bank_account_number", "Bank Account Number")}
          {field("account_title", "Account Title")}
          <div>
            <label className="label">Status</label>
            <select
              className="input"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {titleCase(s)}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </button>
            <button className="btn-primary" disabled={submitting}>
              {submitting
                ? "Saving…"
                : editingId
                  ? "Save Changes"
                  : "Add Employee"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Detail modal */}
      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail?.name}
        width="max-w-lg"
      >
        {detail && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <Info label="Designation" value={detail.designation} />
              <Info label="Department" value={detail.department} />
              <Info label="Email" value={detail.email} />
              <Info label="Primary Phone" value={detail.primary_phone} />
              <Info label="CNIC" value={detail.cnic_number} />
              <Info label="Joining Date" value={detail.joining_date} />
              <Info label="Salary" value={detail.salary} />
              <Info label="Bank" value={detail.bank_name} />
              <Info label="Status" value={<Badge status={detail.status} />} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                className="btn-secondary"
                onClick={() => openEdit(detail)}
              >
                <Pencil size={14} /> Edit
              </button>
              <button
                className="btn-danger"
                onClick={() => setConfirmDelete(detail)}
              >
                <Trash2 size={14} /> Delete
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!confirmDelete}
        message={`Delete ${confirmDelete?.name}? This cannot be undone.`}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={remove}
      />
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </p>
      <p className="text-slate-700 dark:text-slate-200">{value || "—"}</p>
    </div>
  );
}
