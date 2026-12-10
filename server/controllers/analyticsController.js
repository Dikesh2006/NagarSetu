import Complaint, {
  COMPLAINT_CATEGORIES,
  OPEN_COMPLAINT_STATUSES,
} from '../models/Complaint.js';
import User from '../models/User.js';
import Department from '../models/Department.js';
import SystemSetting from '../models/SystemSetting.js';
import { detectHotspots, getOrCreateSettings } from '../services/smartEngine.js';

export const getPublicStats = async (_req, res, next) => {
  try {
    const [
      totalReports,
      resolvedIssues,
      pendingIssues,
      activeCitizens,
      categoryCounts,
      recentIssues,
      mapMarkers,
    ] = await Promise.all([
      Complaint.countDocuments(),
      Complaint.countDocuments({ status: 'resolved' }),
      Complaint.countDocuments({ status: { $in: OPEN_COMPLAINT_STATUSES } }),
      User.countDocuments({ role: 'citizen', isActive: true }),
      Complaint.aggregate([
        { $group: { _id: '$category', count: { $sum: 1 } } },
      ]),
      Complaint.find()
        .select('complaintId title category priority status location createdAt images')
        .populate('departmentId', 'name code')
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      Complaint.find()
        .select('complaintId title category priority status location createdAt')
        .sort({ createdAt: -1 })
        .limit(60)
        .lean(),
    ]);

    const categoryMap = new Map(categoryCounts.map((c) => [c._id, c.count]));
    const categories = COMPLAINT_CATEGORIES.map((name) => ({
      name,
      count: categoryMap.get(name) || 0,
    }));

    const resolutionRate = totalReports > 0 ? Math.round((resolvedIssues / totalReports) * 100) : 0;

    res.json({
      stats: {
        totalReports,
        resolvedIssues,
        pendingIssues,
        activeCitizens,
        resolutionRate,
      },
      categories,
      recentIssues,
      mapMarkers,
    });
  } catch (error) {
    next(error);
  }
};

const parseLocalDateBound = (dateStr, isEnd = false) => {
  if (!dateStr) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split('-').map(Number);
    return isEnd
      ? new Date(y, m - 1, d, 23, 59, 59, 999)
      : new Date(y, m - 1, d, 0, 0, 0, 0);
  }
  const dt = new Date(dateStr);
  if (Number.isNaN(dt.getTime())) return null;
  if (isEnd) dt.setHours(23, 59, 59, 999);
  return dt;
};

const applyCreatedAtFilter = (target, startDate, endDate) => {
  if (!startDate && !endDate) return;
  target.createdAt = {};
  const start = parseLocalDateBound(startDate, false);
  const end = parseLocalDateBound(endDate, true);
  if (start) target.createdAt.$gte = start;
  if (end) target.createdAt.$lte = end;
};

export const getAdminAnalytics = async (req, res, next) => {
  try {
    const matchFilter = {};
    if (req.user.role === 'staff') {
      const deptId = req.user.departmentId?._id || req.user.departmentId;
      if (deptId) matchFilter.departmentId = deptId;
    }

    const { startDate, endDate } = req.query;
    applyCreatedAtFilter(matchFilter, startDate, endDate);

    const [
      allComplaints,
      departments,
      byCategory,
      byArea,
      monthlyTrends,
      dailyTrends,
      resolutionTimeByCat,
    ] = await Promise.all([
      Complaint.find(matchFilter)
        .select(
          'complaintId title category priority status aiVerification location departmentId createdAt resolvedAt acknowledgedAt'
        )
        .lean(),
      Department.find().select('name code isActive slaHours').lean(),
      Complaint.aggregate([
        { $match: matchFilter },
        {
          $group: {
            _id: '$category',
            total: { $sum: 1 },
            resolved: { $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] } },
            pending: {
              $sum: {
                $cond: [{ $in: ['$status', OPEN_COMPLAINT_STATUSES] }, 1, 0],
              },
            },
          },
        },
        { $sort: { total: -1 } },
      ]),
      Complaint.aggregate([
        { $match: matchFilter },
        {
          $group: {
            _id: '$location.area',
            total: { $sum: 1 },
            resolved: { $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] } },
            highPriority: {
              $sum: { $cond: [{ $in: ['$priority', ['high', 'critical']] }, 1, 0] },
            },
          },
        },
        { $sort: { total: -1 } },
        { $limit: 10 },
      ]),
      Complaint.aggregate([
        { $match: matchFilter },
        {
          $group: {
            _id: {
              year: { $year: '$createdAt' },
              month: { $month: '$createdAt' },
            },
            reported: { $sum: 1 },
            resolved: { $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] } },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
        { $limit: 12 },
      ]),
      Complaint.aggregate([
        {
          $match: {
            ...matchFilter,
            createdAt: { $gte: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000) },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            reported: { $sum: 1 },
            resolved: { $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] } },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Complaint.aggregate([
        {
          $match: {
            ...matchFilter,
            status: 'resolved',
            resolvedAt: { $ne: null },
          },
        },
        {
          $group: {
            _id: '$category',
            avgHours: {
              $avg: { $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 1000 * 60 * 60] },
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { avgHours: 1 } },
      ]),
    ]);

    const totalReports = allComplaints.length;
    const resolvedReports = allComplaints.filter((c) => c.status === 'resolved').length;
    const pendingReports = allComplaints.filter((c) =>
      ['submitted', 'under_verification', 'pending'].includes(c.status)
    ).length;
    const acknowledgedReports = allComplaints.filter((c) =>
      ['approved', 'assigned', 'acknowledged'].includes(c.status)
    ).length;
    const inProgressReports = allComplaints.filter((c) => c.status === 'in_progress').length;
    const rejectedReports = allComplaints.filter((c) => c.status === 'rejected').length;
    const aiVerifiedReports = allComplaints.filter(
      (c) => c.aiVerification?.status === 'ai_verified'
    ).length;
    const manualVerificationReports = allComplaints.filter(
      (c) => c.aiVerification?.status === 'needs_manual_review'
    ).length;
    const highPriorityIssues = allComplaints.filter(
      (c) => ['high', 'critical'].includes(c.priority) && c.status !== 'resolved' && c.status !== 'rejected'
    ).length;
    const unassignedCount = allComplaints.filter((c) => !c.departmentId).length;

    const resolvedWithDates = allComplaints.filter((c) => c.status === 'resolved' && c.resolvedAt);
    const avgResolutionHours = resolvedWithDates.length
      ? Number(
          (
            resolvedWithDates.reduce(
              (sum, c) => sum + (new Date(c.resolvedAt) - new Date(c.createdAt)) / (1000 * 60 * 60),
              0
            ) / resolvedWithDates.length
          ).toFixed(1)
        )
      : 0;

    const resolutionRate = totalReports > 0 ? Math.round((resolvedReports / totalReports) * 100) : 0;

    // Department performance
    const deptPerformance = departments.map((dept) => {
      const deptComps = allComplaints.filter(
        (c) => String(c.departmentId || '') === String(dept._id)
      );
      const resolved = deptComps.filter((c) => c.status === 'resolved');
      const open = deptComps.filter((c) => OPEN_COMPLAINT_STATUSES.includes(c.status));
      const avgHrs = resolved.length
        ? Number(
            (
              resolved.reduce(
                (s, c) => s + (new Date(c.resolvedAt) - new Date(c.createdAt)) / (1000 * 60 * 60),
                0
              ) / resolved.length
            ).toFixed(1)
          )
        : 0;
      return {
        _id: dept._id,
        name: dept.name,
        code: dept.code,
        total: deptComps.length,
        resolved: resolved.length,
        open: open.length,
        resolutionRate: deptComps.length ? Math.round((resolved.length / deptComps.length) * 100) : 0,
        avgResolutionHours: avgHrs,
      };
    });

    // Pending complaint aging buckets
    const now = Date.now();
    const pendingAgeBuckets = { under24h: 0, days1to3: 0, days3to7: 0, over7days: 0 };
    for (const c of allComplaints) {
      if (!OPEN_COMPLAINT_STATUSES.includes(c.status)) continue;
      const ageHours = (now - new Date(c.createdAt).getTime()) / (1000 * 60 * 60);
      if (ageHours < 24) pendingAgeBuckets.under24h += 1;
      else if (ageHours < 72) pendingAgeBuckets.days1to3 += 1;
      else if (ageHours < 168) pendingAgeBuckets.days3to7 += 1;
      else pendingAgeBuckets.over7days += 1;
    }

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const formattedMonthly = monthlyTrends.map((m) => ({
      label: `${monthNames[m._id.month - 1]} ${String(m._id.year).slice(2)}`,
      reported: m.reported,
      resolved: m.resolved,
    }));

    const settings = await getOrCreateSettings();
    const hotspots = detectHotspots(allComplaints, {
      radiusMeters: settings.hotspotRadiusMeters || 800,
      minComplaints: settings.hotspotMinComplaints || 2,
    });

    res.json({
      overview: {
        totalReports,
        resolvedReports,
        pendingReports,
        acknowledgedReports,
        inProgressReports,
        rejectedReports,
        aiVerifiedReports,
        manualVerificationReports,
        highPriorityIssues,
        unassignedCount,
        resolutionRate,
        avgResolutionHours,
      },
      byCategory: byCategory.map((c) => ({
        category: c._id,
        total: c.total,
        resolved: c.resolved,
        pending: c.pending,
      })),
      byArea: byArea.map((a) => ({
        area: a._id || 'Bhopal',
        total: a.total,
        resolved: a.resolved,
        highPriority: a.highPriority,
      })),
      monthlyTrends: formattedMonthly,
      dailyTrends: dailyTrends.map((d) => ({
        date: d._id,
        reported: d.reported,
        resolved: d.resolved,
      })),
      departmentPerformance: deptPerformance,
      resolutionTimeByCategory: resolutionTimeByCat.map((r) => ({
        category: r._id,
        avgHours: Number(r.avgHours.toFixed(1)),
        count: r.count,
      })),
      pendingAnalysis: [
        { bucket: '< 24 hrs', count: pendingAgeBuckets.under24h },
        { bucket: '1–3 days', count: pendingAgeBuckets.days1to3 },
        { bucket: '3–7 days', count: pendingAgeBuckets.days3to7 },
        { bucket: '7+ days', count: pendingAgeBuckets.over7days },
      ],
      hotspots,
    });
  } catch (error) {
    next(error);
  }
};

const escapeCSV = (val) => {
  let str = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(str) && !/^-\d+(\.\d+)?$/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const exportComplaintsCSV = async (req, res, next) => {
  try {
    const query = {};
    if (req.user.role === 'staff') {
      const deptId = req.user.departmentId?._id || req.user.departmentId;
      if (deptId) query.departmentId = deptId;
    }
    if (req.query.status && req.query.status !== 'all') query.status = req.query.status;
    if (req.query.category && req.query.category !== 'all') query.category = req.query.category;
    applyCreatedAtFilter(query, req.query.startDate, req.query.endDate);

    const complaints = await Complaint.find(query)
      .populate('citizenId', 'name email')
      .populate('departmentId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    const headers = [
      'Complaint ID',
      'Title',
      'Category',
      'Subcategory',
      'Priority',
      'Priority Score',
      'Status',
      'Citizen',
      'Department',
      'Area',
      'Address',
      'Latitude',
      'Longitude',
      'Submitted At',
      'Resolved At',
    ];

    const rows = complaints.map((c) => [
      c.complaintId,
      c.title,
      c.category,
      c.subcategory,
      c.priority,
      c.priorityScore,
      c.status,
      c.citizenId?.name || 'Citizen',
      c.departmentId?.name || 'Unassigned',
      c.location?.area || '',
      c.location?.address || '',
      c.location?.coordinates?.[1] ?? '',
      c.location?.coordinates?.[0] ?? '',
      c.createdAt ? new Date(c.createdAt).toISOString() : '',
      c.resolvedAt ? new Date(c.resolvedAt).toISOString() : '',
    ]);

    const csvContent = [headers, ...rows].map((row) => row.map(escapeCSV).join(',')).join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="nagarsetu-civic-report.csv"');
    res.send(csvContent);
  } catch (error) {
    next(error);
  }
};

export const getSettings = async (_req, res, next) => {
  try {
    const settings = await getOrCreateSettings();
    res.json({ settings });
  } catch (error) {
    next(error);
  }
};

export const updateSettings = async (req, res, next) => {
  try {
    let settings = await SystemSetting.findOne({ key: 'default' });
    if (!settings) {
      settings = await SystemSetting.create({ key: 'default' });
    }

    const {
      autoRoutingEnabled,
      duplicateRadiusMeters,
      duplicateWindowDays,
      hotspotRadiusMeters,
      hotspotMinComplaints,
      priorityWeights,
    } = req.body;

    if (autoRoutingEnabled !== undefined) settings.autoRoutingEnabled = Boolean(autoRoutingEnabled);
    if (duplicateRadiusMeters !== undefined)
      settings.duplicateRadiusMeters = Number(duplicateRadiusMeters);
    if (duplicateWindowDays !== undefined) settings.duplicateWindowDays = Number(duplicateWindowDays);
    if (hotspotRadiusMeters !== undefined) settings.hotspotRadiusMeters = Number(hotspotRadiusMeters);
    if (hotspotMinComplaints !== undefined)
      settings.hotspotMinComplaints = Number(hotspotMinComplaints);
    if (priorityWeights) {
      settings.priorityWeights = { ...settings.priorityWeights.toObject(), ...priorityWeights };
    }

    await settings.save();
    res.json({ message: 'System settings saved successfully.', settings });
  } catch (error) {
    next(error);
  }
};
