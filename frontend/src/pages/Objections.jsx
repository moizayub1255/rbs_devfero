import { useEffect, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { objectionsApi, usersApi } from "../services/endpoints";
import { useNotifications } from "../context/NotificationContext";
import { getErrorMessage } from "../utils/apiError";
import DataTable from "../components/common/DataTable";
import Toolbar from "../components/common/Toolbar";
import Modal from "../components/common/Modal";
import ConfirmDialog from "../components/common/ConfirmDialog";
import Badge from "../components/common/Badge";
import titleCase from "../utils/titleCase";

const PRIORITIES = ["low", "medium", "high"];
const STATUSES = ["open", "in_progress", "resolved", "closed"];
const TYPES = [
  "Apply for COT",
  "Apply for termination",
  "Billing disputes",
  "Changing supplier details",
];
const emptyForm = {
  customer_name: "",
  objection: "",
  type: TYPES[0],
  assigned_to: "",
  priority: "medium",
  status: "open",
};

export default function Objections() {
  const { pushToast } = useNotifications();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [users, setUsers] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const load = () => {
    setLoading(true);
    objectionsApi
      .list(search)
      .then(({ data }) => setRows(data))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => {
    usersApi.directory().then(({ data }) => setUsers(data));
  }, []);

  const openAdd = () => {
    setForm(emptyForm);
    setEditingId(null);
    setModalOpen(true);
  };
  const openEdit = (row) => {
    setForm({
      customer_name: row.customer_name || "",
      objection: row.objection,
      type: row.type || TYPES[0],
      assigned_to: row.assigned_to || "",
      priority: row.priority,
      status: row.status,
    });
    setEditingId(row.id);
    setModalOpen(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      if (editingId) {
        await objectionsApi.update(editingId, form);
        pushToast({
          title: "Objection Updated",
          message: "Objection saved successfully.",
          tone: "success",
        });
      } else {
        await objectionsApi.create(form);
        pushToast({
          title: "Objection Created",
          message: "New objection added successfully.",
          tone: "success",
        });
      }
      setModalOpen(false);
      load();
    } catch (err) {
      pushToast({
        title: "Objection Error",
        message: getErrorMessage(err),
        tone: "danger",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async () => {
    try {
      await objectionsApi.remove(confirmDelete.id);
      pushToast({
        title: "Objection Deleted",
        message: "Objection removed successfully.",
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
    { key: "customer_name", header: "Customer" },
    { key: "objection", header: "Objection" },
    { key: "type", header: "Type" },
    {
      key: "assignee",
      header: "Assigned",
      render: (r) => r.assignee?.full_name,
    },
    {
      key: "priority",
      header: "Priority",
      render: (r) => <Badge status={r.priority} />,
    },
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
    <div className="flex h-full min-h-0 flex-col">
      <Toolbar
        search={search}
        onSearchChange={setSearch}
        placeholder="Search objections…"
        onAdd={openAdd}
        addLabel="Add Objection"
      />
      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        onRowClick={openEdit}
        emptyText="No objections logged yet"
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Objection" : "Add Objection"}
      >
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label">Customer Name</label>
            <input
              className="input"
              value={form.customer_name}
              onChange={(e) =>
                setForm({ ...form, customer_name: e.target.value })
              }
            />
          </div>
          <div>
            <label className="label">Objection</label>
            <textarea
              required
              className="input"
              rows={2}
              value={form.objection}
              onChange={(e) => setForm({ ...form, objection: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Type</label>
            <select
              className="input"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
            >
              {TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Assigned To</label>
            <select
              className="input"
              value={form.assigned_to}
              onChange={(e) =>
                setForm({ ...form, assigned_to: e.target.value })
              }
            >
              <option value="">Unassigned</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.full_name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Priority</label>
              <select
                className="input"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {titleCase(p)}
                  </option>
                ))}
              </select>
            </div>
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
          </div>
          <div className="flex justify-end gap-2 pt-1">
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
                  : "Add Objection"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!confirmDelete}
        message="Delete this objection?"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={remove}
      />
    </div>
  );
}
