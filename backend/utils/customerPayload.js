const CUSTOMER_FIELDS = [
  "full_name",
  "business_name",
  "address",
  "phone",
  "email",
  "account_type",
  "fuel_type",
  "supplier",
  "assigned_to",
  "lead_created_by",
  "monthly_value",
  "notes",
  "status",
];

function customerPayload(body = {}) {
  return Object.fromEntries(
    CUSTOMER_FIELDS.filter((field) => body[field] !== undefined).map(
      (field) => [field, body[field]],
    ),
  );
}

module.exports = customerPayload;
