import Department from '../models/Department.js';
import Complaint, { OPEN_COMPLAINT_STATUSES } from '../models/Complaint.js';
import Staff from '../models/Staff.js';

export const getDepartments = async (_req, res, next) => {
  try {
    const departments = await Department.find().sort({ name: 1 }).lean();

    const [complaintAgg, staffAgg] = await Promise.all([
      Complaint.aggregate([
        { $match: { departmentId: { $ne: null } } },
        {
          $group: {
            _id: '$departmentId',
            total: { $sum: 1 },
            pending: {
              $sum: {
                $cond: [
                  { $in: ['$status', ['submitted', 'under_verification', 'pending']] },
                  1,
                  0,
                ],
              },
            },
            acknowledged: {
              $sum: { $cond: [{ $in: ['$status', ['approved', 'assigned', 'acknowledged']] }, 1, 0] },
            },
            inProgress: { $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] } },
            workCompleted: { $sum: { $cond: [{ $eq: ['$status', 'work_completed'] }, 1, 0] } },
            resolved: { $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] } },
            rejected: { $sum: { $cond: [{ $eq: ['$status', 'rejected'] }, 1, 0] } },
            pendingAcceptance: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ['$departmentAcceptance.status', 'pending_acceptance'] },
                      { $not: [{ $in: ['$status', ['resolved', 'rejected']] }] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            returned: {
              $sum: { $cond: [{ $eq: ['$departmentAcceptance.status', 'returned'] }, 1, 0] } },
            avgResolutionHours: {
              $avg: {
                $cond: [
                  { $and: [{ $eq: ['$status', 'resolved'] }, { $ne: ['$resolvedAt', null] }] },
                  { $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 1000 * 60 * 60] },
                  null,
                ],
              },
            },
          },
        },
      ]),
      Staff.aggregate([
        { $group: { _id: '$departmentId', staffCount: { $sum: 1 } } },
      ]),
    ]);

    const compMap = new Map(complaintAgg.map((c) => [String(c._id), c]));
    const staffMap = new Map(staffAgg.map((s) => [String(s._id), s.staffCount]));

    const enriched = departments.map((dept) => {
      const stats = compMap.get(String(dept._id)) || {
        total: 0,
        pending: 0,
        acknowledged: 0,
        inProgress: 0,
        workCompleted: 0,
        resolved: 0,
        rejected: 0,
        pendingAcceptance: 0,
        returned: 0,
        avgResolutionHours: null,
      };
      const resolutionRate = stats.total > 0 ? Math.round((stats.resolved / stats.total) * 100) : 0;
      return {
        ...dept,
        staffCount: staffMap.get(String(dept._id)) || 0,
        metrics: {
          ...stats,
          avgResolutionHours:
            stats.avgResolutionHours !== null ? Number(stats.avgResolutionHours.toFixed(1)) : 0,
          resolutionRate,
        },
      };
    });

    res.json({ departments: enriched });
  } catch (error) {
    next(error);
  }
};

export const createDepartment = async (req, res, next) => {
  try {
    const {
      name,
      code,
      description,
      categories,
      handledIssues,
      coverageAreas,
      headName,
      contactEmail,
      contactPhone,
      slaHours,
      priorityBoost,
      isActive,
    } = req.body;

    if (!name || !code) {
      return res.status(400).json({ message: 'Department name and code are required.' });
    }

    const department = await Department.create({
      name: String(name).trim(),
      code: String(code).trim().toUpperCase(),
      description: description || '',
      categories: Array.isArray(categories) ? categories : [],
      handledIssues: Array.isArray(handledIssues) ? handledIssues : [],
      coverageAreas: Array.isArray(coverageAreas) && coverageAreas.length ? coverageAreas : ['ALL'],
      headName: headName || '',
      contactEmail: contactEmail || '',
      contactPhone: contactPhone || '',
      slaHours: Number(slaHours) || 48,
      priorityBoost: Number(priorityBoost) || 0,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });

    res.status(201).json({ message: 'Department created successfully.', department });
  } catch (error) {
    next(error);
  }
};

export const updateDepartment = async (req, res, next) => {
  try {
    const department = await Department.findById(req.params.id);
    if (!department) {
      return res.status(404).json({ message: 'Department not found.' });
    }

    const fields = [
      'name',
      'code',
      'description',
      'categories',
      'handledIssues',
      'coverageAreas',
      'headName',
      'contactEmail',
      'contactPhone',
      'slaHours',
      'priorityBoost',
      'isActive',
    ];

    for (const field of fields) {
      if (req.body[field] !== undefined) {
        department[field] = req.body[field];
      }
    }

    await department.save();
    res.json({ message: 'Department updated successfully.', department });
  } catch (error) {
    next(error);
  }
};

export const deleteDepartment = async (req, res, next) => {
  try {
    const department = await Department.findById(req.params.id);
    if (!department) {
      return res.status(404).json({ message: 'Department not found.' });
    }

    const openComplaints = await Complaint.countDocuments({
      departmentId: department._id,
      status: { $in: OPEN_COMPLAINT_STATUSES },
    });

    if (openComplaints > 0) {
      department.isActive = false;
      await department.save();
      return res.json({
        message: 'Department has active complaints, so it was marked inactive instead of deleted.',
        department,
      });
    }

    await department.deleteOne();
    res.json({ message: 'Department removed successfully.' });
  } catch (error) {
    next(error);
  }
};
