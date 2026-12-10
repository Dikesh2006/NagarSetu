import mongoose from 'mongoose';

export const COMPLAINT_CATEGORIES = [
  'Roads & Potholes',
  'Streetlights',
  'Garbage & Sanitation',
  'Water Leakage',
  'Drainage',
  'Public Infrastructure',
];

export const OPEN_COMPLAINT_STATUSES = [
  'submitted',
  'under_verification',
  'approved',
  'assigned',
  'in_progress',
  'work_completed',
  'pending',
  'acknowledged',
];

export const COMPLAINT_STATUSES = [
  'submitted',
  'under_verification',
  'approved',
  'assigned',
  'in_progress',
  'work_completed',
  'resolved',
  'rejected',
  'pending',
  'acknowledged',
];

export const COMPLAINT_PRIORITIES = ['low', 'medium', 'high', 'critical'];

const mediaSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
    storage: { type: String, enum: ['local', 'cloudinary'], default: 'local' },
    mimeType: { type: String, default: '' },
    originalName: { type: String, default: '' },
    capturedAt: { type: Date, default: null },
    gps: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
      accuracy: { type: Number, default: null },
    },
    captureSource: {
      type: String,
      enum: ['camera', 'upload', 'resolution'],
      default: 'camera',
    },
    imageHash: { type: String, default: '' },
  },
  { _id: false }
);

const complaintSchema = new mongoose.Schema(
  {
    complaintId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    citizenId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Issue title is required'],
      trim: true,
      minlength: [5, 'Title must be at least 5 characters'],
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      required: [true, 'Issue description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [3000, 'Description cannot exceed 3000 characters'],
    },
    category: {
      type: String,
      enum: COMPLAINT_CATEGORIES,
      required: [true, 'Category is required'],
      index: true,
    },
    subcategory: {
      type: String,
      trim: true,
      default: 'General',
    },
    urgency: {
      type: String,
      enum: COMPLAINT_PRIORITIES,
      default: 'medium',
    },
    priority: {
      type: String,
      enum: COMPLAINT_PRIORITIES,
      default: 'medium',
      index: true,
    },
    priorityScore: {
      type: Number,
      default: 40,
      min: 0,
      max: 100,
    },
    priorityBreakdown: {
      urgencyPoints: { type: Number, default: 0 },
      nearbyReportsPoints: { type: Number, default: 0 },
      categoryWeightPoints: { type: Number, default: 0 },
      agePoints: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },
    status: {
      type: String,
      enum: COMPLAINT_STATUSES,
      default: 'submitted',
      index: true,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: [true, 'Coordinates [longitude, latitude] are required'],
        validate: {
          validator: (coords) =>
            Array.isArray(coords) &&
            coords.length === 2 &&
            coords[0] >= -180 &&
            coords[0] <= 180 &&
            coords[1] >= -90 &&
            coords[1] <= 90,
          message: 'Invalid geographic coordinates',
        },
      },
      address: { type: String, trim: true, default: '' },
      area: { type: String, trim: true, default: 'Bhopal' },
      ward: { type: String, trim: true, default: '' },
      accuracy: { type: Number, default: null },
    },
    submittedAt: { type: Date, default: Date.now },
    images: {
      type: [mediaSchema],
      default: [],
    },
    voiceNote: {
      type: mediaSchema,
      default: null,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
      index: true,
    },
    assignedDepartmentName: {
      type: String,
      trim: true,
      default: '',
    },
    assignedByAdminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    assignmentInstructions: {
      type: String,
      trim: true,
      default: '',
    },
    departmentAcceptance: {
      status: {
        type: String,
        enum: ['pending_acceptance', 'accepted', 'returned'],
        default: 'pending_acceptance',
        index: true,
      },
      respondedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      respondedAt: { type: Date, default: null },
      note: { type: String, trim: true, default: '' },
    },
    workProgress: {
      stage: {
        type: String,
        enum: [
          'not_started',
          'accepted',
          'in_progress',
          'work_completed',
          'verified_closed',
          'returned',
        ],
        default: 'not_started',
      },
      completionNotes: { type: String, trim: true, default: '' },
      completedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      completedAt: { type: Date, default: null },
      history: {
        type: [
          {
            stage: { type: String, required: true },
            note: { type: String, default: '' },
            updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
            updatedByName: { type: String, default: '' },
            updatedAt: { type: Date, default: Date.now },
          },
        ],
        default: [],
      },
    },
    assignedStaffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
      default: null,
      index: true,
    },
    routingStatus: {
      type: String,
      enum: ['auto_assigned', 'manual_assigned', 'unassigned_queue'],
      default: 'unassigned_queue',
    },
    routingNotes: {
      type: String,
      default: '',
    },
    isPotentialDuplicate: {
      type: Boolean,
      default: false,
    },
    potentialDuplicates: {
      type: [
        {
          complaintRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Complaint' },
          complaintId: String,
          title: String,
          category: String,
          distanceMeters: Number,
          textSimilarityPct: { type: Number, default: 0 },
          imageMatch: { type: Boolean, default: false },
          matchReason: { type: String, default: '' },
          status: String,
        },
      ],
      default: [],
    },
    aiVerification: {
      status: {
        type: String,
        enum: ['ai_verified', 'needs_manual_review', 'rejected', 'pending'],
        default: 'pending',
        index: true,
      },
      confidenceScore: { type: Number, default: 0, min: 0, max: 100 },
      reason: { type: String, default: '' },
      detectedCategory: { type: String, default: '' },
      categoryMatch: { type: Boolean, default: true },
      qualityFlags: { type: [String], default: [] },
      mode: {
        type: String,
        enum: ['live_ai', 'demo_mock', 'unavailable'],
        default: 'demo_mock',
      },
      provider: { type: String, default: 'demo-mock-verifier' },
      analyzedAt: { type: Date, default: null },
      adminReview: {
        decision: {
          type: String,
          enum: ['pending', 'approved', 'rejected', 'info_requested'],
          default: 'pending',
          index: true,
        },
        reviewedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          default: null,
        },
        reviewedAt: { type: Date, default: null },
        note: { type: String, default: '' },
      },
    },
    locationVerification: {
      status: {
        type: String,
        enum: ['consistent', 'low_accuracy', 'missing_or_out_of_area'],
        default: 'consistent',
      },
      accuracyMeters: { type: Number, default: null },
      message: { type: String, default: '' },
    },
    duplicateOf: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Complaint',
      default: null,
    },
    adminRemarks: {
      type: String,
      trim: true,
      default: '',
    },
    resolutionNotes: {
      type: String,
      trim: true,
      default: '',
    },
    resolutionEvidence: {
      type: [mediaSchema],
      default: [],
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: '',
    },
    approvedAt: { type: Date, default: null },
    assignedAt: { type: Date, default: null },
    acknowledgedAt: { type: Date, default: null },
    inProgressAt: { type: Date, default: null },
    resolvedAt: { type: Date, default: null },
    rejectedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

complaintSchema.index({ location: '2dsphere' });
complaintSchema.index({ status: 1, priority: 1, createdAt: -1 });
complaintSchema.index({ departmentId: 1, status: 1 });
complaintSchema.index({ citizenId: 1, createdAt: -1 });
complaintSchema.index({ 'location.area': 1, category: 1 });

const Complaint = mongoose.model('Complaint', complaintSchema);
export default Complaint;
