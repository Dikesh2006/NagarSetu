import express from 'express';
import {
  getStaff,
  createStaff,
  updateStaff,
  deleteStaff,
} from '../controllers/staffController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect, authorize('admin', 'staff'));

router.route('/').get(getStaff).post(authorize('admin'), createStaff);

router
  .route('/:id')
  .put(authorize('admin'), updateStaff)
  .delete(authorize('admin'), deleteStaff);

export default router;
