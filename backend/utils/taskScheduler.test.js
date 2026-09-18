const test = require("node:test");
const assert = require("node:assert/strict");

const {
  normalizeAutoCheckoutEmails,
  normalizeAutoCheckoutTime,
  resolveAutoCheckoutTime,
} = require("./taskScheduler");

test("normalizeAutoCheckoutEmails trims and lowercases configured emails", () => {
  assert.deepEqual(
    normalizeAutoCheckoutEmails(
      "user@example.com, ADMIN@EXAMPLE.COM , , second@example.com",
    ),
    ["user@example.com", "admin@example.com", "second@example.com"],
  );
});

test("normalizeAutoCheckoutTime converts 12h clock to DB time", () => {
  assert.equal(normalizeAutoCheckoutTime("6:00 PM"), "18:00:00");
  assert.equal(normalizeAutoCheckoutTime("6:00 pm"), "18:00:00");
  assert.equal(normalizeAutoCheckoutTime("09:30 AM"), "09:30:00");
});

test("resolveAutoCheckoutTime preserves a real earlier checkout and only auto-checks out when due", () => {
  assert.deepEqual(
    resolveAutoCheckoutTime({
      currentTime: "22:00:00",
      scheduledTime: "22:00:00",
      existingCheckoutTime: "21:45:00",
    }),
    { shouldApply: false, value: "21:45:00" },
  );

  assert.deepEqual(
    resolveAutoCheckoutTime({
      currentTime: "22:05:00",
      scheduledTime: "22:00:00",
      existingCheckoutTime: null,
    }),
    { shouldApply: true, value: "22:00:00" },
  );

  assert.deepEqual(
    resolveAutoCheckoutTime({
      currentTime: "21:59:00",
      scheduledTime: "22:00:00",
      existingCheckoutTime: null,
    }),
    { shouldApply: false, value: null },
  );
});
