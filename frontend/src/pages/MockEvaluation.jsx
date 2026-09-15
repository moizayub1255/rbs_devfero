import { useEffect, useMemo, useState } from "react";
import {
  FileText,
  Plus,
  Pencil,
  Trash2,
  ShieldCheck,
  BriefcaseBusiness,
} from "lucide-react";
import { mockEvaluationApi } from "../services/endpoints";
import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../context/NotificationContext";
import DataTable from "../components/common/DataTable";
import Modal from "../components/common/Modal";
import ConfirmDialog from "../components/common/ConfirmDialog";
import Badge from "../components/common/Badge";
import StatCard from "../components/common/StatCard";
import { getErrorMessage } from "../utils/apiError";

const SCORE_OPTIONS = ["Poor", "Average", "Good", "Excellent"];
const DECISION_OPTIONS = ["Reject", "Hold", "Hire"];

const emptyForm = {
  sr_number: "",
  date: "",
  name: "",
  mobile_number: "",
  opening_introduction: "",
  communication_skills: "",
  english_fluency: "",
  confidence_professionalism: "",
  listening_understanding: "",
  sales_pitch: "",
  customer_handling: "",
  product_knowledge: "",
  closing_ability: "",
  director_decision: "",
  director_salary_suggestion: "",
  director_remarks: "",
  final_verdict: "",
  final_suggested_salary: "",
  final_remarks: "",
};

const scoreWeight = { Poor: 1, Average: 2, Good: 3, Excellent: 4 };

function renderStatus(value) {
  if (!value) return "—";
  return <Badge status={value.toLowerCase().replace(/\s+/g, "_") || value} />;
}

export default function MockEvaluation() {
  const { user, isAdminLike } = useAuth();
  const { pushToast } = useNotifications();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const isAdmin = user?.role === "admin";

  const load = async () => {
    try {
      setLoading(true);
      const { data } = await mockEvaluationApi.list();
      setRows(data || []);
    } catch (err) {
      pushToast({
        title: "Evaluation Error",
        message: getErrorMessage(err),
        tone: "danger",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const stats = useMemo(() => {
    const total = rows.length;
    const hired = rows.filter(
      (r) => r.final_verdict === "Hire" || r.director_decision === "Hire",
    ).length;
    const hold = rows.filter(
      (r) => r.final_verdict === "Hold" || r.director_decision === "Hold",
    ).length;
    const reject = rows.filter(
      (r) => r.final_verdict === "Reject" || r.director_decision === "Reject",
    ).length;
    return { total, hired, hold, reject };
  }, [rows]);

  const openAdd = () => {
    setForm({ ...emptyForm, sr_number: rows.length + 1 });
    setEditingId(null);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setForm({
      sr_number: row.sr_number ?? "",
      date: row.date?.slice(0, 10) || "",
      name: row.name || "",
      mobile_number: row.mobile_number || "",
      opening_introduction: row.opening_introduction || "",
      communication_skills: row.communication_skills || "",
      english_fluency: row.english_fluency || "",
      confidence_professionalism: row.confidence_professionalism || "",
      listening_understanding: row.listening_understanding || "",
      sales_pitch: row.sales_pitch || "",
      customer_handling: row.customer_handling || "",
      product_knowledge: row.product_knowledge || "",
      closing_ability: row.closing_ability || "",
      director_decision: row.director_decision || "",
      director_salary_suggestion: row.director_salary_suggestion ?? "",
      director_remarks: row.director_remarks || "",
      final_verdict: row.final_verdict || "",
      final_suggested_salary: row.final_suggested_salary ?? "",
      final_remarks: row.final_remarks || "",
    });
    setEditingId(row.id);
    setModalOpen(true);
  };

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        sr_number: form.sr_number ? Number(form.sr_number) : null,
        director_salary_suggestion:
          form.director_salary_suggestion === ""
            ? null
            : Number(form.director_salary_suggestion) || 0,
        final_suggested_salary:
          form.final_suggested_salary === ""
            ? null
            : Number(form.final_suggested_salary) || 0,
      };

      if (editingId) {
        await mockEvaluationApi.update(editingId, payload);
        pushToast({
          title: "Evaluation Updated",
          message: "Candidate evaluation updated.",
          tone: "success",
        });
      } else {
        await mockEvaluationApi.create(payload);
        pushToast({
          title: "Evaluation Added",
          message: "New mock evaluation created.",
          tone: "success",
        });
      }
      setModalOpen(false);
      setForm(emptyForm);
      load();
    } catch (err) {
      pushToast({
        title: "Evaluation Error",
        message: getErrorMessage(err),
        tone: "danger",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async () => {
    try {
      await mockEvaluationApi.remove(confirmDelete.id);
      pushToast({
        title: "Deleted",
        message: "Evaluation record deleted.",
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
    { key: "sr_number", header: "SR #" },
    { key: "date", header: "Date" },
    { key: "name", header: "Name" },
    { key: "mobile_number", header: "Mobile" },
    {
      key: "director_decision",
      header: "Director",
      render: (r) => renderStatus(r.director_decision),
    },
    {
      key: "final_verdict",
      header: "Final Verdict",
      render: (r) => renderStatus(r.final_verdict),
    },
    {
      key: "final_suggested_salary",
      header: "Final Salary",
      render: (r) => r.final_suggested_salary ?? "—",
    },
    {
      key: "actions",
      header: "",
      render: (r) => (
        <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
          <button className="btn-ghost !p-2" onClick={() => openEdit(r)}>
            <Pencil size={15} />
          </button>
          {isAdmin && (
            <button
              className="btn-ghost !p-2 text-red-500"
              onClick={() => setConfirmDelete(r)}
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-white">
            Mock Evaluations
          </h1>
          <p className="text-sm text-slate-500">
            Management & admin review for candidate hiring decisions.
          </p>
        </div>
        <button className="btn-primary" onClick={openAdd}>
          <Plus size={16} /> New Evaluation
        </button>
      </div>

      <div className="stat-grid">
        <StatCard
          icon={FileText}
          label="Total"
          value={stats.total || 0}
          tone="royal"
        />
        <StatCard
          icon={BriefcaseBusiness}
          label="Hire"
          value={stats.hired || 0}
          tone="emerald"
        />
        <StatCard
          icon={ShieldCheck}
          label="Hold"
          value={stats.hold || 0}
          tone="amber"
        />
        <StatCard
          icon={FileText}
          label="Reject"
          value={stats.reject || 0}
          tone="red"
        />
      </div>

      <div className="card">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10">
          <h2 className="text-lg font-semibold text-slate-800 dark:text-white">
            Candidate Records
          </h2>
        </div>
        <div className="mt-4">
          <DataTable
            columns={columns}
            rows={rows}
            loading={loading}
            emptyText="No evaluations found"
          />
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Evaluation" : "Add Evaluation"}
        size="xl"
      >
        <form onSubmit={submit} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <Field
              label="SR #"
              value={form.sr_number}
              onChange={(v) => handleChange("sr_number", v)}
              type="number"
            />
            <Field
              label="Date"
              value={form.date}
              onChange={(v) => handleChange("date", v)}
              type="date"
            />
            <Field
              label="Name"
              value={form.name}
              onChange={(v) => handleChange("name", v)}
            />
            <Field
              label="Mobile Number"
              value={form.mobile_number}
              onChange={(v) => handleChange("mobile_number", v)}
            />

            <SelectField
              label="Opening & Introduction"
              value={form.opening_introduction}
              options={SCORE_OPTIONS}
              onChange={(v) => handleChange("opening_introduction", v)}
            />
            <SelectField
              label="Communication Skills"
              value={form.communication_skills}
              options={SCORE_OPTIONS}
              onChange={(v) => handleChange("communication_skills", v)}
            />
            <SelectField
              label="English Fluency & Pronunciation"
              value={form.english_fluency}
              options={SCORE_OPTIONS}
              onChange={(v) => handleChange("english_fluency", v)}
            />
            <SelectField
              label="Confidence & Professionalism"
              value={form.confidence_professionalism}
              options={SCORE_OPTIONS}
              onChange={(v) => handleChange("confidence_professionalism", v)}
            />
            <SelectField
              label="Listening & Understanding"
              value={form.listening_understanding}
              options={SCORE_OPTIONS}
              onChange={(v) => handleChange("listening_understanding", v)}
            />
            <SelectField
              label="Sales Pitch"
              value={form.sales_pitch}
              options={SCORE_OPTIONS}
              onChange={(v) => handleChange("sales_pitch", v)}
            />
            <SelectField
              label="Customer Handling"
              value={form.customer_handling}
              options={SCORE_OPTIONS}
              onChange={(v) => handleChange("customer_handling", v)}
            />
            <SelectField
              label="Product Knowledge"
              value={form.product_knowledge}
              options={SCORE_OPTIONS}
              onChange={(v) => handleChange("product_knowledge", v)}
            />
            <SelectField
              label="Closing Ability"
              value={form.closing_ability}
              options={SCORE_OPTIONS}
              onChange={(v) => handleChange("closing_ability", v)}
            />

            {isAdmin && (
              <>
                <SelectField
                  label="Director Decision"
                  value={form.director_decision}
                  options={DECISION_OPTIONS}
                  onChange={(v) => handleChange("director_decision", v)}
                />
                <Field
                  label="Director Salary Suggestion (PKR)"
                  value={form.director_salary_suggestion}
                  onChange={(v) =>
                    handleChange("director_salary_suggestion", v)
                  }
                  type="number"
                />
                <div className="md:col-span-2 lg:col-span-3">
                  <Field
                    label="Director Remarks"
                    value={form.director_remarks}
                    onChange={(v) => handleChange("director_remarks", v)}
                    textarea
                  />
                </div>
                <SelectField
                  label="Final Verdict"
                  value={form.final_verdict}
                  options={DECISION_OPTIONS}
                  onChange={(v) => handleChange("final_verdict", v)}
                />
                <Field
                  label="Final Suggested Salary (PKR)"
                  value={form.final_suggested_salary}
                  onChange={(v) => handleChange("final_suggested_salary", v)}
                  type="number"
                />
                <div className="md:col-span-2 lg:col-span-3">
                  <Field
                    label="Final Remarks"
                    value={form.final_remarks}
                    onChange={(v) => handleChange("final_remarks", v)}
                    textarea
                  />
                </div>
              </>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-200 dark:border-white/10">
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!confirmDelete}
        title="Delete evaluation?"
        message="This will permanently remove this candidate evaluation record."
        confirmText="Delete"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={remove}
      />
    </div>
  );
}

function Field({ label, value, onChange, type = "text", textarea = false }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200">
        {label}
      </span>
      {textarea ? (
        <textarea
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          rows={3}
          className="input w-full resize-none"
        />
      ) : (
        <input
          type={type}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          className="input w-full"
        />
      )}
    </label>
  );
}

function SelectField({ label, value, onChange, options }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200">
        {label}
      </span>
      <select
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        className="input w-full"
      >
        <option value="">Select</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </label>
  );
}
