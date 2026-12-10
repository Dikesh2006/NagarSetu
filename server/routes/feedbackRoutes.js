import express from 'express';
import { submitFeedback, getFeedbackByComplaint } from '../controllers/feedbackController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/', protect, submitFeedback);
router.get('/:complaintId', getFeedbackByComplaint);

export default router;
