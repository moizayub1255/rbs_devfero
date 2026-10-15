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
const CANDIDATE_FIELDS = [
  ["sr_number", "SR #", "number"],
  ["date", "Date", "date"],
  ["name", "Name", "text"],
  ["mobile_number", "Mobile Number", "text"],
];
const EMPTY_FORM = {
  sr_number: "",
  date: "",
  name: "",
  mobile_number: "",
  employee_salary_expectation: "",
  hr_communication_skills: "",
  hr_english_fluency: "",
  hr_confidence_professionalism: "",
  hr_listening_understanding: "",
  hr_salary_suggestion: "",
  hr_suggestion: "",
  hr_remarks: "",
  personality: "",
  trainer_communication_skills: "",
  trainer_english_fluency: "",
  trainer_confidence_professionalism: "",
  trainer_listening_understanding: "",
  sales_attitude: "",
  punctuality: "",
  trainer_product_knowledge: "",
  overall_performance: "",
  trainer_suggestion: "",
  trainer_salary_suggestion: "",
  trainer_remarks: "",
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
const ROLE_FIELDS = {
  hr: [
    [
      "employee_salary_expectation",
      "Employee Salary Expectation (PKR)",
      "number",
    ],
    ["hr_communication_skills", "Communication Skills", "score"],
    ["hr_english_fluency", "English Fluency & Pronunciation", "score"],
    ["hr_confidence_professionalism", "Confidence & Professionalism", "score"],
    ["hr_listening_understanding", "Listening & Understanding", "score"],
    ["hr_salary_suggestion", "HR Salary Suggestion (PKR)", "number"],
    ["hr_suggestion", "HR Suggestion", "decision"],
    ["hr_remarks", "HR Remarks (internal only)", "textarea"],
  ],
  management: [
    ["personality", "Personality", "score"],
    ["trainer_communication_skills", "Communication Skills", "score"],
    ["trainer_english_fluency", "English Fluency & Pronunciation", "score"],
    [
      "trainer_confidence_professionalism",
      "Confidence & Professionalism",
      "score",
    ],
    ["trainer_listening_understanding", "Listening & Understanding", "score"],
    ["sales_attitude", "Sales Attitude", "score"],
    ["punctuality", "Punctuality", "score"],
    ["trainer_product_knowledge", "Product Knowledge", "score"],
    ["overall_performance", "Overall Performance", "score"],
    ["trainer_suggestion", "Trainer Suggestion", "decision"],
    ["trainer_salary_suggestion", "Trainer Salary Suggestion (PKR)", "number"],
    ["trainer_remarks", "Trainer Remarks (internal only)", "textarea"],
  ],
  admin: [
    ["opening_introduction", "Opening & Introduction", "score"],
    ["communication_skills", "Communication Skills", "score"],
    ["english_fluency", "English Fluency & Pronunciation", "score"],
    ["confidence_professionalism", "Confidence & Professionalism", "score"],
    ["listening_understanding", "Listening & Understanding", "score"],
    ["sales_pitch", "Sales Pitch", "score"],
    ["customer_handling", "Customer Handling", "score"],
    ["product_knowledge", "Product Knowledge", "score"],
    ["closing_ability", "Closing Ability", "score"],
    ["director_decision", "Director Decision", "decision"],
    [
      "director_salary_suggestion",
      "Director Salary Suggestion (PKR)",
      "number",
    ],
    ["director_remarks", "Director Remarks (internal only)", "textarea"],
    ["final_verdict", "Final Verdict", "decision"],
    ["final_suggested_salary", "Final Suggested Salary (PKR)", "number"],
    ["final_remarks", "Final Remarks", "textarea"],
  ],
};
const ADMIN_REVIEW_SECTIONS = [
  {
    title: "HR Review",
    fields: [
      ["hr_communication_skills", "Communication Skills"],
      ["hr_english_fluency", "English Fluency & Pronunciation"],
      ["hr_confidence_professionalism", "Confidence & Professionalism"],
      ["hr_listening_understanding", "Listening & Understanding"],
      [
        "employee_salary_expectation",
        "Employee Salary Expectation",
        "currency",
      ],
      ["hr_salary_suggestion", "HR Salary Suggestion", "currency"],
      ["hr_suggestion", "HR Suggestion"],
      ["hr_remarks", "HR Remarks"],
    ],
  },
  {
    title: "Management Review",
    fields: [
      ["personality", "Personality"],
      ["trainer_communication_skills", "Communication Skills"],
      ["trainer_english_fluency", "English Fluency & Pronunciation"],
      ["trainer_confidence_professionalism", "Confidence & Professionalism"],
      ["trainer_listening_understanding", "Listening & Understanding"],
      ["sales_attitude", "Sales Attitude"],
      ["punctuality", "Punctuality"],
      ["trainer_product_knowledge", "Product Knowledge"],
      ["overall_performance", "Overall Performance"],
      ["trainer_suggestion", "Trainer Suggestion"],
      ["trainer_salary_suggestion", "Trainer Salary Suggestion", "currency"],
      ["trainer_remarks", "Trainer Remarks"],
    ],
  },
];

function evaluatorRole(user) {
  const department = (user?.department || "").toLowerCase();
  if (user?.role === "admin") return "admin";
  if (department === "hr") return "hr";
  if (user?.role === "manager" || department === "management")
    return "management";
  return null;
}
function status(value) {
  return value ? (
    <Badge status={value.toLowerCase().replace(/\s+/g, "_")} />
  ) : (
    "—"
  );
}

export default function MockEvaluation() {
  const { user } = useAuth();
  const { pushToast } = useNotifications();
  const role = evaluatorRole(user);
  const isAdmin = role === "admin";
  const decisionField =
    role === "admin"
      ? "final_verdict"
      : role === "hr"
        ? "hr_suggestion"
        : "trainer_suggestion";
  const salaryField =
    role === "admin"
      ? "final_suggested_salary"
      : role === "hr"
        ? "hr_salary_suggestion"
        : "trainer_salary_suggestion";
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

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

  const stats = useMemo(
    () => ({
      total: rows.length,
      hired: rows.filter((row) => row[decisionField] === "Hire").length,
      hold: rows.filter((row) => row[decisionField] === "Hold").length,
      reject: rows.filter((row) => row[decisionField] === "Reject").length,
    }),
    [rows, decisionField],
  );

  const openAdd = () => {
    setForm({
      ...EMPTY_FORM,
      sr_number: rows.length + 1,
      date: new Date().toISOString().slice(0, 10),
    });
    setEditingId(null);
    setModalOpen(true);
  };
  const openEdit = (row) => {
    setForm(
      Object.keys(EMPTY_FORM).reduce(
        (next, key) => ({ ...next, [key]: row[key] ?? "" }),
        {},
      ),
    );
    setEditingId(row.id);
    setModalOpen(true);
  };
  const handleChange = (field, value) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const submit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const payload = { ...form };
      Object.keys(payload).forEach((key) => {
        if (key.includes("salary") || key === "sr_number")
          payload[key] = payload[key] === "" ? null : Number(payload[key]) || 0;
      });
      if (editingId) await mockEvaluationApi.update(editingId, payload);
      else await mockEvaluationApi.create(payload);
      pushToast({
        title: editingId ? "Evaluation Updated" : "Evaluation Added",
        message: "Evaluation saved successfully.",
        tone: "success",
      });
      setModalOpen(false);
      await load();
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
      setConfirmDelete(null);
      pushToast({
        title: "Deleted",
        message: "Evaluation record deleted.",
        tone: "success",
      });
      await load();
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
      key: decisionField,
      header:
        role === "admin"
          ? "Final Verdict"
          : role === "hr"
            ? "HR Suggestion"
            : "Trainer Suggestion",
      render: (row) => status(row[decisionField]),
    },
    {
      key: salaryField,
      header: "Salary Suggestion",
      render: (row) => row[salaryField] ?? "—",
    },
    {
      key: "actions",
      header: "",
      render: (row) => (
        <div
          className="flex gap-2"
          onClick={(event) => event.stopPropagation()}
        >
          <button className="btn-ghost !p-2" onClick={() => openEdit(row)}>
            <Pencil size={15} />
          </button>
          {isAdmin && (
            <button
              className="btn-ghost !p-2 text-red-500"
              onClick={() => setConfirmDelete(row)}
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
            {role === "admin"
              ? "Admin evaluation and final decision"
              : role === "hr"
                ? "HR candidate evaluation"
                : "Management candidate evaluation"}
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
          value={stats.total}
          tone="royal"
        />
        <StatCard
          icon={BriefcaseBusiness}
          label="Hire"
          value={stats.hired}
          tone="emerald"
        />
        <StatCard
          icon={ShieldCheck}
          label="Hold"
          value={stats.hold}
          tone="amber"
        />
        <StatCard
          icon={FileText}
          label="Reject"
          value={stats.reject}
          tone="red"
        />
      </div>
      <div className="card">
        <h2 className="text-lg font-semibold text-slate-800 dark:text-white pb-3 border-b border-slate-200 dark:border-white/10">
          Candidate Records
        </h2>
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
        title={
          editingId
            ? "Edit Evaluation"
            : `New ${role === "admin" ? "Admin" : role === "hr" ? "HR" : "Management"} Evaluation`
        }
        width="max-w-6xl"
      >
        <form onSubmit={submit} className="space-y-5">
          <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-white/10 dark:bg-white/[0.03]">
            <div className="mb-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Candidate information
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Shared record details used across the HR, Management, and Admin
                sheets.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              {CANDIDATE_FIELDS.map(([field, label, type]) => (
                <Field
                  key={field}
                  label={label}
                  value={form[field]}
                  onChange={(value) => handleChange(field, value)}
                  type={type}
                />
              ))}
            </div>
          </section>

          {isAdmin && editingId && (
            <section className="space-y-4">
              {ADMIN_REVIEW_SECTIONS.map((section) => (
                <ReviewSection
                  key={section.title}
                  section={section}
                  values={form}
                />
              ))}
            </section>
          )}

          <section className="rounded-xl border border-royal-200 bg-royal-50/50 p-4 dark:border-royal-400/20 dark:bg-royal-500/[0.06]">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-royal-600 dark:text-royal-300">
                  Evaluator section
                </p>
                <h4 className="mt-1 text-lg font-semibold text-slate-800 dark:text-white">
                  {role === "admin"
                    ? "Admin sheet"
                    : role === "hr"
                      ? "HR sheet"
                      : "Management sheet"}
                </h4>
              </div>
              <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-500 shadow-sm dark:bg-white/10 dark:text-slate-300">
                {role === "admin"
                  ? "Final authority"
                  : role === "hr"
                    ? "HR evaluation"
                    : "Trainer evaluation"}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {(ROLE_FIELDS[role] || []).map(([field, label, type]) =>
                type === "score" || type === "decision" ? (
                  <SelectField
                    key={field}
                    label={label}
                    value={form[field]}
                    options={
                      type === "score" ? SCORE_OPTIONS : DECISION_OPTIONS
                    }
                    onChange={(value) => handleChange(field, value)}
                  />
                ) : (
                  <div
                    key={field}
                    className={
                      type === "textarea" ? "md:col-span-2 lg:col-span-3" : ""
                    }
                  >
                    <Field
                      label={label}
                      value={form[field]}
                      onChange={(value) => handleChange(field, value)}
                      type={type === "textarea" ? "text" : type}
                      textarea={type === "textarea"}
                    />
                  </div>
                ),
              )}
            </div>
          </section>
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
          onChange={(event) => onChange(event.target.value)}
          rows={3}
          className="input w-full resize-none"
        />
      ) : (
        <input
          type={type}
          value={value ?? ""}
          onChange={(event) => onChange(event.target.value)}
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
        onChange={(event) => onChange(event.target.value)}
        className="input w-full"
      >
        <option value="">Select</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

function ReviewSection({ section, values }) {
  const hasReview = section.fields.some(
    ([field]) => values[field] !== "" && values[field] != null,
  );

  return (
    <section className="rounded-xl border border-slate-200 bg-surface-lightAlt p-4 dark:border-white/10 dark:bg-surface-darkAlt">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h4 className="font-semibold text-slate-800 dark:text-white">
          {section.title}
        </h4>
        <span
          className={`text-xs font-medium ${hasReview ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}
        >
          {hasReview ? "Review submitted" : "Review pending"}
        </span>
      </div>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        {section.fields.map(([field, label, format]) => {
          const value = values[field];
          const displayValue =
            value === "" || value == null
              ? "Not provided"
              : format === "currency"
                ? `PKR ${Number(value).toLocaleString()}`
                : value;
          const isRemarks = field.endsWith("remarks");

          return (
            <div
              key={field}
              className={isRemarks ? "sm:col-span-2 lg:col-span-3" : ""}
            >
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {label}
              </dt>
              <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-800 dark:text-slate-100">
                {displayValue}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
