import { useEffect, useState } from "react";
import { Target, Pencil, Trash2 } from "lucide-react";
import { leadsApi, usersApi } from "../services/endpoints";
import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../context/NotificationContext";
import { getErrorMessage } from "../utils/apiError";
import DataTable from "../components/common/DataTable";
import Toolbar from "../components/common/Toolbar";
import Modal from "../components/common/Modal";
import ConfirmDialog from "../components/common/ConfirmDialog";
import Badge from "../components/common/Badge";
import StatCard from "../components/common/StatCard";
import titleCase from "../utils/titleCase";

const FUELS = [
  ["electric_only", "Electric Only"],
  ["gas_only", "Gas Only"],
  ["water_only", "Water Only"],
  ["elec_and_gas", "Elec & Gas"],
  ["elec_and_water", "Elec & Water"],
  ["elec_gas_and_water", "Elec, Gas & Water"],
];
const STAGES = [
  "new",
  "contacted",
  "quoted",
  "negotiating",
  "lost",
  "no_stage",
  "sale_done",
];
const stageLabel = (s) => titleCase(s);

const emptyForm = {
  name: "",
  business: "",
  type: "",
  fuel: "electric_only",
  stage: "new",
  date: "",
  assigned_to: "",
  address: "",
  phone: "",
  email: "",
  supplier: "",
  monthly_value: "",
  created_by: "",
  callback_date: "",
  callback_time: "",
  notes: "",
};

export default function Leads() {
  const { isAdminLike, user } = useAuth();
  const { pushToast } = useNotifications();
  const [rows, setRows] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [stage, setStage] = useState("all");
  const [assignedTo, setAssignedTo] = useState("all");
  const [users, setUsers] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const load = () => {
    setLoading(true);
    leadsApi
      .list({ search, type, stage, assigned_to: assignedTo })
      .then(({ data }) => setRows(data))
      .finally(() => setLoading(false));
    leadsApi.stats().then(({ data }) => setStats(data));
  };
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [search, type, stage, assignedTo]);
  useEffect(() => {
    usersApi.directory().then(({ data }) => setUsers(data));
  }, []);

  const openAdd = () => {
    setForm({
      ...emptyForm,
      assigned_to: isAdminLike ? "" : user.id,
      created_by: user.id,
    });
    setEditingId(null);
    setModalOpen(true);
  };
  const openEdit = (row) => {
    setForm({
      name: row.name,
      business: row.business,
      type: row.type,
      fuel: row.fuel,
      stage: row.stage,
      date: row.date?.slice(0, 10) || "",
      assigned_to: row.assigned_to || "",
      address: row.address || "",
      phone: row.phone || "",
      email: row.email || "",
      supplier: row.supplier || "",
      monthly_value: row.monthly_value || "",
      created_by: row.created_by || "",
      callback_date: row.callback_date || "",
      callback_time: row.callback_time || "",
      notes: row.notes || "",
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
      const payload = {
        ...form,
        monthly_value: Number(form.monthly_value) || 0,
      };
      if (editingId) {
        await leadsApi.update(editingId, payload);
        pushToast({
          title: "Lead Updated",
          message: "Lead saved successfully.",
          tone: "success",
        });
      } else {
        await leadsApi.create(payload);
        pushToast({
          title: "Lead Created",
          message: "New lead added successfully.",
          tone: "success",
        });
      }
      setModalOpen(false);
      load();
    } catch (err) {
      pushToast({
        title: "Lead Error",
        message: getErrorMessage(err),
        tone: "danger",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async () => {
    try {
      await leadsApi.remove(confirmDelete.id);
      pushToast({
        title: "Lead Deleted",
        message: "Lead removed successfully.",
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

  const columns = [
    { key: "name", header: "Name" },
    { key: "business", header: "Business" },
    { key: "type", header: "Type" },
    {
      key: "fuel",
      header: "Fuel",
      render: (r) => (
        <span className="capitalize">{r.fuel?.replace(/_/g, " ")}</span>
      ),
    },
    {
      key: "stage",
      header: "Stage",
      render: (r) => <Badge status={r.stage} />,
    },
    { key: "date", header: "Date" },
    {
      key: "assignee",
      header: "Assigned By",
      render: (r) => r.creator?.full_name,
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
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-8 gap-4">
        <StatCard
          icon={Target}
          label="Total"
          value={stats.total ?? "—"}
          tone="royal"
        />
        <StatCard
          icon={Target}
          label="New"
          value={stats.new ?? 0}
          tone="royal"
        />
        <StatCard
          icon={Target}
          label="Contacted"
          value={stats.contacted ?? 0}
          tone="slate"
        />
        <StatCard
          icon={Target}
          label="Quoted"
          value={stats.quoted ?? 0}
          tone="amber"
        />
        <StatCard
          icon={Target}
          label="Negotiating"
          value={stats.negotiating ?? 0}
          tone="amber"
        />
        <StatCard
          icon={Target}
          label="Sale Done"
          value={stats.sale_done ?? 0}
          tone="green"
        />
        <StatCard
          icon={Target}
          label="Lost"
          value={stats.lost ?? 0}
          tone="red"
        />
        <StatCard
          icon={Target}
          label="No Stage"
          value={stats.no_stage ?? 0}
          tone="slate"
        />
      </div>

      <Toolbar
        search={search}
        onSearchChange={setSearch}
        placeholder="Search leads…"
        onAdd={openAdd}
        addLabel="Add Lead"
        filters={
          <div className="flex gap-2 flex-wrap">
            <select
              className="input !w-auto"
              value={type}
              onChange={(e) => setType(e.target.value)}
            >
              <option value="all">All Types</option>
              <option value="commercial">Commercial</option>
              <option value="domestic">Domestic</option>
            </select>
            <select
              className="input !w-auto"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
            >
              <option value="all">All Stages</option>
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {stageLabel(s)}
                </option>
              ))}
            </select>
            {isAdminLike && (
              <select
                className="input !w-auto"
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
              >
                <option value="all">All Assignees</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name}
                  </option>
                ))}
              </select>
            )}
            {(type !== "all" || stage !== "all" || assignedTo !== "all") && (
              <button
                className="btn-secondary"
                onClick={() => {
                  setType("all");
                  setStage("all");
                  setAssignedTo("all");
                }}
              >
                Clear Filters
              </button>
            )}
          </div>
        }
      />
      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        onRowClick={setDetail}
        emptyText="No leads yet"
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Lead" : "Add Lead"}
        width="max-w-2xl"
      >
        <form onSubmit={submit} className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="label">Name</label>
            <input
              required
              className="input"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Business</label>
            <input
              className="input"
              value={form.business}
              onChange={(e) => setForm({ ...form, business: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Phone</label>
            <input
              className="input"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Email</label>
            <input
              type="email"
              className="input"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Address</label>
            <input
              className="input"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Type</label>
            <select
              className="input"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
            >
              <option value="">Select…</option>
              <option value="commercial">Commercial</option>
              <option value="domestic">Domestic</option>
            </select>
          </div>
          <div>
            <label className="label">Fuel</label>
            <select
              className="input"
              value={form.fuel}
              onChange={(e) => setForm({ ...form, fuel: e.target.value })}
            >
              {FUELS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Supplier</label>
            <input
              className="input"
              value={form.supplier}
              onChange={(e) => setForm({ ...form, supplier: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Monthly Value (€)</label>
            <input
              type="number"
              className="input"
              value={form.monthly_value}
              onChange={(e) =>
                setForm({ ...form, monthly_value: e.target.value })
              }
            />
          </div>
          <div>
            <label className="label">Stage</label>
            <select
              className="input"
              value={form.stage}
              onChange={(e) => setForm({ ...form, stage: e.target.value })}
            >
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {stageLabel(s)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Date</label>
            <input
              type="date"
              className="input"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
            />
          </div>
          {isAdminLike && (
            <>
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
              <div>
                <label className="label">Lead Created By</label>
                <select
                  className="input"
                  value={form.created_by}
                  onChange={(e) =>
                    setForm({ ...form, created_by: e.target.value })
                  }
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
          <div>
            <label className="label">Callback Date</label>
            <input
              type="date"
              className="input"
              value={form.callback_date}
              onChange={(e) =>
                setForm({ ...form, callback_date: e.target.value })
              }
            />
          </div>
          <div>
            <label className="label">Callback Time</label>
            <input
              type="time"
              className="input"
              value={form.callback_time}
              onChange={(e) =>
                setForm({ ...form, callback_time: e.target.value })
              }
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label">
              Notes{" "}
              <span className="normal-case font-normal text-slate-400">
                (typing "followup" or "objection" auto-creates a task)
              </span>
            </label>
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
            <button disabled={submitting} className="btn-primary">
              {submitting ? "Saving…" : editingId ? "Save Changes" : "Add Lead"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail?.name}
        width="max-w-lg"
      >
        {detail && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <Info label="Business" value={detail.business} />
              <Info label="Type" value={detail.type} />
              <Info label="Fuel" value={detail.fuel?.replace(/_/g, " ")} />
              <Info label="Stage" value={<Badge status={detail.stage} />} />
              <Info label="Phone" value={detail.phone} />
              <Info label="Email" value={detail.email} />
              <Info label="Supplier" value={detail.supplier} />
              <Info
                label="Monthly Value"
                value={`€${detail.monthly_value || 0}`}
              />
              <Info label="Date" value={detail.date} />
              <Info label="Notes" value={detail.notes} />
            </div>
            <div className="flex justify-end gap-2">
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
        message={`Delete lead "${confirmDelete?.name}"?`}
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
