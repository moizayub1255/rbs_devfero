import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Pencil, Trash2 } from "lucide-react";
import { salesRecordsApi } from "../services/endpoints";
import { useNotifications } from "../context/NotificationContext";
import { getErrorMessage } from "../utils/apiError";
import DataTable from "../components/common/DataTable";
import Toolbar from "../components/common/Toolbar";
import Modal from "../components/common/Modal";
import ConfirmDialog from "../components/common/ConfirmDialog";
import Badge from "../components/common/Badge";

const PAGE_SIZE = 25;

const emptyForm = {
  customer_name: "",
  original_business_name: "",
  applied_customer_name: "",
  applied_business_name: "",
  address: "",
  phone: "",
  email: "",
  portal_password: "",
  date_of_birth: "",
  applied_home_address: "",
  bank_name: "",
  account_title: "",
  sort_code: "",
  account_number: "",
  property_type: "",
  fuel_type: "",
  supplier: "",
  supplier_account_number: "",
  mpan_mprn: "",
  live_date: "",
  status: "",
  remarks: "",
};

const sections = [
  {
    title: "Customer & business",
    fields: [
      { key: "customer_name", label: "Customer Name" },
      { key: "original_business_name", label: "Original Business Name" },
      { key: "applied_customer_name", label: "Applied Customer Name" },
      { key: "applied_business_name", label: "Applied Bus Name" },
      { key: "address", label: "Address", wide: true },
      { key: "phone", label: "Number", type: "tel" },
      { key: "email", label: "Email", type: "email" },
      {
        key: "portal_password",
        label: "Portal Password",
        type: "password",
        placeholder: "Leave blank to keep the saved password",
        wide: true,
      },
      { key: "date_of_birth", label: "DOB", type: "date" },
      {
        key: "applied_home_address",
        label: "Applied Home Address",
        wide: true,
      },
    ],
  },
  {
    title: "Bank details",
    fields: [
      { key: "bank_name", label: "Bank Name" },
      { key: "account_title", label: "Account Title" },
      { key: "sort_code", label: "Sort Code" },
      { key: "account_number", label: "Account Number" },
    ],
  },
  {
    title: "Supply & status",
    fields: [
      {
        key: "property_type",
        label: "Property Type",
        options: ["Commercial", "Domestic"],
      },
      {
        key: "fuel_type",
        label: "Fuel Type",
        options: ["Elect", "Gas", "Water", "Elect&Gas"],
      },
      { key: "supplier", label: "Supplier" },
      { key: "supplier_account_number", label: "Supplier Account Number" },
      { key: "mpan_mprn", label: "MPAN/MPRN" },
      { key: "live_date", label: "Live Date", type: "date" },
      {
        key: "status",
        label: "Status",
        options: ["Applied", "Live", "COT In Process", "Acc Closed"],
      },
      { key: "remarks", label: "Remarks", multiline: true, wide: true },
    ],
  },
];

function Field({ field, value, onChange }) {
  const controlClass = "input";
  return (
    <label className={field.wide ? "sm:col-span-2" : ""}>
      <span className="label">{field.label}</span>
      {field.options ? (
        <select
          className={controlClass}
          value={value}
          onChange={(event) => onChange(field.key, event.target.value)}
        >
          <option value="">Select {field.label.toLowerCase()}</option>
          {field.options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : field.multiline ? (
        <textarea
          className={`${controlClass} min-h-24 resize-y`}
          value={value}
          onChange={(event) => onChange(field.key, event.target.value)}
        />
      ) : (
        <input
          type={field.type || "text"}
          className={controlClass}
          value={value}
          placeholder={field.placeholder}
          autoComplete={field.type === "password" ? "new-password" : undefined}
          onChange={(event) => onChange(field.key, event.target.value)}
        />
      )}
    </label>
  );
}

export default function SalesRecords() {
  const { pushToast } = useNotifications();
  const [records, setRecords] = useState([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      salesRecordsApi
        .list({ search, page, page_size: PAGE_SIZE })
        .then(({ data }) => {
          if (!active) return;
          setRecords(data.records || []);
          setTotal(data.total || 0);
          setLoadError("");
        })
        .catch((error) => {
          if (active) setLoadError(getErrorMessage(error));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, page]);

  const refresh = () => {
    salesRecordsApi
      .list({ search, page, page_size: PAGE_SIZE })
      .then(({ data }) => {
        setRecords(data.records || []);
        setTotal(data.total || 0);
      })
      .catch((error) => setLoadError(getErrorMessage(error)));
  };

  const openAdd = () => {
    setForm({ ...emptyForm });
    setEditingId(null);
    setModalOpen(true);
  };

  const openEdit = (record) => {
    setForm({ ...emptyForm, ...record, portal_password: "" });
    setEditingId(record.id);
    setModalOpen(true);
  };

  const updateField = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    try {
      if (editingId) {
        await salesRecordsApi.update(editingId, form);
      } else {
        await salesRecordsApi.create(form);
      }
      pushToast({
        title: editingId ? "Sales Record Updated" : "Sales Record Added",
        message: "The sales record has been saved.",
        tone: "success",
      });
      setModalOpen(false);
      refresh();
    } catch (error) {
      pushToast({
        title: "Save Failed",
        message: getErrorMessage(error),
        tone: "danger",
      });
    }
  };

  const remove = async () => {
    try {
      await salesRecordsApi.remove(confirmDelete.id);
      pushToast({
        title: "Sales Record Deleted",
        message: "The record has been removed.",
        tone: "success",
      });
      setConfirmDelete(null);
      refresh();
    } catch (error) {
      pushToast({
        title: "Delete Failed",
        message: getErrorMessage(error),
        tone: "danger",
      });
    }
  };

  const columns = [
    { key: "customer_name", header: "Customer" },
    { key: "original_business_name", header: "Original Business" },
    { key: "applied_customer_name", header: "Applied Customer" },
    { key: "applied_business_name", header: "Applied Business" },
    { key: "supplier", header: "Supplier" },
    { key: "property_type", header: "Property" },
    { key: "fuel_type", header: "Fuel" },
    {
      key: "live_date",
      header: "Live Date",
      render: (record) => record.live_date || "—",
    },
    {
      key: "status",
      header: "Status",
      render: (record) => <Badge status={record.status} />,
    },
    {
      key: "actions",
      header: "",
      render: (record) => (
        <div className="flex gap-1">
          <button
            className="btn-ghost !p-2"
            aria-label="Edit sales record"
            title="Edit sales record"
            onClick={() => openEdit(record)}
          >
            <Pencil size={15} />
          </button>
          <button
            className="btn-ghost !p-2 text-red-500"
            aria-label="Delete sales record"
            title="Delete sales record"
            onClick={() => setConfirmDelete(record)}
          >
            <Trash2 size={15} />
          </button>
        </div>
      ),
    },
  ];

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <div>
        <h1 className="text-xl font-display font-semibold text-slate-800 dark:text-slate-100">
          Sales Records
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {total} {total === 1 ? "record" : "records"}
        </p>
      </div>

      <Toolbar
        search={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        placeholder="Search customers, businesses, suppliers…"
        onAdd={openAdd}
        addLabel="Add Sales Record"
      />

      {loadError && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {loadError}
        </p>
      )}

      <DataTable
        columns={columns}
        rows={records}
        loading={loading}
        emptyText="No sales records found"
      />

      <div className="flex items-center justify-between gap-3 text-sm text-slate-500 dark:text-slate-400">
        <span>
          {total
            ? `${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, total)} of ${total}`
            : "0 records"}
        </span>
        <div className="flex items-center gap-2">
          <button
            className="btn-ghost !p-2"
            aria-label="Previous page"
            disabled={page <= 1}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            <ChevronLeft size={18} />
          </button>
          <span>
            {page} / {totalPages}
          </span>
          <button
            className="btn-ghost !p-2"
            aria-label="Next page"
            disabled={page >= totalPages}
            onClick={() =>
              setPage((current) => Math.min(totalPages, current + 1))
            }
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Sales Record" : "Add Sales Record"}
        width="max-w-5xl"
      >
        <form onSubmit={submit}>
          <div className="space-y-6">
            {sections.map((section) => (
              <fieldset key={section.title}>
                <legend className="mb-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {section.title}
                </legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  {section.fields.map((field) => (
                    <Field
                      key={field.key}
                      field={field}
                      value={form[field.key] || ""}
                      onChange={updateField}
                    />
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
          <div className="mt-6 flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-white/10">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {editingId ? "Save Changes" : "Add Record"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!confirmDelete}
        title="Delete Sales Record?"
        message="This record will be permanently deleted."
        onConfirm={remove}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
