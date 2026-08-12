import { useEffect, useState } from "react";
import { Check, X, Plus } from "lucide-react";
import { leavesApi } from "../services/endpoints";
import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../context/NotificationContext";
import { getErrorMessage } from "../utils/apiError";
import DataTable from "../components/common/DataTable";
import Modal from "../components/common/Modal";
import Badge from "../components/common/Badge";
import { useSocket } from "../context/SocketContext";

const LEAVE_TYPES = [
  { value: "annual", label: "Annual Leave" },
  { value: "sick", label: "Sick Leave" },
  { value: "casual", label: "Casual Leave" },
  { value: "unpaid", label: "Unpaid Leave" },
];

const LEAVE_TYPE_LABELS = {
  annual: "Annual Leave",
  sick: "Sick Leave",
  casual: "Casual Leave",
  unpaid: "Unpaid Leave",
};

export default function Leave() {
  const { isAdminLike } = useAuth();
  const { pushToast } = useNotifications();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    leave_type: "annual",
    start_date: "",
    end_date: "",
    reason: "",
  });
  const { socket } = useSocket();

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
                    className="btn-ghost !p-2 text-emerald-500"
                    onClick={() => setStatus(r.id, "accepted")}
                  >
                    <Check size={15} />
                  </button>
                  <button
                    className="btn-ghost !p-2 text-red-500"
                    onClick={() => setStatus(r.id, "rejected")}
                  >
                    <X size={15} />
                  </button>
                </div>
              ) : null,
          },
        ]
      : []),
  ];

  return (
    <div>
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
