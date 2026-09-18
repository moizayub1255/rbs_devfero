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
const STATUS_LETTER = { present: "P", late: "L", absent: "A", onleave: "OL" };
const OFFICE_RULES = [
  ["Before 11:00 AM", "Present", "No deduction"],
  ["11:00-11:10 AM", "Grace time", "3 occasions per month"],
  ["11:11-11:30 AM", "Late", "25% deduction"],
  ["11:31 AM-12:00 PM", "Late", "50% deduction"],
  ["12:01-1:00 PM", "Late", "75% deduction"],
  ["After 1:00 PM", "Absent", "Serious attendance violation"],
];

const formatAttendanceTime = (value) => {
  if (!value) return "-";
  const [hour, minute] = String(value).split(":").map(Number);
  if (Number.isNaN(hour) || Number.isNaN(minute)) return value;
  const period = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${period}`;
};

export default function Attendance() {
  const { user, isAdminLike } = useAuth();
  const { pushToast } = useNotifications();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [startDate, setStartDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [endDate, setEndDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [employees, setEmployees] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [grid, setGrid] = useState(null);

  const [form, setForm] = useState({
    employee_id: "",
    date: format(new Date(), "yyyy-MM-dd"),
    time: format(new Date(), "h:mm a"),
    action: "check_in",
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
    const interval = setInterval(() => {
      load();
      loadGrid();
    }, 60 * 1000);
    return () => clearInterval(interval);
  }, [search, startDate, endDate]);

  useEffect(() => {
    loadGrid();
    if (isAdminLike) employeesApi.list().then(({ data }) => setEmployees(data));
  }, []);

  const openMark = () => {
    setForm({
      employee_id: isAdminLike ? "" : "self",
      date: format(new Date(), "yyyy-MM-dd"),
      time: format(new Date(), "h:mm a"),
      action: "check_in",
      notes: "",
    });
    setModalOpen(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    const payload = { ...form };
    if (!isAdminLike) {
      delete payload.employee_id;
      payload.date = format(new Date(), "yyyy-MM-dd");
      payload.time = format(new Date(), "h:mm a");
    }

    if (payload.action === "check_in") {
      payload.check_in_time = payload.time;
      delete payload.check_out_time;
    } else {
      payload.check_out_time = payload.time;
      delete payload.check_in_time;
    }

    try {
      await attendanceApi.mark(payload);
      setModalOpen(false);
      load();
      loadGrid();
      window.dispatchEvent(new Event("attendance:changed"));
      pushToast({
        title: "Attendance",
        message:
          payload.action === "check_in"
            ? "Check in recorded successfully"
            : "Check out recorded successfully",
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
    {
      key: "time",
      header: "Check In",
      render: (r) => formatAttendanceTime(r.check_in_time || r.time),
    },
    {
      key: "check_out_time",
      header: "Check Out",
      render: (r) => formatAttendanceTime(r.check_out_time),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <Badge status={r.status} />,
    },
    {
      key: "deduction_percent",
      header: "Deduction",
      render: (r) =>
        r.deduction_percent > 0 ? `${r.deduction_percent}%` : "None",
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
    downloadCsv(url, "attendance-report.xlsx");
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
      <section className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-white/5">
          <p className="text-xs font-bold uppercase tracking-wider text-royal-500">
            Office timing
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-slate-800 dark:text-white">
              Attendance & Late Coming
            </h2>
            <span className="badge bg-royal-500/10 text-royal-600 dark:text-royal-300">
              Reporting time: 11:00 AM
            </span>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-white/5">
          {OFFICE_RULES.map(([range, result, detail]) => (
            <div key={range} className="px-5 py-3">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                {range}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {result} · {detail}
              </p>
            </div>
          ))}
        </div>
      </section>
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
          <div>
            <label className="label">Action</label>
            <select
              className="input"
              value={form.action}
              onChange={(e) => setForm({ ...form, action: e.target.value })}
            >
              <option value="check_in">Check In</option>
              <option value="check_out">Check Out</option>
            </select>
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
                type="text"
                className="input"
                placeholder={
                  form.action === "check_in" ? "e.g. 3:30 PM" : "e.g. 6:00 PM"
                }
                value={form.time}
                disabled={!isAdminLike}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
              />
            </div>
          </div>
          <p className="text-xs text-amber-600 dark:text-amber-400 bg-amber-500/10 rounded-xl px-3.5 py-2.5">
            {form.action === "check_in"
              ? "Check-in status and deduction are calculated automatically from the arrival time."
              : "Checkout time is recorded for the same day and is shown alongside the check-in time."}
          </p>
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
