import { connectDB } from '../config/db.js';
import Department from '../models/Department.js';
import {
  DEFAULT_DEPARTMENTS,
  ensureDefaultAdmin,
  ensureDefaultSettings,
} from './ensureAdmin.js';

const initializeCoreSetup = async () => {
  try {
    await connectDB();

    await ensureDefaultSettings();

    for (const dept of DEFAULT_DEPARTMENTS) {
      await Department.findOneAndUpdate(
        { code: dept.code },
        { $setOnInsert: dept },
        { upsert: true, new: true }
      );
    }

    const admin = await ensureDefaultAdmin();
    const deptCount = await Department.countDocuments();

    console.log('Core municipal setup initialized cleanly (no demo data inserted).');
    console.log(`Departments configured: ${deptCount}${admin ? ` | Admin: ${admin.email}` : ''}`);
    process.exit(0);
  } catch (error) {
    console.error('Initialization error:', error);
    process.exit(1);
  }
};

initializeCoreSetup();
