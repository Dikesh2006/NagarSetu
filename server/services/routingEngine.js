import Department from '../models/Department.js';
import Staff from '../models/Staff.js';
import Complaint, { OPEN_COMPLAINT_STATUSES } from '../models/Complaint.js';
import { getOrCreateSettings } from './smartEngine.js';

const DEFAULT_CATEGORY_DEPARTMENT_MAP = {
  'Roads & Potholes': 'Public Works Department',
  'Garbage & Sanitation': 'Sanitation Department',
  'Water Leakage': 'Water Supply Department',
  Streetlights: 'Electricity Department',
  Drainage: 'Drainage Department',
  'Public Infrastructure': 'Public Infrastructure Department',
};

const areaMatchesCoverage = (coverageAreas = [], area = '', ward = '') => {
  if (!coverageAreas || coverageAreas.length === 0) return false;
  const normalizedCoverage = coverageAreas.map((a) => String(a).trim().toLowerCase());
  if (normalizedCoverage.includes('all') || normalizedCoverage.includes('bhopal')) {
    return true;
  }
  const targetArea = String(area || '').trim().toLowerCase();
  const targetWard = String(ward || '').trim().toLowerCase();
  return normalizedCoverage.some(
    (c) =>
      (targetArea && (targetArea.includes(c) || c.includes(targetArea))) ||
      (targetWard && (targetWard.includes(c) || c.includes(targetWard)))
  );
};

/**
 * Smart Automated Routing Engine.
 * Considers category, location/coverage area, active department status, and staff workload.
 * Falls back cleanly to unassigned admin queue if automated assignment cannot be satisfied.
 */
export const routeComplaintAutomatically = async ({ category, area = '', ward = '' }) => {
  const settings = await getOrCreateSettings();

  if (!settings.autoRoutingEnabled) {
    return {
      routed: false,
      department: null,
      staff: null,
      routingStatus: 'unassigned_queue',
      routingNotes: 'Automated routing is disabled in system settings; queued for manual admin triage.',
    };
  }

  const activeDepartments = await Department.find({ isActive: true }).lean();
  if (!activeDepartments.length) {
    return {
      routed: false,
      department: null,
      staff: null,
      routingStatus: 'unassigned_queue',
      routingNotes: 'No active municipal departments configured; sent to unassigned admin queue.',
    };
  }

  // 1. Match department by configured categories array, or fallback by canonical name mapping
  let categoryMatches = activeDepartments.filter((dept) =>
    (dept.categories || []).some((cat) => cat.toLowerCase() === String(category).toLowerCase())
  );

  if (!categoryMatches.length && DEFAULT_CATEGORY_DEPARTMENT_MAP[category]) {
    const targetName = DEFAULT_CATEGORY_DEPARTMENT_MAP[category].toLowerCase();
    categoryMatches = activeDepartments.filter((d) => d.name.toLowerCase() === targetName);
  }

  if (!categoryMatches.length) {
    return {
      routed: false,
      department: null,
      staff: null,
      routingStatus: 'unassigned_queue',
      routingNotes: `No active department mapped for category "${category}"; sent to unassigned admin queue.`,
    };
  }

  // 2. Verify coverage area compatibility
  const coverageMatches = categoryMatches.filter((dept) =>
    areaMatchesCoverage(dept.coverageAreas, area, ward)
  );

  const selectedDept = coverageMatches[0];
  if (!selectedDept) {
    return {
      routed: false,
      department: null,
      staff: null,
      routingStatus: 'unassigned_queue',
      routingNotes: `Matching department(s) do not cover "${area || ward || 'this location'}"; sent to unassigned admin queue.`,
    };
  }

  // 3. Find best available staff member in selected department (preferring zone match & lowest open workload)
  const deptStaff = await Staff.find({
    departmentId: selectedDept._id,
    isAvailable: true,
  })
    .populate('userId', 'name isActive')
    .lean();

  const activeStaff = deptStaff.filter((s) => s.userId && s.userId.isActive !== false);

  let selectedStaff = null;
  if (activeStaff.length > 0) {
    const workloadCounts = await Complaint.aggregate([
      {
        $match: {
          assignedStaffId: { $in: activeStaff.map((s) => s._id) },
          status: { $in: OPEN_COMPLAINT_STATUSES },
        },
      },
      { $group: { _id: '$assignedStaffId', count: { $sum: 1 } } },
    ]);

    const workloadMap = new Map(workloadCounts.map((w) => [String(w._id), w.count]));
    const normalizedArea = String(area || '').toLowerCase();

    const scoredStaff = activeStaff
      .map((s) => {
        const currentLoad = workloadMap.get(String(s._id)) || 0;
        const zoneMatch = (s.assignedZones || []).some(
          (z) =>
            z.toLowerCase() === 'all' ||
            (normalizedArea && normalizedArea.includes(z.toLowerCase()))
        );
        return {
          staff: s,
          currentLoad,
          hasCapacity: currentLoad < (s.maxCapacity || 15),
          zoneMatch,
        };
      })
      .filter((item) => item.hasCapacity)
      .sort((a, b) => {
        if (a.zoneMatch !== b.zoneMatch) return a.zoneMatch ? -1 : 1;
        return a.currentLoad - b.currentLoad;
      });

    selectedStaff = scoredStaff[0]?.staff || null;
  }

  const noteParts = [
    `Auto-routed to ${selectedDept.name} based on category (${category}) and coverage area (${area || 'Bhopal'}).`,
  ];
  if (selectedStaff) {
    noteParts.push(`Assigned field officer: ${selectedStaff.userId.name} (${selectedStaff.employeeId}).`);
  } else {
    noteParts.push('Department head queue (no staff auto-assigned due to capacity/availability).');
  }

  return {
    routed: true,
    department: selectedDept,
    staff: selectedStaff,
    routingStatus: 'auto_assigned',
    routingNotes: noteParts.join(' '),
  };
};
