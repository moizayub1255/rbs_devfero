const crypto = require("crypto");
const router = require("express").Router();
const supabase = require("../config/supabase");
const { requireAuth, requireRole } = require("../middleware/auth");
const { applyBranch, branchPayload } = require("../utils/branchContext");

const TEXT_FIELDS = [
  "customer_name",
  "original_business_name",
  "applied_customer_name",
  "applied_business_name",
  "address",
  "phone",
  "email",
  "applied_home_address",
  "bank_name",
  "account_title",
  "sort_code",
  "account_number",
  "property_type",
  "fuel_type",
  "supplier",
  "supplier_account_number",
  "mpan_mprn",
  "status",
  "remarks",
];

const DATE_FIELDS = ["date_of_birth", "live_date"];
const PUBLIC_COLUMNS = [
  "id",
  ...TEXT_FIELDS,
  ...DATE_FIELDS,
  "branch_id",
  "created_by",
  "created_at",
  "updated_at",
];

function encryptionKey() {
  const value = process.env.SALES_RECORD_ENCRYPTION_KEY || "";
  if (!/^[a-f0-9]{64}$/i.test(value)) return null;
  return Buffer.from(value, "hex");
}

function encryptPortalPassword(password) {
  const key = encryptionKey();
  if (!key) return null;

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(password, "utf8"),
    cipher.final(),
  ]);
  return [
    "v1",
    iv.toString("base64"),
    cipher.getAuthTag().toString("base64"),
    encrypted.toString("base64"),
  ].join(":");
}

function normalizePayload(body = {}) {
  const payload = {};
  TEXT_FIELDS.forEach((field) => {
    const value = body[field];
    payload[field] = typeof value === "string" ? value.trim() || null : null;
  });

  for (const field of DATE_FIELDS) {
    const value = typeof body[field] === "string" ? body[field].trim() : "";
    if (!value) {
      payload[field] = null;
      continue;
    }
    const parsed = new Date(`${value}T00:00:00.000Z`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      Number.isNaN(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== value
    ) {
      return { error: `${field} must be a valid date.` };
    }
    payload[field] = value;
  }

  if (!payload.customer_name && !payload.applied_customer_name) {
    return { error: "Enter a customer name or applied customer name." };
  }
  return { payload };
}

router.use(requireAuth, requireRole("admin", "manager"));

router.get("/", async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, Number.parseInt(req.query.page_size, 10) || 25),
  );
  const search = String(req.query.search || "")
    .replace(/[,.()*%_\\"]/g, " ")
    .trim();

  let query = supabase
    .from("sales_records")
    .select(PUBLIC_COLUMNS.join(","), { count: "exact" })
    .order("created_at", { ascending: false });
  query = applyBranch(query, req);
  if (search) {
    const pattern = `%${search}%`;
    query = query.or(
      `customer_name.ilike.${pattern},applied_customer_name.ilike.${pattern},original_business_name.ilike.${pattern},applied_business_name.ilike.${pattern},supplier.ilike.${pattern},mpan_mprn.ilike.${pattern}`,
    );
  }

  const { data, error, count } = await query.range(
    (page - 1) * pageSize,
    page * pageSize - 1,
  );
  if (error) return res.status(500).json({ message: error.message });
  res.json({
    records: data || [],
    total: count || 0,
    page,
    page_size: pageSize,
  });
});

router.post("/", async (req, res) => {
  const normalized = normalizePayload(req.body);
  if (normalized.error)
    return res.status(400).json({ message: normalized.error });

  const password =
    typeof req.body.portal_password === "string"
      ? req.body.portal_password.trim()
      : "";
  if (password) {
    const encrypted = encryptPortalPassword(password);
    if (!encrypted) {
      return res.status(503).json({
        message:
          "Portal password storage is unavailable until SALES_RECORD_ENCRYPTION_KEY is configured.",
      });
    }
    normalized.payload.portal_password = encrypted;
  } else {
    normalized.payload.portal_password = null;
  }

  const payload = branchPayload(req, {
    ...normalized.payload,
    created_by: req.user.id,
  });
  const { data, error } = await supabase
    .from("sales_records")
    .insert([payload])
    .select(PUBLIC_COLUMNS.join(","))
    .single();
  if (error) return res.status(500).json({ message: error.message });
  res.status(201).json(data);
});

router.put("/:id", async (req, res) => {
  const normalized = normalizePayload(req.body);
  if (normalized.error)
    return res.status(400).json({ message: normalized.error });

  const updates = normalized.payload;
  if (req.body.clear_portal_password === true) {
    updates.portal_password = null;
  } else if (
    typeof req.body.portal_password === "string" &&
    req.body.portal_password.trim()
  ) {
    const encrypted = encryptPortalPassword(req.body.portal_password.trim());
    if (!encrypted) {
      return res.status(503).json({
        message:
          "Portal password storage is unavailable until SALES_RECORD_ENCRYPTION_KEY is configured.",
      });
    }
    updates.portal_password = encrypted;
  }

  const { data, error } = await supabase
    .from("sales_records")
    .update(
      branchPayload(req, { ...updates, updated_at: new Date().toISOString() }),
    )
    .eq("id", req.params.id)
    .eq("branch_id", req.branchId)
    .select(PUBLIC_COLUMNS.join(","))
    .single();
  if (error) return res.status(500).json({ message: error.message });
  res.json(data);
});

router.delete("/:id", async (req, res) => {
  const { error } = await supabase
    .from("sales_records")
    .delete()
    .eq("id", req.params.id)
    .eq("branch_id", req.branchId);
  if (error) return res.status(500).json({ message: error.message });
  res.json({ message: "Sales record deleted" });
});

module.exports = router;
