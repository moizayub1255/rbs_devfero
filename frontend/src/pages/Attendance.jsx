import { useEffect, useState } from "react";
import { format } from "date-fns";
import { attendanceApi, employeesApi } from "../services/endpoints";
import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../context/NotificationContext";
import { downloadCsv } from "../utils/downloadCsv";
import DataTable from "../components/common/DataTable";
import Toolbar from "../components/common/Toolbar";
import Modal from "../components/common/Modal";
import Badge from "../components/common/Badge";
import titleCase from "../utils/titleCase";

const STATUS_LETTER = { present: "P", late: "L", absent: "A", onleave: "OL" };
const STATUSES = ["present", "late", "absent", "onleave"];

export default function Attendance() {
  const { user, isAdminLike } = useAuth();
  const { pushToast } = useNotifications();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [startDate, setStartDate] = useState(
    format(new Date(new Date().setDate(1)), "yyyy-MM-dd"),
  );
  const [endDate, setEndDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [employees, setEmployees] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [grid, setGrid] = useState(null);

  const [form, setForm] = useState({
    employee_id: "",
    date: format(new Date(), "yyyy-MM-dd"),
    time: format(new Date(), "HH:mm"),
    status: "present",
    notes: "",
  });

  const sortAttendance = (arr) => {
    if (!Array.isArray(arr)) return arr;
    return arr.slice().sort((a, b) => {
      const aDate = a?.date || "";
      const aTime = a?.time || "00:00";
      const bDate = b?.date || "";
      const bTime = b?.time || "00:00";
      const aDt = new Date(`${aDate}T${aTime}`);
      const bDt = new Date(`${bDate}T${bTime}`);
      return bDt - aDt; // newest first
    });
  };

  const load = () => {
    setLoading(true);
    attendanceApi
      .list({ search, start_date: startDate, end_date: endDate })
      .then(({ data }) => setRows(sortAttendance(data)))
      .finally(() => setLoading(false));
  };
  const loadGrid = () =>
    attendanceApi.grid(14).then(({ data }) => setGrid(data));

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [search, startDate, endDate]);
  useEffect(() => {
    loadGrid();
    if (isAdminLike) employeesApi.list().then(({ data }) => setEmployees(data));
  }, []);

  const openMark = () => {
    setForm({
      employee_id: isAdminLike ? "" : "self",
      date: format(new Date(), "yyyy-MM-dd"),
      time: format(new Date(), "HH:mm"),
      status: "present",
      notes: "",
    });
    setModalOpen(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    const payload = { ...form };
    if (!isAdminLike) {
      delete payload.employee_id; // backend resolves it
      payload.date = format(new Date(), "yyyy-MM-dd");
      payload.time = format(new Date(), "HH:mm");
    }
    try {
      await attendanceApi.mark(payload);
      setModalOpen(false);
      load();
      loadGrid();
      pushToast({
        title: "Attendance",
        message: "Marked successfully",
        tone: "success",
      });
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err.message ||
        "Failed to mark attendance";
      pushToast({ title: "Attendance Error", message: msg, tone: "danger" });
    }
  };

  const columns = [
    { key: "name", header: "Employee", render: (r) => r.employees?.name },
    { key: "date", header: "Date" },
    { key: "time", header: "Time" },
    {
      key: "status",
      header: "Status",
      render: (r) => <Badge status={r.status} />,
    },
    { key: "notes", header: "Notes" },
  ];

  // Build the date columns for the last N days from grid
  const dateColumns = grid
    ? [...new Set(grid.grid.flatMap((g) => g.days.map((d) => d.date)))]
        .sort()
        .slice(-14)
    : [];

  const downloadReport = () => {
    const url = attendanceApi.exportCsvUrl({
      search,
      start_date: startDate,
      end_date: endDate,
    });
    downloadCsv(url, "attendance-report.csv");
  };

  const filters = (
    <div className="grid grid-cols-2 sm:grid-cols-[minmax(0,200px)_minmax(0,200px)] gap-2">
      <div>
        <label className="label">Start Date</label>
        <input
          type="date"
          className="input"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
        />
      </div>
      <div>
        <label className="label">End Date</label>
        <input
          type="date"
          className="input"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
        />
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <Toolbar
        search={search}
        onSearchChange={setSearch}
        placeholder="Search by employee…"
        filters={filters}
        onAdd={openMark}
        addLabel="Mark Attendance"
        onExport={downloadReport}
      />
      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        emptyText="No attendance marked yet"
      />

      <div>
        <h3 className="font-display font-semibold text-slate-800 dark:text-slate-100 mb-3">
          Attendance History
        </h3>
        <div className="table-wrap overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Employee</th>
                {dateColumns.map((d) => (
                  <th key={d} className="text-center">
                    {format(new Date(d), "MMM d")}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grid?.grid.map((g) => (
                <tr key={g.employee.id}>
                  <td className="font-medium">{g.employee.name}</td>
                  {dateColumns.map((d) => {
                    const rec = g.days.find((x) => x.date === d);
                    return (
                      <td key={d} className="text-center">
                        {rec ? (
                          <span
                            className={`badge ${
                              rec.status === "present"
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                : rec.status === "late"
                                  ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                                  : rec.status === "onleave"
                                    ? "bg-royal-500/10 text-royal-600 dark:text-royal-300"
                                    : "bg-red-500/10 text-red-600 dark:text-red-400"
                            }`}
                          >
                            {STATUS_LETTER[rec.status]}
                          </span>
                        ) : (
                          <span className="text-slate-300 dark:text-slate-600">
                            –
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-400 mt-2">
          P = Present · L = Late · OL = On Leave · A = Absent
        </p>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Mark Attendance"
      >
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label">Employee</label>
            {isAdminLike ? (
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
            ) : (
              <input className="input" value={user.full_name} disabled />
            )}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Date</label>
              <input
                type="date"
                className="input"
                value={form.date}
                disabled={!isAdminLike}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Time</label>
              <input
                type="time"
                className="input"
                value={form.time}
                disabled={!isAdminLike}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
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
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {titleCase(s)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Notes (optional)</label>
            <textarea
              className="input"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </button>
            <button className="btn-primary">Save</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
