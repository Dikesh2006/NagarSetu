import User from '../models/User.js';
import Department from '../models/Department.js';
import SystemSetting from '../models/SystemSetting.js';
import { env } from '../config/env.js';

export const DEFAULT_DEPARTMENTS = [
  {
    name: 'Public Works Department',
    code: 'PWD',
    description:
      'Maintains city roads, resurfacing, potholes, damaged roads, and broken footpaths across Bhopal.',
    categories: ['Roads & Potholes'],
    handledIssues: ['Potholes', 'Damaged Roads', 'Broken Footpaths'],
    coverageAreas: ['ALL'],
    headName: 'Er. Rajesh Tiwari',
    contactEmail: 'pwd.bhopal@nagarsetu.gov.in',
    contactPhone: '+91-755-2551001',
    slaHours: 48,
    priorityBoost: 4,
  },
  {
    name: 'Sanitation Department',
    code: 'SAN',
    description:
      'Garbage collection, overflowing dustbins, street sweeping, and municipal waste management.',
    categories: ['Garbage & Sanitation'],
    handledIssues: ['Garbage Collection', 'Overflowing Dustbins', 'Waste Management'],
    coverageAreas: ['ALL'],
    headName: 'Dr. Meenakshi Joshi',
    contactEmail: 'sanitation.bhopal@nagarsetu.gov.in',
    contactPhone: '+91-755-2551002',
    slaHours: 24,
    priorityBoost: 2,
  },
  {
    name: 'Water Supply Department',
    code: 'WSD',
    description:
      'Water leakage repair, broken water pipelines, pressure balancing, and supply reliability.',
    categories: ['Water Leakage'],
    handledIssues: ['Water Leakage', 'Broken Water Pipelines', 'Water Supply Problems'],
    coverageAreas: ['ALL'],
    headName: 'Er. Vikramaditya Saxena',
    contactEmail: 'water.bhopal@nagarsetu.gov.in',
    contactPhone: '+91-755-2551003',
    slaHours: 24,
    priorityBoost: 6,
  },
  {
    name: 'Electricity Department',
    code: 'ELC',
    description:
      'Broken streetlights, LED fixture replacement, pole repairs, and electricity infrastructure issues.',
    categories: ['Streetlights'],
    handledIssues: ['Broken Streetlights', 'Electricity Infrastructure Issues'],
    coverageAreas: ['ALL'],
    headName: 'Er. Anurag Deshmukh',
    contactEmail: 'electricity.bhopal@nagarsetu.gov.in',
    contactPhone: '+91-755-2551004',
    slaHours: 36,
    priorityBoost: 5,
  },
  {
    name: 'Drainage Department',
    code: 'DRN',
    description:
      'Stormwater drains, sewage lines, manhole covers, and monsoon waterlogging mitigation.',
    categories: ['Drainage'],
    handledIssues: ['Blocked Drains', 'Sewage Problems', 'Waterlogging'],
    coverageAreas: ['ALL'],
    headName: 'Er. Sunita Kulkarni',
    contactEmail: 'drainage.bhopal@nagarsetu.gov.in',
    contactPhone: '+91-755-2551005',
    slaHours: 36,
    priorityBoost: 5,
  },
  {
    name: 'Public Infrastructure Department',
    code: 'PID',
    description:
      'Damaged public property, broken public facilities, parks, bus shelters, and civic assets.',
    categories: ['Public Infrastructure'],
    handledIssues: ['Damaged Public Property', 'Broken Public Facilities'],
    coverageAreas: ['ALL'],
    headName: 'Er. Harishankar Dubey',
    contactEmail: 'infra.bhopal@nagarsetu.gov.in',
    contactPhone: '+91-755-2551006',
    slaHours: 72,
    priorityBoost: 0,
  },
];

export const ensureDefaultSettings = async () => {
  const existing = await SystemSetting.findOne({ key: 'default' });
  if (existing) return existing;
  return SystemSetting.create({
    key: 'default',
    autoRoutingEnabled: true,
    duplicateRadiusMeters: 350,
    duplicateWindowDays: 14,
    hotspotRadiusMeters: 900,
    hotspotMinComplaints: 2,
    cityName: 'Bhopal',
    cityCenter: { lat: 23.2599, lng: 77.4126 },
  });
};

export const ensureDefaultDepartments = async () => {
  const count = await Department.countDocuments();
  if (count > 0) return;
  await Department.insertMany(DEFAULT_DEPARTMENTS);
  console.log('Initialized 6 default municipal departments.');
};

/**
 * Ensures at least one authorized Municipal Admin account, default routing
 * settings, and the 6 core municipal departments exist in MongoDB.
 */
export const ensureDefaultAdmin = async () => {
  try {
    await ensureDefaultSettings();
    await ensureDefaultDepartments();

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
    console.warn('Could not ensure default setup:', err.message);
    return null;
  }
};
