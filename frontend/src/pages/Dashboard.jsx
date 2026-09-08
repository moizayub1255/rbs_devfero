import { useEffect, useState } from "react";
import {
  Target,
  Building2,
  ClipboardCheck,
  CalendarCheck,
  Users,
  UserCheck,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { dashboardApi } from "../services/endpoints";
import StatCard from "../components/common/StatCard";
import Badge from "../components/common/Badge";
import { format } from "date-fns";

const formatSafeDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return format(date, "MMM d, yyyy");
};

export default function Dashboard() {
  const { user, isAdminLike } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dashboardApi
      .summary()
      .then(({ data }) => setData(data))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-800 dark:text-white">
          Welcome back, {user?.full_name?.split(" ")[0]}
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {format(new Date(), "EEEE, MMMM d, yyyy")}
        </p>
      </div>

      <div className="stat-grid">
        <StatCard
          icon={Target}
          label={isAdminLike ? "Total Leads" : "My Leads"}
          value={loading ? "—" : data.total_leads}
          tone="royal"
        />
        <StatCard
          icon={Building2}
          label={isAdminLike ? "Total Customers" : "My Customers"}
          value={loading ? "—" : data.total_customers}
          tone="green"
        />
        <StatCard
          icon={ClipboardCheck}
          label="My Tasks"
          value={loading ? "—" : data.my_tasks}
          tone="amber"
        />
        <StatCard
          icon={CalendarCheck}
          label="My Attendance"
          value={
            loading ? (
              "—"
            ) : data.my_attendance ? (
              <Badge status={data.my_attendance} />
            ) : (
              "—"
            )
          }
          tone="royal"
        />
        {isAdminLike && (
          <>
            <StatCard
              icon={Users}
              label="Team Size"
              value={loading ? "—" : data.team_size}
              tone="slate"
            />
            <StatCard
              icon={UserCheck}
              label="Present Today"
              value={
                loading
                  ? "—"
                  : data
                    ? `${data.present_today}/${data.team_size}`
                    : "—"
              }
              tone="green"
            />
          </>
        )}
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="card p-5">
          <h3 className="font-display font-semibold text-slate-800 dark:text-slate-100 mb-3">
            {isAdminLike ? "Recent Leads" : "My Recent Leads"}
          </h3>
          <div className="space-y-1">
            {(data?.recent_leads || []).length === 0 && !loading && (
              <p className="text-sm text-slate-400 py-6 text-center">
                No leads yet
              </p>
            )}
            {(data?.recent_leads || []).map((l) => (
              <div
                key={l.id}
                className="flex items-center justify-between py-2.5 border-b last:border-0 border-slate-100 dark:border-white/5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
                    {l.name}
                  </p>
                  <p className="text-xs text-slate-400 truncate">
                    {l.business}
                  </p>
                </div>
                <Badge status={l.stage} />
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <h3 className="font-display font-semibold text-slate-800 dark:text-slate-100 mb-3">
            {isAdminLike ? "Recent Tasks" : "My Tasks"}
          </h3>
          <div className="space-y-1">
            {(data?.recent_tasks || []).length === 0 && !loading && (
              <p className="text-sm text-slate-400 py-6 text-center">
                No tasks yet
              </p>
            )}
            {(data?.recent_tasks || []).map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between py-2.5 border-b last:border-0 border-slate-100 dark:border-white/5 gap-3"
              >
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
                  {t.description}
                </p>
                <div className="flex gap-1.5 shrink-0">
                  <Badge status={t.priority} />
                  <Badge status={t.status} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {!isAdminLike && (
        <div className="card p-5">
          <h3 className="font-display font-semibold text-slate-800 dark:text-slate-100 mb-3">
            My Recent Payslips
          </h3>
          <div className="space-y-4">
            {loading ? (
              <p className="text-sm text-slate-400 py-6">Loading payslips…</p>
            ) : (data?.my_payrolls || []).length === 0 ? (
              <p className="text-sm text-slate-400 py-6">
                No payslips available yet.
              </p>
            ) : (
              data.my_payrolls.map((p) => (
                <div
                  key={p.id}
                  className="border border-slate-200 dark:border-white/10 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <p className="text-sm text-slate-500">Payslip for</p>
                      <p className="font-semibold text-slate-800 dark:text-slate-100">
                        {p.month}
                      </p>
                    </div>
                    <Badge status={p.status} />
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="text-sm text-slate-600 dark:text-slate-300">
                      <div className="font-medium text-slate-700 dark:text-slate-200">
                        Payroll Period
                      </div>
                      <div>
                        {formatSafeDate(p.period_start)} –{" "}
                        {formatSafeDate(p.period_end)}
                      </div>
                    </div>
                    <div className="text-sm text-slate-600 dark:text-slate-300">
                      <div className="font-medium text-slate-700 dark:text-slate-200">
                        Transfer Date
                      </div>
                      <div>{formatSafeDate(p.transfer_date)}</div>
                    </div>
                    <div className="text-sm text-slate-600 dark:text-slate-300">
                      <div className="font-medium text-slate-700 dark:text-slate-200">
                        Commission Earned
                      </div>
                      <div>{p.commission_month || "—"}</div>
                    </div>
                    <div className="text-sm text-slate-600 dark:text-slate-300">
                      <div className="font-medium text-slate-700 dark:text-slate-200">
                        Net Pay
                      </div>
                      <div>£{p.net_pay}</div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
