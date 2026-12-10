import express from 'express';
import {
  previewCategorySuggestion,
  previewDuplicateCheck,
  verifyPhotoPreview,
  getAiVerificationQueue,
  reviewAiVerification,
  createComplaint,
  getComplaints,
  getMyComplaints,
  getDepartmentDashboard,
  getMapComplaints,
  getComplaintById,
  assignDepartment,
  departmentAction,
  updateComplaintAdmin,
  deleteComplaint,
} from '../controllers/complaintController.js';
import { protect, optionalAuth, authorize } from '../middleware/authMiddleware.js';
import { upload } from '../config/upload.js';

const router = express.Router();

router.post('/suggest-category', previewCategorySuggestion);
router.post('/check-duplicates', protect, previewDuplicateCheck);
router.post('/verify-photo', protect, upload.single('image'), verifyPhotoPreview);

router.get('/ai-verification', protect, authorize('admin', 'staff'), getAiVerificationQueue);
router.patch('/:id/ai-review', protect, authorize('admin'), reviewAiVerification);

router.get('/department-dashboard', protect, authorize('staff'), getDepartmentDashboard);
router.patch('/:id/assign-department', protect, authorize('admin'), assignDepartment);
router.patch(
  '/:id/department-action',
  protect,
  authorize('staff'),
  upload.fields([{ name: 'resolutionImages', maxCount: 4 }]),
  departmentAction
);

router.get('/map', optionalAuth, getMapComplaints);
router.get('/my', protect, getMyComplaints);

router
  .route('/')
  .get(optionalAuth, getComplaints)
  .post(
    protect,
    upload.fields([
      { name: 'images', maxCount: 5 },
      { name: 'voiceNote', maxCount: 1 },
    ]),
    createComplaint
  );

router
  .route('/:id')
  .get(optionalAuth, getComplaintById)
  .patch(
    protect,
    authorize('admin', 'staff'),
    upload.fields([{ name: 'resolutionImages', maxCount: 4 }]),
    updateComplaintAdmin
  )
  .delete(protect, authorize('admin'), deleteComplaint);

export default router;
