require('dotenv').config();
const supabase = require('../config/supabase');
const { hashPassword } = require('./authUtils');

(async () => {
  const full_name = process.env.SEED_ADMIN_NAME || 'Admin User';
  const email = (process.env.SEED_ADMIN_EMAIL || 'admin@dextrabit.com').toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || 'ChangeMe123!';

  const { data: existing } = await supabase.from('users').select('id').eq('email', email).single();
  if (existing) {
    console.log(`Admin already exists: ${email}`);
    process.exit(0);
  }

  const password_hash = await hashPassword(password);
  const { data, error } = await supabase
    .from('users')
    .insert([{
      full_name, email, password_hash, role: 'admin', department: 'Management', status: 'active',
      permissions: {
        dashboard: true, tasks: true, objections: true, attendance: true, leave: true,
        payroll: true, team_chat: true, employees: true, leads: true, customers: true, manage_logins: true,
      },
    }])
    .select()
    .single();

  if (error) {
    console.error('Failed to seed admin:', error.message);
    process.exit(1);
  }

  console.log('✅ Admin account created:');
  console.log(`   Email:    ${email}`);
  console.log(`   Password: ${password}`);
  console.log('   Please log in and change the password immediately.');
  process.exit(0);
})();
