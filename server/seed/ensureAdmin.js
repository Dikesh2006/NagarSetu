import User from '../models/User.js';
import { env } from '../config/env.js';

/**
 * Ensures at least one authorized Municipal Admin account exists in MongoDB
 * using secure environment variables and bcrypt password hashing.
 */
export const ensureDefaultAdmin = async () => {
  try {
    const existingAdmin = await User.findOne({ role: 'admin' }).select('_id email');
    if (existingAdmin) return existingAdmin;

    const email = String(env.admin.email || '').toLowerCase().trim();
    const password = String(env.admin.password || '');
    if (!email || !password) return null;

    const passwordHash = await User.hashPassword(password);
    const admin = await User.create({
      name: env.admin.name || 'Municipal Administrator',
      email,
      passwordHash,
      role: 'admin',
      phone: '+91-755-2550100',
      address: 'Bhopal Municipal Corporation HQ, Harshvardhan Complex',
      ward: 'Ward 24',
      isActive: true,
    });
    console.log(`Initial admin account ensured: ${admin.email}`);
    return admin;
  } catch (err) {
    console.warn('Could not ensure default admin:', err.message);
    return null;
  }
};
