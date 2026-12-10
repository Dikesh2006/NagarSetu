import express from 'express';
import { getCitizens, toggleUserStatus } from '../controllers/userController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/citizens', getCitizens);
router.patch('/:id/toggle-status', toggleUserStatus);

export default router;
