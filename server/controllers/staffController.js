import Staff from '../models/Staff.js';
import User from '../models/User.js';
import Department from '../models/Department.js';
import Complaint, { OPEN_COMPLAINT_STATUSES } from '../models/Complaint.js';

export const getStaff = async (req, res, next) => {
  try {
    const query = {};
    if (req.user.role === 'staff') {
      if (!req.user.departmentId) {
        return res.json({ staff: [] });
      }
      query.departmentId = req.user.departmentId._id || req.user.departmentId;
    } else if (req.query.departmentId) {
      query.departmentId = req.query.departmentId;
    }

    const staffList = await Staff.find(query)
      .populate('userId', 'name email phone isActive lastLoginAt')
      .populate('departmentId', 'name code')
      .sort({ createdAt: -1 })
      .lean();

    const workloadAgg = await Complaint.aggregate([
      { $match: { assignedStaffId: { $in: staffList.map((s) => s._id) } } },
      {
        $group: {
          _id: '$assignedStaffId',
          activeCount: {
            $sum: {
              $cond: [{ $in: ['$status', OPEN_COMPLAINT_STATUSES] }, 1, 0],
            },
          },
          resolvedCount: {
            $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] },
          },
          totalCount: { $sum: 1 },
        },
      },
    ]);

    const workloadMap = new Map(workloadAgg.map((w) => [String(w._id), w]));

    const enriched = staffList.map((s) => ({
      ...s,
      workload: workloadMap.get(String(s._id)) || {
        activeCount: 0,
        resolvedCount: 0,
        totalCount: 0,
      },
    }));

    res.json({ staff: enriched });
  } catch (error) {
    next(error);
  }
};

export const createStaff = async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      phone,
      departmentId,
      employeeId,
      designation,
      assignedZones,
      maxCapacity,
    } = req.body;

    if (!name || !email || !password || !departmentId || !employeeId) {
      return res.status(400).json({
        message: 'Name, email, password, department, and employee ID are required.',
      });
    }

    const dept = await Department.findById(departmentId);
    if (!dept) {
      return res.status(404).json({ message: 'Selected department does not exist.' });
    }

    const existingUser = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (existingUser) {
      return res.status(409).json({ message: 'A user with this email already exists.' });
    }

    const passwordHash = await User.hashPassword(password);
    const user = await User.create({
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      passwordHash,
      role: 'staff',
      phone: phone || '',
      departmentId: dept._id,
    });

    try {
      const staff = await Staff.create({
        userId: user._id,
        departmentId: dept._id,
        employeeId: String(employeeId).trim().toUpperCase(),
        designation: designation || 'Field Officer',
        assignedZones: Array.isArray(assignedZones) ? assignedZones : ['ALL'],
        maxCapacity: Number(maxCapacity) || 15,
      });

      const populated = await Staff.findById(staff._id)
        .populate('userId', 'name email phone isActive')
        .populate('departmentId', 'name code');

      res.status(201).json({ message: 'Staff member created successfully.', staff: populated });
    } catch (staffErr) {
      await user.deleteOne();
      throw staffErr;
    }
  } catch (error) {
    next(error);
  }
};

export const updateStaff = async (req, res, next) => {
  try {
    const staff = await Staff.findById(req.params.id);
    if (!staff) {
      return res.status(404).json({ message: 'Staff member not found.' });
    }

    const { name, phone, departmentId, designation, assignedZones, maxCapacity, isAvailable, isActive } =
      req.body;

    if (departmentId !== undefined) {
      staff.departmentId = departmentId;
      await User.findByIdAndUpdate(staff.userId, { departmentId });
    }
    if (designation !== undefined) staff.designation = designation;
    if (assignedZones !== undefined) staff.assignedZones = assignedZones;
    if (maxCapacity !== undefined) staff.maxCapacity = Number(maxCapacity) || 15;
    if (isAvailable !== undefined) staff.isAvailable = Boolean(isAvailable);

    await staff.save();

    if (name !== undefined || phone !== undefined || isActive !== undefined) {
      const userUpdates = {};
      if (name !== undefined) userUpdates.name = name;
      if (phone !== undefined) userUpdates.phone = phone;
      if (isActive !== undefined) userUpdates.isActive = Boolean(isActive);
      await User.findByIdAndUpdate(staff.userId, userUpdates);
    }

    const populated = await Staff.findById(staff._id)
      .populate('userId', 'name email phone isActive')
      .populate('departmentId', 'name code');

    res.json({ message: 'Staff member updated successfully.', staff: populated });
  } catch (error) {
    next(error);
  }
};

export const deleteStaff = async (req, res, next) => {
  try {
    const staff = await Staff.findById(req.params.id);
    if (!staff) {
      return res.status(404).json({ message: 'Staff member not found.' });
    }

    await User.findByIdAndUpdate(staff.userId, { isActive: false });
    staff.isAvailable = false;
    await staff.save();

    res.json({ message: 'Staff member deactivated successfully.' });
  } catch (error) {
    next(error);
  }
};
