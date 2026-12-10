import mongoose from 'mongoose';

const complaintActivitySchema = new mongoose.Schema(
  {
    complaintId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Complaint',
      required: true,
      index: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    actorName: {
      type: String,
      default: 'NagarSetu System',
    },
    actorRole: {
      type: String,
      enum: ['citizen', 'admin', 'staff', 'system'],
      default: 'system',
    },
    action: {
      type: String,
      required: true,
      trim: true,
    },
    previousStatus: {
      type: String,
      default: '',
    },
    newStatus: {
      type: String,
      default: '',
    },
    note: {
      type: String,
      trim: true,
      default: '',
    },
    isInternal: {
      type: Boolean,
      default: false,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

complaintActivitySchema.index({ complaintId: 1, createdAt: 1 });

const ComplaintActivity = mongoose.model('ComplaintActivity', complaintActivitySchema);
export default ComplaintActivity;
