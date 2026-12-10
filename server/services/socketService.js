import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { env } from '../config/env.js';

let ioInstance = null;

export const initSocket = (io) => {
  ioInstance = io;

  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');
      if (!token) {
        return next(new Error('Authentication required for real-time updates.'));
      }
      const decoded = jwt.verify(token, env.jwtSecret);
      const user = await User.findById(decoded.id).select('_id role departmentId isActive').lean();
      if (!user || !user.isActive) {
        return next(new Error('Invalid or inactive session.'));
      }
      socket.user = user;
      return next();
    } catch {
      return next(new Error('Invalid or expired socket session.'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.user;
    if (!user) return;

    socket.join(`user:${String(user._id)}`);
    if (user.role === 'admin') {
      socket.join('role:admin');
    }
    if (user.role === 'staff' && user.departmentId) {
      socket.join(`dept:${String(user.departmentId)}`);
    }
  });

  return ioInstance;
};

export const getIO = () => ioInstance;

export const emitToUser = (userId, event, payload) => {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${String(userId)}`).emit(event, payload);
};

export const emitToAdmins = (event, payload) => {
  if (!ioInstance) return;
  ioInstance.to('role:admin').emit(event, payload);
};

export const emitToDepartment = (departmentId, event, payload) => {
  if (!ioInstance || !departmentId) return;
  ioInstance.to(`dept:${String(departmentId)}`).emit(event, payload);
};

export const emitGlobal = (event, payload) => {
  if (!ioInstance) return;
  ioInstance.emit(event, payload);
};
