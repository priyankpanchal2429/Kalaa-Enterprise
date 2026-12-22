import { connectDB, disconnectDB } from '../connection.js';
import { AdminModel } from '../models/index.js';
import { DemoService } from '../../services/demo.service.js';

async function main() {
  const clean = process.argv.includes('--clean');
  await connectDB();

  if (clean) {
    await DemoService.clearDemoData();
    console.log('Cleared all DEMO-* records from database.');
  } else {
    const admin = await AdminModel.findOne({ isActive: true }).select('_id').lean();
    if (!admin) {
      console.error('No active admin found. Run init-admin first.');
      process.exit(1);
    }
    const status = await DemoService.seedDemoData(admin._id.toString());
    console.log('Seeded demo records:', JSON.stringify(status));
  }

  await disconnectDB();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
