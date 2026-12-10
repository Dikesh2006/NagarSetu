import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { emitToUser, emitToAdmins, emitToDepartment } from './socketService.js';

export const createNotification = async ({
  recipientId,
  complaintId = null,
  complaintCode = '',
  type,
  title,
  message,
  metadata = {},
}) => {
  if (!recipientId) return null;

  const notification = await Notification.create({
    recipientId,
    complaintId,
    complaintCode,
    type,
    title,
    message,
    metadata,
  });

  emitToUser(recipientId, 'notification:new', notification);
  return notification;
};

export const notifyAdmins = async ({
  complaintId = null,
  complaintCode = '',
  type,
  title,
  message,
  metadata = {},
}) => {
  const admins = await User.find({ role: 'admin', isActive: true }).select('_id').lean();
  if (!admins.length) return [];

  const docs = await Notification.insertMany(
    admins.map((admin) => ({
      recipientId: admin._id,
      complaintId,
      complaintCode,
      type,
      title,
      message,
      metadata,
    }))
  );

  emitToAdmins('notification:new', docs[0]);
  return docs;
};

export const notifyDepartmentStaff = async ({
  departmentId,
  complaintId = null,
  complaintCode = '',
  type,
  title,
  message,
  metadata = {},
}) => {
  if (!departmentId) return [];
  const staffUsers = await User.find({
    role: 'staff',
    departmentId,
    isActive: true,
  })
    .select('_id')
    .lean();

  if (!staffUsers.length) return [];

  const docs = await Notification.insertMany(
    staffUsers.map((staff) => ({
      recipientId: staff._id,
      complaintId,
      complaintCode,
      type,
      title,
      message,
      metadata,
    }))
  );

  emitToDepartment(departmentId, 'notification:new', docs[0]);
  return docs;
};
