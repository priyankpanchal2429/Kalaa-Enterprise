import { ROLES } from '@kalaa/shared';
import { connectDB, disconnectDB } from '../connection.js';
import { AdminModel } from '../models/index.js';
import { hashPassword } from '../../utils/crypto.js';

async function main() {
  const name = process.env.INIT_ADMIN_NAME?.trim() || 'Super Admin';
  const email = process.env.INIT_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.INIT_ADMIN_PASSWORD;

  if (!email || !password || password.length < 10) {
    console.error(
      'Set INIT_ADMIN_EMAIL and INIT_ADMIN_PASSWORD (>= 10 chars) in env before running init-admin.',
    );
    process.exit(1);
  }

  await connectDB();
  const existing = await AdminModel.findOne({ email });
  if (existing) {
    console.log(`Admin already exists for ${email}. No changes made.`);
  } else {
    const passwordHash = await hashPassword(password);
    await AdminModel.create({
      name,
      email,
      passwordHash,
      role: ROLES.SUPER_ADMIN,
      isActive: true,
    });
    console.log(`Created Super Admin account: ${email}`);
  }
  await disconnectDB();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
