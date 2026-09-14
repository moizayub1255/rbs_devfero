require("dotenv").config();
const supabase = require("../config/supabase");
const { hashPassword } = require("./authUtils");

(async () => {
  const full_name = process.env.SEED_ADMIN_NAME || "Admin User";
  const email = (
    process.env.SEED_ADMIN_EMAIL || "admin@dextrabit.com"
  ).toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || "ChangeMe123!";

  const { data: branch, error: branchError } = await supabase
    .from("branches")
    .select("id")
    .eq("status", "active")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (branchError || !branch) {
    console.error(
      "Failed to find an active branch:",
      branchError?.message || "none configured",
    );
    process.exit(1);
  }

  const { data: existing } = await supabase
    .from("users")
    .select("id, default_branch_id")
    .eq("email", email)
    .maybeSingle();
  if (existing) {
    await supabase
      .from("users")
      .update({ default_branch_id: existing.default_branch_id || branch.id })
      .eq("id", existing.id);
    await supabase
      .from("user_branch_access")
      .upsert(
        { user_id: existing.id, branch_id: branch.id },
        { onConflict: "user_id,branch_id" },
      );
    console.log(`Admin already exists: ${email}`);
    process.exit(0);
  }

  const password_hash = await hashPassword(password);
  const { data, error } = await supabase
    .from("users")
    .insert([
      {
        full_name,
        email,
        password_hash,
        role: "admin",
        department: "Management",
        status: "active",
        default_branch_id: branch.id,
        permissions: {
          dashboard: true,
          tasks: true,
          objections: true,
          attendance: true,
          leave: true,
          payroll: true,
          team_chat: true,
          employees: true,
          leads: true,
          customers: true,
          manage_logins: true,
        },
      },
    ])
    .select()
    .single();

  if (error) {
    console.error("Failed to seed admin:", error.message);
    process.exit(1);
  }

  const { error: accessError } = await supabase
    .from("user_branch_access")
    .insert({ user_id: data.id, branch_id: branch.id });
  if (accessError) {
    console.error("Failed to assign admin office:", accessError.message);
    process.exit(1);
  }

  console.log("✅ Admin account created:");
  console.log(`   Email:    ${email}`);
  console.log(`   Password: ${password}`);
  console.log("   Please log in and change the password immediately.");
  process.exit(0);
})();
