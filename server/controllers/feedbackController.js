import mongoose from 'mongoose';
import Feedback from '../models/Feedback.js';
import Complaint from '../models/Complaint.js';
import ComplaintActivity from '../models/ComplaintActivity.js';

export const submitFeedback = async (req, res, next) => {
  try {
    const { complaintId, rating, comment = '', resolvedSatisfactorily = true } = req.body;

    if (!complaintId || !rating) {
      return res.status(400).json({ message: 'Complaint ID and rating are required.' });
    }

    const isObjectId = mongoose.Types.ObjectId.isValid(complaintId);
    const complaint = await Complaint.findOne(
      isObjectId ? { _id: complaintId } : { complaintId: String(complaintId).toUpperCase() }
    );

    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found.' });
    }

    if (String(complaint.citizenId) !== String(req.user._id)) {
      return res.status(403).json({ message: 'You can only submit feedback for your own complaints.' });
    }

    if (complaint.status !== 'resolved') {
      return res.status(400).json({
        message: 'Feedback can only be submitted after the complaint is resolved.',
      });
    }

    const existing = await Feedback.findOne({
      complaintId: complaint._id,
      citizenId: req.user._id,
    });
    if (existing) {
      return res.status(409).json({ message: 'You have already submitted feedback for this complaint.' });
    }

    const feedback = await Feedback.create({
      complaintId: complaint._id,
      citizenId: req.user._id,
      rating: Number(rating),
      comment: String(comment).trim(),
      resolvedSatisfactorily: Boolean(resolvedSatisfactorily),
    });

    await ComplaintActivity.create({
      complaintId: complaint._id,
      actorId: req.user._id,
      actorName: req.user.name,
      actorRole: 'citizen',
      action: 'Citizen Feedback Submitted',
      note: `Rated ${rating}/5 stars${comment ? `: "${String(comment).trim()}"` : '.'}`,
    });

    res.status(201).json({ message: 'Thank you for your feedback!', feedback });
  } catch (error) {
    next(error);
  }
};

export const getFeedbackByComplaint = async (req, res, next) => {
  try {
    const param = req.params.complaintId;
    const isObjectId = mongoose.Types.ObjectId.isValid(param);
    const complaint = await Complaint.findOne(
      isObjectId ? { _id: param } : { complaintId: param.toUpperCase() }
    ).select('_id');

    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found.' });
    }

    const feedback = await Feedback.findOne({ complaintId: complaint._id })
      .populate('citizenId', 'name')
      .lean();

    res.json({ feedback });
  } catch (error) {
    next(error);
  }
};
