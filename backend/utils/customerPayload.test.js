const test = require("node:test");
const assert = require("node:assert/strict");

const customerPayload = require("./customerPayload");

test("customerPayload keeps writable customer columns and drops response fields", () => {
  assert.deepEqual(
    customerPayload({
      full_name: "A. Customer",
      assigned_to: "user-id",
      assignee: { id: "user-id", full_name: "Sales User" },
      creator: { id: "creator-id", full_name: "Manager" },
      id: "customer-id",
      branch_id: "untrusted-branch-id",
    }),
    { full_name: "A. Customer", assigned_to: "user-id" },
  );
});
