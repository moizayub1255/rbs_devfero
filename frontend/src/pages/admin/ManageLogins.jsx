import { useEffect, useState } from "react";
import {
  Pencil,
  Trash2,
  ShieldCheck,
  Ban,
  CheckCircle2,
  Eye,
  EyeOff,
} from "lucide-react";
import { usersApi } from "../../services/endpoints";
import { useAuth } from "../../context/AuthContext";
import { useNotifications } from "../../context/NotificationContext";
import { getErrorMessage } from "../../utils/apiError";
import DataTable from "../../components/common/DataTable";
import Toolbar from "../../components/common/Toolbar";
import Modal from "../../components/common/Modal";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import Badge from "../../components/common/Badge";
import titleCase from "../../utils/titleCase";

const ROLES = ["admin", "manager", "employee"];
const DEPARTMENTS = ["HR", "Sales", "Objections", "Management", "General"];

const PERMISSION_GROUPS = [
  { label: "Overview", keys: [{ key: "dashboard", label: "Dashboard" }] },
  {
    label: "HR",
    keys: [
      { key: "employees", label: "Employees" },
      { key: "attendance", label: "Attendance" },
      { key: "leave", label: "Leave" },
      { key: "payroll", label: "Payroll" },
    ],
  },
  {
    label: "Admin",
    keys: [
      { key: "manage_logins", label: "Manage Logins" },
      { key: "mock_evaluations", label: "Mock Evaluations" },
    ],
  },
  {
    label: "Operations",
    keys: [
      { key: "leads", label: "Leads" },
      { key: "customers", label: "Customers" },
      { key: "tasks", label: "Tasks" },
      { key: "objections", label: "Objections" },
    ],
  },
  { label: "CMMS", keys: [{ key: "team_chat", label: "Team Chat" }] },
];

const CHANNEL_OPTIONS = [
  { key: "general", label: "General" },
  { key: "hr", label: "HR" },
  { key: "sales", label: "Sales" },
  { key: "objections", label: "Objections" },
  { key: "management", label: "Management" },
];

const emptyForm = {
  full_name: "",
  email: "",
  password: "",
  role: "employee",
  department: "General",
  branch_ids: [],
};

function permCount(perms) {
  const all = PERMISSION_GROUPS.flatMap((g) => g.keys.map((k) => k.key));
  const on = all.filter((k) => perms?.[k]).length;
  return `${on}/${all.length}`;
}

export default function ManageLogins() {
  const { user, logout } = useAuth();
  const { pushToast } = useNotifications();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [permUser, setPermUser] = useState(null);
  const [permDraft, setPermDraft] = useState({});
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const load = () => {
    setLoading(true);
    usersApi
      .list(search)
      .then(({ data }) => setRows(data))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [search]);

  const openAdd = () => {
    setForm({
      ...emptyForm,
      branch_ids: user?.branches?.[0]?.id ? [user.branches[0].id] : [],
    });
    setEditingId(null);
    setShowPassword(false);
    setModalOpen(true);
  };
  const openEdit = (row) => {
    setForm({
      full_name: row.full_name,
      email: row.email,
      password: "",
      role: row.role,
      department: row.department,
      branch_ids: row.branch_ids || [],
    });
    setEditingId(row.id);
    setShowPassword(false);
    setModalOpen(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      if (editingId) {
        const payload = { ...form };
        if (!payload.password) delete payload.password;
        await usersApi.update(editingId, payload);
        const isOwnPasswordChange = editingId === user?.id && payload.password;
        pushToast({
          title: isOwnPasswordChange ? "Password Updated" : "Login Updated",
          message: isOwnPasswordChange
            ? "Password updated. Please log in again."
            : "User login updated successfully.",
          tone: "success",
        });
        if (isOwnPasswordChange) logout();
      } else {
        await usersApi.create(form);
        pushToast({
          title: "Login Created",
          message: "New user login created successfully.",
          tone: "success",
        });
      }
      setModalOpen(false);
      load();
    } catch (err) {
      pushToast({
        title: "Login Error",
        message: getErrorMessage(err),
        tone: "danger",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const toggleStatus = async (row) => {
    try {
      const nextStatus = row.status === "active" ? "inactive" : "active";
      await usersApi.updateStatus(row.id, nextStatus);
      pushToast({
        title: "Status Updated",
        message: `User status changed to ${nextStatus}.`,
        tone: "success",
      });
      load();
    } catch (err) {
      pushToast({
        title: "Status Error",
        message: getErrorMessage(err),
        tone: "danger",
      });
    }
  };

  const openPerms = (row) => {
    setPermUser(row);
    setPermDraft(row.permissions || {});
  };
  const savePerms = async () => {
    try {
      await usersApi.updatePermissions(permUser.id, permDraft);
      pushToast({
        title: "Permissions Saved",
        message: "User permissions updated successfully.",
        tone: "success",
      });
      setPermUser(null);
      load();
    } catch (err) {
      pushToast({
        title: "Permissions Error",
        message: getErrorMessage(err),
        tone: "danger",
      });
    }
  };

  const remove = async () => {
    try {
      await usersApi.remove(confirmDelete.id);
      pushToast({
        title: "Login Deleted",
        message: "User login removed successfully.",
        tone: "success",
      });
      setConfirmDelete(null);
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
    { key: "full_name", header: "Name" },
    { key: "email", header: "Email" },
    {
      key: "role",
      header: "Role",
      render: (r) => <span className="capitalize">{r.role}</span>,
    },
    { key: "department", header: "Department" },
    {
      key: "status",
      header: "Status",
      render: (r) => <Badge status={r.status} />,
    },
    {
      key: "permissions",
      header: "Permissions",
      render: (r) => (
        <span className="text-xs font-mono text-slate-500">
          {permCount(r.permissions)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      render: (r) => (
        <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            className="btn-ghost !p-2"
            title="Edit"
            onClick={() => openEdit(r)}
          >
            <Pencil size={15} />
          </button>
          <button
            className="btn-ghost !p-2"
            title="Permissions"
            onClick={() => openPerms(r)}
          >
            <ShieldCheck size={15} />
          </button>
          <button
            className="btn-ghost !p-2"
            title={r.status === "active" ? "Disable" : "Enable"}
            onClick={() => toggleStatus(r)}
          >
            {r.status === "active" ? (
              <Ban size={15} className="text-amber-500" />
            ) : (
              <CheckCircle2 size={15} className="text-emerald-500" />
            )}
          </button>
          <button
            className="btn-ghost !p-2 text-red-500"
            title="Delete"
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
        placeholder="Search users…"
        onAdd={openAdd}
        addLabel="Create Login"
      />
      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        emptyText="No logins created yet"
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Login" : "Create Login"}
      >
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label">Full Name</label>
            <input
              required
              className="input"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Email</label>
            <input
              required
              type="email"
              className="input"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div>
            <label className="label">
              Password{" "}
              {editingId && (
                <span className="normal-case font-normal text-slate-400">
                  (leave blank to keep unchanged)
                </span>
              )}
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                className="input pr-10"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder={editingId ? "••••••••" : ""}
                required={!editingId}
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Role</label>
              <select
                className="input"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {titleCase(r)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Department</label>
              <select
                className="input"
                value={form.department}
                onChange={(e) =>
                  setForm({ ...form, department: e.target.value })
                }
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {user?.role === "admin" && user.branches?.length > 0 && (
            <div className="sm:col-span-2">
              <label className="label">Office access</label>
              <div className="flex flex-wrap gap-3">
                {user.branches.map((branch) => (
                  <label
                    key={branch.id}
                    className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200"
                  >
                    <input
                      type="checkbox"
                      checked={form.branch_ids.includes(branch.id)}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          branch_ids: event.target.checked
                            ? [...form.branch_ids, branch.id]
                            : form.branch_ids.filter((id) => id !== branch.id),
                        })
                      }
                    />
                    {branch.name}
                  </label>
                ))}
              </div>
            </div>
          )}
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
                  : "Create Login"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!permUser}
        onClose={() => setPermUser(null)}
        title={`Permissions — ${permUser?.full_name}`}
        width="max-w-lg"
      >
        <div className="space-y-4">
          {PERMISSION_GROUPS.map((g) => (
            <div key={g.label}>
              <p className="text-xs font-bold uppercase tracking-wide text-royal-500 mb-2">
                {g.label}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {g.keys.map((k) => (
                  <label
                    key={k.key}
                    className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 cursor-pointer select-none"
                  >
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded accent-royal-600"
                      checked={!!permDraft[k.key]}
                      onChange={(e) =>
                        setPermDraft({
                          ...permDraft,
                          [k.key]: e.target.checked,
                        })
                      }
                    />
                    {k.label}
                  </label>
                ))}
              </div>
            </div>
          ))}

          {permDraft.team_chat && (
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-royal-500 mb-2">
                Which chats can this user see?
              </p>
              <div className="grid grid-cols-2 gap-2">
                {CHANNEL_OPTIONS.map((c) => {
                  const list = permDraft.allowed_channels || [];
                  const checked = list.includes(c.key);
                  return (
                    <label
                      key={c.key}
                      className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 cursor-pointer select-none"
                    >
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded accent-royal-600"
                        checked={checked}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...list, c.key]
                            : list.filter((k) => k !== c.key);
                          setPermDraft({
                            ...permDraft,
                            allowed_channels: next,
                          });
                        }}
                      />
                      {c.label}
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button className="btn-secondary" onClick={() => setPermUser(null)}>
              Cancel
            </button>
            <button className="btn-primary" onClick={savePerms}>
              Save Permissions
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!confirmDelete}
        message={`Delete the login for ${confirmDelete?.full_name}? They will no longer be able to sign in.`}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={remove}
      />
    </div>
  );
}
