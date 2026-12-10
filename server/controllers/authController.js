import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Staff from '../models/Staff.js';
import { env } from '../config/env.js';

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });

const sanitizeUser = (userDoc, staffProfile = null) => ({
  _id: userDoc._id,
  name: userDoc.name,
  email: userDoc.email,
  role: userDoc.role,
  phone: userDoc.phone || '',
  address: userDoc.address || '',
  ward: userDoc.ward || '',
  departmentId: userDoc.departmentId || null,
  avatar: userDoc.avatar || '',
  isActive: userDoc.isActive,
  createdAt: userDoc.createdAt,
  staffProfile,
});

export const register = async (req, res, next) => {
  try {
    const { name, email, password, phone, address, ward } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const existing = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const passwordHash = await User.hashPassword(password);
    const user = await User.create({
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      passwordHash,
      role: 'citizen', // Self-registration is strictly citizen
      phone: phone ? String(phone).trim() : '',
      address: address ? String(address).trim() : '',
      ward: ward ? String(ward).trim() : '',
      lastLoginAt: new Date(),
    });

    const token = signToken(user);
    res.status(201).json({
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() })
      .select('+passwordHash')
      .populate('departmentId', 'name code categories handledIssues slaHours headName');

    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'This account has been deactivated. Contact municipal admin.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    user.lastLoginAt = new Date();
    await user.save();

    let staffProfile = null;
    if (user.role === 'staff') {
      staffProfile = await Staff.findOne({ userId: user._id }).lean();
    }

    const token = signToken(user);
    res.json({
      token,
      user: sanitizeUser(user, staffProfile),
    });
  } catch (error) {
    next(error);
  }
};

export const adminLogin = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Admin email and password are required.' });
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() })
      .select('+passwordHash')
      .populate('departmentId', 'name code categories handledIssues slaHours headName');

    if (!user) {
      return res.status(401).json({ message: 'Invalid administrator credentials.' });
    }

    if (user.role === 'staff') {
      return res.status(403).json({
        message: 'Department accounts must sign in through the Department Portal (/department/login).',
      });
    }

    if (user.role !== 'admin') {
      return res.status(403).json({
        message: 'Access denied. Citizens are not permitted to access the Admin Portal.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'This administrator account is deactivated.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid administrator credentials.' });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(user);
    res.json({
      token,
      user: sanitizeUser(user, null),
    });
  } catch (error) {
    next(error);
  }
};

export const departmentLogin = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Department email and password are required.' });
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() })
      .select('+passwordHash')
      .populate('departmentId', 'name code categories handledIssues slaHours headName isActive');

    if (!user) {
      return res.status(401).json({ message: 'Invalid department credentials.' });
    }

    if (user.role !== 'staff' || !user.departmentId) {
      return res.status(403).json({
        message: 'Access denied. Only authorized municipal department accounts can sign in here.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        message: 'This department account has been deactivated by Municipal Admin.',
      });
    }

    if (user.departmentId.isActive === false) {
      return res.status(403).json({
        message: 'Your assigned municipal department is currently inactive.',
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid department credentials.' });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const staffProfile = await Staff.findOne({ userId: user._id }).lean();

    const token = signToken(user);
    res.json({
      token,
      user: sanitizeUser(user, staffProfile),
    });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res, next) => {
  try {
    let staffProfile = null;
    if (req.user.role === 'staff') {
      staffProfile = await Staff.findOne({ userId: req.user._id }).lean();
    }
    res.json({ user: sanitizeUser(req.user, staffProfile) });
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const { name, phone, address, ward } = req.body;
    const user = await User.findById(req.user._id).populate(
      'departmentId',
      'name code categories handledIssues slaHours headName'
    );
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    if (name !== undefined && String(name).trim().length >= 2) {
      user.name = String(name).trim();
    }
    if (phone !== undefined) user.phone = String(phone).trim();
    if (address !== undefined) user.address = String(address).trim();
    if (ward !== undefined) user.ward = String(ward).trim();

    await user.save();

    let staffProfile = null;
    if (user.role === 'staff') {
      staffProfile = await Staff.findOne({ userId: user._id }).lean();
    }

    res.json({
      message: 'Profile updated successfully.',
      user: sanitizeUser(user, staffProfile),
    });
  } catch (error) {
    next(error);
  }
};

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current password and new password are required.' });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters.' });
    }

    const user = await User.findById(req.user._id).select('+passwordHash');
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect.' });
    }

    user.passwordHash = await User.hashPassword(newPassword);
    await user.save();

    res.json({ message: 'Password updated successfully.' });
  } catch (error) {
    next(error);
  }
};
