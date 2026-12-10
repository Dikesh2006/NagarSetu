import User from '../models/User.js';
import Complaint, { OPEN_COMPLAINT_STATUSES } from '../models/Complaint.js';

const escapeRegex = (val) => String(val || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const getCitizens = async (req, res, next) => {
  try {
    const { search = '', status = 'all' } = req.query;
    const query = { role: 'citizen' };

    if (status === 'active') query.isActive = true;
    if (status === 'inactive') query.isActive = false;

    if (search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      query.$or = [{ name: regex }, { email: regex }, { phone: regex }, { ward: regex }, { address: regex }];
    }

    const citizens = await User.find(query)
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .lean();

    const complaintStats = await Complaint.aggregate([
      { $match: { citizenId: { $in: citizens.map((c) => c._id) } } },
      {
        $group: {
          _id: '$citizenId',
          total: { $sum: 1 },
          resolved: { $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] } },
          pending: {
            $sum: {
              $cond: [{ $in: ['$status', OPEN_COMPLAINT_STATUSES] }, 1, 0],
            },
          },
        },
      },
    ]);

    const statMap = new Map(complaintStats.map((s) => [String(s._id), s]));

    const enriched = citizens.map((c) => ({
      ...c,
      stats: statMap.get(String(c._id)) || { total: 0, resolved: 0, pending: 0 },
    }));

    res.json({ citizens: enriched });
  } catch (error) {
    next(error);
  }
};

export const toggleUserStatus = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    if (String(user._id) === String(req.user._id)) {
      return res.status(400).json({ message: 'You cannot deactivate your own account.' });
    }

    user.isActive = !user.isActive;
    await user.save();

    res.json({
      message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully.`,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    next(error);
  }
};
