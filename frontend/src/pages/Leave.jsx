import { useEffect, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  Check,
  Clock3,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { leavesApi } from "../services/endpoints";
import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../context/NotificationContext";
import { getErrorMessage } from "../utils/apiError";
import DataTable from "../components/common/DataTable";
import Modal from "../components/common/Modal";
import Badge from "../components/common/Badge";
import ConfirmDialog from "../components/common/ConfirmDialog";
import { useSocket } from "../context/SocketContext";

const LEAVE_TYPES = [
  { value: "annual", label: "Annual Leave" },
  { value: "sick", label: "Sick Leave" },
  { value: "casual", label: "Casual Leave" },
  { value: "unpaid", label: "Unpaid Leave" },
  { value: "emergency", label: "Emergency Leave" },
];

const LEAVE_TYPE_LABELS = {
  annual: "Annual Leave",
  sick: "Sick Leave",
  casual: "Casual Leave",
  unpaid: "Unpaid Leave",
  emergency: "Emergency Leave",
};

const PLANNED_LEAVE_TYPES = new Set(["annual", "casual", "unpaid"]);
const toDateInputValue = (date) => date.toISOString().slice(0, 10);

export default function Leave() {
  const { isAdminLike, user } = useAuth();
  const { pushToast } = useNotifications();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteRow, setDeleteRow] = useState(null);
  const [form, setForm] = useState({
    leave_type: "annual",
    start_date: "",
    end_date: "",
    reason: "",
  });
  const { socket } = useSocket();
  const today = toDateInputValue(new Date());
  const plannedLeaveStart = toDateInputValue(
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  );

  const load = () => {
    setLoading(true);
    leavesApi
      .list()
      .then(({ data }) => setRows(data))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  useEffect(() => {
    if (!socket) return;
    const handler = (n) => {
      if (n.type === "leave") load();
    };
    socket.on("notification:new", handler);
    return () => socket.off("notification:new", handler);
  }, [socket]);

  const submit = async (e) => {
    e.preventDefault();
    try {
      await leavesApi.request(form);
      pushToast({
        title: "Leave Requested",
        message: "Your leave request was submitted successfully.",
        tone: "success",
      });
      setModalOpen(false);
      setForm({
        leave_type: "annual",
        start_date: "",
        end_date: "",
        reason: "",
      });
      load();
    } catch (err) {
      pushToast({
        title: "Leave Error",
        message: getErrorMessage(err),
        tone: "danger",
      });
    }
  };

  const setStatus = async (id, status) => {
    try {
      await leavesApi.setStatus(id, status);
      pushToast({
        title: "Leave Updated",
        message: `Leave request ${status}.`,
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

  const removeLeave = async () => {
    try {
      await leavesApi.remove(deleteRow.id);
      pushToast({
        title: "Leave Deleted",
        message: "The leave request was permanently deleted.",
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
    {
      key: "leave_type",
      header: "Type",
      render: (r) => LEAVE_TYPE_LABELS[r.leave_type] || r.leave_type || "-",
    },
    { key: "start_date", header: "From" },
    { key: "end_date", header: "To" },
    { key: "reason", header: "Reason" },
    {
      key: "status",
      header: "Status",
      render: (r) => <Badge status={r.status} />,
    },
    ...(isAdminLike
      ? [
          {
            key: "actions",
            header: "",
            render: (r) =>
              r.status === "pending" ? (
                <div
                  className="flex gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    className="btn-ghost !p-2 text-royal-600 dark:text-royal-300"
                    onClick={() => setStatus(r.id, "accepted")}
                  >
                    <Check size={15} />
                  </button>
                  <button
                    className="btn-ghost !p-2 text-red-500"
                    title="Reject"
                    onClick={() => setStatus(r.id, "rejected")}
                  >
                    <X size={15} />
                  </button>
                  {user?.role === "admin" && (
                    <button
                      className="btn-ghost !p-2 text-red-500"
                      title="Delete permanently"
                      onClick={() => setDeleteRow(r)}
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              ) : user?.role === "admin" ? (
                <div
                  className="flex gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    className="btn-ghost !p-2 text-red-500"
                    title="Delete permanently"
                    onClick={() => setDeleteRow(r)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ) : null,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <section className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-white/5">
          <p className="text-xs font-bold uppercase tracking-wider text-royal-500">
            Leave & absence
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-slate-800 dark:text-white">
              Leave guidelines
            </h2>
            <span className="badge bg-amber-500/10 text-amber-600 dark:text-amber-400">
              Approval required before leave
            </span>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-white/5">
          <div className="px-5 py-4">
            <CalendarDays size={18} className="text-royal-500 mb-2" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              1 absent day per month
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              According to company arrangements.
            </p>
          </div>
          <div className="px-5 py-4">
            <Clock3 size={18} className="text-royal-500 mb-2" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Request 7 days ahead
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Required for planned leave.
            </p>
          </div>
          <div className="px-5 py-4">
            <Check size={18} className="text-royal-500 mb-2" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Wait for approval
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Do not take planned leave before it is approved.
            </p>
          </div>
          <div className="px-5 py-4">
            <AlertCircle size={18} className="text-amber-500 mb-2" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Emergency leave
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Report it to your Team Leader as soon as possible.
            </p>
          </div>
        </div>
      </section>
      <div className="flex justify-end mb-4">
        {!isAdminLike && (
          <button className="btn-primary" onClick={() => setModalOpen(true)}>
            <Plus size={16} /> Request Leave
          </button>
        )}
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        emptyText="No leave requests yet"
      />

      <ConfirmDialog
        open={Boolean(deleteRow)}
        title="Delete leave request?"
        message="This leave request will be permanently deleted and cannot be recovered."
        onCancel={() => setDeleteRow(null)}
        onConfirm={removeLeave}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Request Leave"
      >
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label">Leave Type</label>
            <select
              required
              className="input"
              value={form.leave_type}
              onChange={(e) => setForm({ ...form, leave_type: e.target.value })}
            >
              {LEAVE_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Start Date</label>
              <input
                required
                type="date"
                min={
                  PLANNED_LEAVE_TYPES.has(form.leave_type)
                    ? plannedLeaveStart
                    : today
                }
                className="input"
                value={form.start_date}
                onChange={(e) =>
                  setForm({ ...form, start_date: e.target.value })
                }
              />
            </div>
            <div>
              <label className="label">End Date</label>
              <input
                required
                type="date"
                min={form.start_date || today}
                className="input"
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label">Reason</label>
            <textarea
              required
              className="input"
              rows={3}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
            />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-start gap-2">
            <AlertCircle size={15} className="mt-0.5 shrink-0 text-royal-500" />
            {PLANNED_LEAVE_TYPES.has(form.leave_type)
              ? "Planned leave must start at least 7 days from today and be approved before you take it."
              : "Emergency or sick leave should be reported to your Team Leader as soon as possible."}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </button>
            <button className="btn-primary">Submit Request</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
