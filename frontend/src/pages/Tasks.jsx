import { useEffect, useState } from "react";
import { Pencil, Trash2, Download } from "lucide-react";
import { tasksApi, usersApi } from "../services/endpoints";
import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../context/NotificationContext";
import { getErrorMessage } from "../utils/apiError";
import DataTable from "../components/common/DataTable";
import Toolbar from "../components/common/Toolbar";
import Modal from "../components/common/Modal";
import ConfirmDialog from "../components/common/ConfirmDialog";
import Badge from "../components/common/Badge";
import titleCase from "../utils/titleCase";

const TEAMS = ["Sales", "Objections", "Management"];
const PRIORITIES = ["low", "medium", "high"];
const STATUSES = ["not_started", "in_progress", "completed"];

export default function Tasks() {
  const { user } = useAuth();
  const { pushToast } = useNotifications();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [users, setUsers] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const emptyForm = {
    description: "",
    assigned_to: "",
    assigned_by: user?.full_name,
    team: "Sales",
    due_date: "",
    due_time: "",
    priority: "medium",
    status: "not_started",
    notes: "",
  };
  const [form, setForm] = useState(emptyForm);

  const load = () => {
    setLoading(true);
    tasksApi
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
      description: row.description,
      assigned_to: row.assigned_to || "",
      team: row.team || "Sales",
      due_date: row.due_date?.slice(0, 10) || "",
      due_time: row.due_time || "",
      priority: row.priority,
      status: row.status,
      notes: row.notes || "",
    });
    setEditingId(row.id);
    setModalOpen(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    try {
      const { assigned_by, ...payload } = form;
      if (editingId) {
        await tasksApi.update(editingId, payload);
        pushToast({
          title: "Task Updated",
          message: "Task saved successfully.",
          tone: "success",
        });
      } else {
        await tasksApi.create(payload);
        pushToast({
          title: "Task Created",
          message: "New task added successfully.",
          tone: "success",
        });
      }
      setModalOpen(false);
      load();
    } catch (err) {
      pushToast({
        title: "Task Error",
        message: getErrorMessage(err),
        tone: "danger",
      });
    }
  };

  const remove = async () => {
    try {
      await tasksApi.remove(confirmDelete.id);
      pushToast({
        title: "Task Deleted",
        message: "Task removed successfully.",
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
    { key: "description", header: "Task" },
    {
      key: "assignee",
      header: "Assigned To",
      render: (r) => r.assignee?.full_name,
    },
    {
      key: "assigner",
      header: "Assigned By",
      render: (r) => r.assigner?.full_name,
    },
    { key: "team", header: "Team" },
    { key: "due_date", header: "Due Date" },
    {
      key: "due_time",
      header: "Due Time",
      render: (r) => r.due_time?.slice(0, 5) || "-",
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

  const downloadCsv = () => {
    const headers = [
      "Task",
      "Assigned To",
      "Team",
      "Due Date",
      "Due Time",
      "Priority",
      "Status",
    ];
    const csvRows = rows.map((r) =>
      [
        r.description,
        r.assignee?.full_name,
        r.team,
        r.due_date,
        r.due_time?.slice(0, 5),
        r.priority,
        r.status,
      ]
        .map((v) => JSON.stringify(v ?? ""))
        .join(","),
    );
    const blob = new Blob([[headers.join(","), ...csvRows].join("\n")], {
      type: "text/csv",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "tasks.csv";
    a.click();
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Toolbar
        search={search}
        onSearchChange={setSearch}
        placeholder="Search tasks…"
        onAdd={openAdd}
        addLabel="Add Task"
        onExport={downloadCsv}
      />
      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        onRowClick={openEdit}
        emptyText="No tasks yet"
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Task" : "Add Task"}
        width="max-w-2xl"
      >
        <form onSubmit={submit} className="grid sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="label">Task Description</label>
            <textarea
              required
              className="input"
              rows={2}
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </div>
          <div>
            <label className="label">Assigned To</label>
            <select
              required
              className="input"
              value={form.assigned_to}
              onChange={(e) =>
                setForm({ ...form, assigned_to: e.target.value })
              }
            >
              <option value="">Select employee…</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.full_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Assigned By</label>
            <input className="input" value={form.assigned_by} disabled />
          </div>
          <div>
            <label className="label">Team</label>
            <select
              className="input"
              value={form.team}
              onChange={(e) => setForm({ ...form, team: e.target.value })}
            >
              {TEAMS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Due Date</label>
            <input
              type="date"
              className="input"
              value={form.due_date}
              onChange={(e) => setForm({ ...form, due_date: e.target.value })}
            />
          </div>
          <div>
            <div>
              <label className="label">Due Time</label>
              <input
                type="time"
                className="input"
                value={form.due_time}
                onChange={(e) => setForm({ ...form, due_time: e.target.value })}
              />
            </div>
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
          <div className="sm:col-span-2">
            <label className="label">Notes</label>
            <textarea
              className="input"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </button>
            <button className="btn-primary">
              {editingId ? "Save Changes" : "Add Task"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!confirmDelete}
        message="Delete this task?"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={remove}
      />
    </div>
  );
}
