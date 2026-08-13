import { useEffect, useState } from "react";
import { Building2, Pencil, Trash2 } from "lucide-react";
import { customersApi, usersApi } from "../services/endpoints";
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

const emptyForm = {
  full_name: "",
  business_name: "",
  address: "",
  phone: "",
  email: "",
  account_type: "commercial",
  fuel_type: "",
  supplier: "",
  assigned_to: "",
  monthly_value: "",
  notes: "",
  status: "active",
};

export default function Customers() {
  const { isAdminLike, user } = useAuth();
  const { pushToast } = useNotifications();
  const [rows, setRows] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [users, setUsers] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const load = () => {
    setLoading(true);
    customersApi
      .list({ search, type })
      .then(({ data }) => setRows(data))
      .finally(() => setLoading(false));
    customersApi.stats().then(({ data }) => setStats(data));
  };
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [search, type]);
  useEffect(() => {
    if (isAdminLike) usersApi.directory().then(({ data }) => setUsers(data));
  }, []);

  const openAdd = () => {
    setForm({ ...emptyForm, assigned_to: isAdminLike ? "" : user.id });
    setEditingId(null);
    setModalOpen(true);
  };
  const openEdit = (row) => {
    setForm({ ...emptyForm, ...row });
    setEditingId(row.id);
    setDetail(null);
    setModalOpen(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        monthly_value: Number(form.monthly_value) || 0,
      };
      if (editingId) {
        await customersApi.update(editingId, payload);
        pushToast({
          title: "Customer Updated",
          message: "Customer details saved successfully.",
          tone: "success",
        });
      } else {
        await customersApi.create(payload);
        pushToast({
          title: "Customer Created",
          message: "New customer added successfully.",
          tone: "success",
        });
      }
      setModalOpen(false);
      load();
    } catch (err) {
      pushToast({
        title: "Customer Error",
        message: getErrorMessage(err),
        tone: "danger",
      });
    }
  };

  const remove = async () => {
    try {
      await customersApi.remove(confirmDelete.id);
      pushToast({
        title: "Customer Deleted",
        message: "Customer removed successfully.",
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
    { key: "full_name", header: "Name" },
    { key: "business_name", header: "Business" },
    {
      key: "account_type",
      header: "Type",
      render: (r) => <span className="capitalize">{r.account_type}</span>,
    },
    { key: "fuel_type", header: "Fuel" },
    {
      key: "creator",
      header: "Created By",
      render: (r) => r.creator?.full_name,
    },
    {
      key: "monthly_value",
      header: "£/mo",
      render: (r) => `£${r.monthly_value}`,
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
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={Building2}
          label="Total Customers"
          value={stats.total ?? "—"}
          tone="royal"
        />
        <StatCard
          icon={Building2}
          label="Lost"
          value={stats.lost ?? 0}
          tone="red"
        />
        <StatCard
          icon={Building2}
          label="Commercial"
          value={stats.commercial ?? 0}
          tone="green"
        />
        <StatCard
          icon={Building2}
          label="Domestic"
          value={stats.domestic ?? 0}
          tone="slate"
        />
      </div>

      <Toolbar
        search={search}
        onSearchChange={setSearch}
        placeholder="Search customers…"
        onAdd={openAdd}
        addLabel="Add Customer"
        filters={
          <select
            className="input !w-auto"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            <option value="all">All Types</option>
            <option value="commercial">Commercial</option>
            <option value="domestic">Domestic</option>
          </select>
        }
      />
      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        onRowClick={setDetail}
        emptyText="No customers yet"
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Customer" : "Add Customer"}
        width="max-w-2xl"
      >
        <form onSubmit={submit} className="grid sm:grid-cols-2 gap-4">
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
            <label className="label">Business Name</label>
            <input
              className="input"
              value={form.business_name}
              onChange={(e) =>
                setForm({ ...form, business_name: e.target.value })
              }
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
          <div>
            <label className="label">Account Type</label>
            <select
              className="input"
              value={form.account_type}
              onChange={(e) =>
                setForm({ ...form, account_type: e.target.value })
              }
            >
              <option value="commercial">Commercial</option>
              <option value="domestic">Domestic</option>
            </select>
          </div>
          <div>
            <label className="label">Fuel Type</label>
            <input
              className="input"
              value={form.fuel_type}
              onChange={(e) => setForm({ ...form, fuel_type: e.target.value })}
            />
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
            <label className="label">Monthly Value (£)</label>
            <input
              type="number"
              className="input"
              value={form.monthly_value}
              onChange={(e) =>
                setForm({ ...form, monthly_value: e.target.value })
              }
            />
          </div>
          {isAdminLike && (
            <div>
              <label className="label">Created By</label>
              <select
                className="input"
                value={form.lead_created_by || form.assigned_to}
                onChange={(e) =>
                  setForm({
                    ...form,
                    lead_created_by: e.target.value,
                    assigned_to: e.target.value,
                  })
                }
              >
                <option value="">Select…</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="label">Status</label>
            <select
              className="input"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="active">Active</option>
              <option value="lost">Lost</option>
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
              {editingId ? "Save Changes" : "Add Customer"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail?.full_name}
        width="max-w-lg"
      >
        {detail && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <Info label="Business" value={detail.business_name} />
              <Info label="Type" value={detail.account_type} />
              <Info label="Phone" value={detail.phone} />
              <Info label="Email" value={detail.email} />
              <Info label="Fuel" value={detail.fuel_type} />
              <Info label="Supplier" value={detail.supplier} />
              <Info label="Monthly Value" value={`£${detail.monthly_value}`} />
              <Info label="Status" value={<Badge status={detail.status} />} />
              <Info label="Address" value={detail.address} />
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
        message={`Delete customer "${confirmDelete?.full_name}"?`}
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
