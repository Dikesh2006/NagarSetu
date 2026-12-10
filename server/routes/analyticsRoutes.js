import express from 'express';
import {
  getPublicStats,
  getAdminAnalytics,
  exportComplaintsCSV,
  getSettings,
  updateSettings,
} from '../controllers/analyticsController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/public', getPublicStats);
router.get('/admin', protect, authorize('admin', 'staff'), getAdminAnalytics);
router.get('/export', protect, authorize('admin', 'staff'), exportComplaintsCSV);
router.get('/settings', protect, authorize('admin'), getSettings);
router.put('/settings', protect, authorize('admin'), updateSettings);

export default router;
