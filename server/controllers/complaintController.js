import fs from 'fs';
import mongoose from 'mongoose';
import Complaint from '../models/Complaint.js';
import ComplaintActivity from '../models/ComplaintActivity.js';
import Department from '../models/Department.js';
import Staff from '../models/Staff.js';
import User from '../models/User.js';
import Feedback from '../models/Feedback.js';
import { persistUploadedFile } from '../config/upload.js';
import {
  suggestCategory,
  calculatePriorityScore,
  detectHotspots,
  getOrCreateSettings,
} from '../services/smartEngine.js';

const escapeRegex = (val) => String(val || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
import {
  verifyComplaintPhoto,
  analyzeDuplicateComplaints,
  verifyLocationConsistency,
  computeFileSha256,
} from '../services/aiVerificationService.js';
import { routeComplaintAutomatically } from '../services/routingEngine.js';
import {
  createNotification,
  notifyAdmins,
  notifyDepartmentStaff,
} from '../services/notificationService.js';
import { emitToAdmins, emitToDepartment, emitToUser } from '../services/socketService.js';

const generateComplaintId = async () => {
  const year = new Date().getFullYear();
  const prefix = `NS-${year}-`;
  const existing = await Complaint.find({ complaintId: { $regex: `^${prefix}` } })
    .select('complaintId')
    .lean();

  let maxSeq = 0;
  for (const item of existing) {
    const parts = item.complaintId.split('-');
    const num = parseInt(parts[2], 10);
    if (!Number.isNaN(num) && num > maxSeq) {
      maxSeq = num;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
};

export const previewCategorySuggestion = async (req, res) => {
  const { title = '', description = '' } = req.body;
  const suggestion = suggestCategory(`${title} ${description}`);
  res.json(suggestion);
};

export const previewDuplicateCheck = async (req, res, next) => {
  try {
    const { category, lat, lng, title = '', description = '' } = req.body;
    if (!category || lat === undefined || lng === undefined) {
      return res.status(400).json({ message: 'Category, lat, and lng are required.' });
    }
    const result = await analyzeDuplicateComplaints({
      category,
      title,
      description,
      lat: Number(lat),
      lng: Number(lng),
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
};

export const verifyPhotoPreview = async (req, res, next) => {
  try {
    const file = req.file;
    if (!file) {
      return res.status(400).json({ message: 'Live camera image is required for verification.' });
    }

    const {
      category = 'Public Infrastructure',
      title = '',
      description = '',
      lat = null,
      lng = null,
      accuracy = null,
      area = '',
      address = '',
    } = req.body;

    const imageHash = computeFileSha256(file.path);
    const buffer = fs.existsSync(file.path) ? fs.readFileSync(file.path) : null;

    // Delete temporary preview file immediately so storage stays clean
    fs.unlink(file.path, () => {});

    const parsedLat = lat !== null && lat !== '' && !Number.isNaN(Number(lat)) ? Number(lat) : null;
    const parsedLng = lng !== null && lng !== '' && !Number.isNaN(Number(lng)) ? Number(lng) : null;

    const [aiVerification, duplicates] = await Promise.all([
      verifyComplaintPhoto({
        buffer,
        mimeType: file.mimetype,
        category,
        title,
        description,
      }),
      parsedLat !== null && parsedLng !== null
        ? analyzeDuplicateComplaints({
            category,
            title,
            description,
            lat: parsedLat,
            lng: parsedLng,
            imageHash,
          })
        : Promise.resolve({ hasPotentialDuplicates: false, matches: [] }),
    ]);

    const locationVerification = verifyLocationConsistency({
      lat: parsedLat,
      lng: parsedLng,
      accuracy,
      area,
      address,
    });

    res.json({
      aiVerification,
      duplicates,
      locationVerification,
      imageHash,
    });
  } catch (error) {
    next(error);
  }
};

export const getAiVerificationQueue = async (req, res, next) => {
  try {
    const { aiStatus = 'all', decision = 'all' } = req.query;

    const baseFilter = {};
    if (req.user.role === 'staff') {
      const deptId = req.user.departmentId?._id || req.user.departmentId;
      if (deptId) baseFilter.departmentId = deptId;
    }

    const [
      totalAiVerified,
      pendingManualReview,
      rejectedByAi,
      potentialDuplicates,
      pendingAdminDecision,
    ] = await Promise.all([
      Complaint.countDocuments({ ...baseFilter, 'aiVerification.status': 'ai_verified' }),
      Complaint.countDocuments({ ...baseFilter, 'aiVerification.status': 'needs_manual_review' }),
      Complaint.countDocuments({
        ...baseFilter,
        $or: [
          { 'aiVerification.status': 'rejected' },
          { 'aiVerification.adminReview.decision': 'rejected' },
        ],
      }),
      Complaint.countDocuments({ ...baseFilter, isPotentialDuplicate: true }),
      Complaint.countDocuments({
        ...baseFilter,
        'aiVerification.adminReview.decision': { $in: ['pending', 'info_requested'] },
      }),
    ]);

    const listQuery = { ...baseFilter };
    if (aiStatus === 'duplicates') {
      listQuery.isPotentialDuplicate = true;
    } else if (aiStatus !== 'all') {
      listQuery['aiVerification.status'] = aiStatus;
    }

    if (decision !== 'all') {
      listQuery['aiVerification.adminReview.decision'] = decision;
    }

    const complaints = await Complaint.find(listQuery)
      .populate('citizenId', 'name email phone ward')
      .populate('departmentId', 'name code')
      .populate('aiVerification.adminReview.reviewedBy', 'name role')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json({
      summary: {
        totalAiVerified,
        pendingManualReview,
        rejectedByAi,
        potentialDuplicates,
        pendingAdminDecision,
      },
      complaints,
    });
  } catch (error) {
    next(error);
  }
};

export const reviewAiVerification = async (req, res, next) => {
  try {
    const param = req.params.id;
    const isObjectId = mongoose.Types.ObjectId.isValid(param);
    const filter = isObjectId ? { _id: param } : { complaintId: param.toUpperCase() };

    const complaint = await Complaint.findOne(filter);
    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found.' });
    }

    const { decision, note = '', departmentId = '' } = req.body;
    if (!['approved', 'rejected', 'info_requested'].includes(decision)) {
      return res.status(400).json({
        message: 'Decision must be approved, rejected, or info_requested.',
      });
    }

    if (!complaint.aiVerification) {
      complaint.aiVerification = {};
    }
    complaint.aiVerification.adminReview = {
      decision,
      reviewedBy: req.user._id,
      reviewedAt: new Date(),
      note: String(note).trim(),
    };

    const trimmedNote = String(note).trim();

    if (decision === 'approved') {
      const hasDeptBefore = Boolean(complaint.departmentId);

      // Assign manually selected department or trigger automated routing now that Admin approved
      if (departmentId) {
        const dept = await Department.findById(departmentId);
        if (dept) {
          complaint.departmentId = dept._id;
          complaint.assignedDepartmentName = dept.name;
          complaint.assignedByAdminId = req.user._id;
          complaint.departmentAcceptance = {
            status: 'pending_acceptance',
            respondedBy: null,
            respondedAt: null,
            note: '',
          };
          complaint.routingStatus = 'manual_assigned';
          complaint.routingNotes = `Approved during AI Verification review and assigned to ${dept.name}.`;
        }
      } else if (!complaint.departmentId) {
        const routingResult = await routeComplaintAutomatically({
          category: complaint.category,
          area: complaint.location?.area,
          ward: complaint.location?.ward,
        });
        if (routingResult.routed) {
          complaint.departmentId = routingResult.department._id;
          complaint.assignedDepartmentName = routingResult.department.name;
          complaint.assignedByAdminId = req.user._id;
          complaint.departmentAcceptance = {
            status: 'pending_acceptance',
            respondedBy: null,
            respondedAt: null,
            note: '',
          };
          complaint.assignedStaffId = routingResult.staff?._id || null;
          complaint.routingStatus = 'auto_assigned';
          complaint.routingNotes = `Dispatched after Admin verification approval: ${routingResult.routingNotes}`;
        }
      }

      const now = new Date();
      if (!complaint.approvedAt) complaint.approvedAt = now;
      if (complaint.departmentId && !complaint.assignedAt) complaint.assignedAt = now;
      if (
        ['submitted', 'under_verification', 'pending', 'acknowledged', 'approved'].includes(
          complaint.status
        )
      ) {
        complaint.status = complaint.departmentId || hasDeptBefore ? 'assigned' : 'approved';
      }

      await ComplaintActivity.create({
        complaintId: complaint._id,
        actorId: req.user._id,
        actorName: req.user.name,
        actorRole: req.user.role,
        action: 'Verification Approved',
        newStatus: complaint.status,
        note:
          trimmedNote ||
          'Administrator approved complaint verification and dispatched to municipal department.',
      });

      await createNotification({
        recipientId: complaint.citizenId,
        complaintId: complaint._id,
        complaintCode: complaint.complaintId,
        type: 'verification_update',
        title: `${complaint.complaintId} Verified & Approved`,
        message:
          trimmedNote ||
          'Your complaint passed municipal verification and has been dispatched to the concerned department.',
      });

      if (complaint.departmentId) {
        await notifyDepartmentStaff({
          departmentId: complaint.departmentId,
          complaintId: complaint._id,
          complaintCode: complaint.complaintId,
          type: 'department_assigned',
          title: `Approved Complaint Assigned: ${complaint.complaintId}`,
          message: `${complaint.title} in ${complaint.location?.area || 'Bhopal'}.`,
        });
      }
    } else if (decision === 'rejected') {
      const prevStatus = complaint.status;
      complaint.status = 'rejected';
      complaint.rejectedAt = new Date();
      complaint.rejectionReason =
        trimmedNote ||
        complaint.aiVerification?.reason ||
        'Rejected during administrative verification review.';

      await ComplaintActivity.create({
        complaintId: complaint._id,
        actorId: req.user._id,
        actorName: req.user.name,
        actorRole: req.user.role,
        action: 'Rejected During Verification',
        previousStatus: prevStatus,
        newStatus: 'rejected',
        note: complaint.rejectionReason,
      });

      await createNotification({
        recipientId: complaint.citizenId,
        complaintId: complaint._id,
        complaintCode: complaint.complaintId,
        type: 'complaint_rejected',
        title: `${complaint.complaintId} Rejected`,
        message: complaint.rejectionReason,
      });
    } else if (decision === 'info_requested') {
      const requestMsg =
        trimmedNote ||
        'Municipal verification desk requested clearer evidence or additional location details.';
      complaint.adminRemarks = requestMsg;

      await ComplaintActivity.create({
        complaintId: complaint._id,
        actorId: req.user._id,
        actorName: req.user.name,
        actorRole: req.user.role,
        action: 'Additional Info Requested',
        note: requestMsg,
      });

      await createNotification({
        recipientId: complaint.citizenId,
        complaintId: complaint._id,
        complaintCode: complaint.complaintId,
        type: 'info_requested',
        title: `Action Needed on ${complaint.complaintId}`,
        message: requestMsg,
      });
    }

    await complaint.save();

    const updated = await Complaint.findById(complaint._id)
      .populate('citizenId', 'name email phone ward')
      .populate('departmentId', 'name code')
      .populate('aiVerification.adminReview.reviewedBy', 'name role');

    emitToUser(complaint.citizenId, 'complaint:updated', updated);
    emitToAdmins('complaint:updated', updated);
    if (updated.departmentId) {
      emitToDepartment(updated.departmentId._id, 'complaint:updated', updated);
    }

    res.json({
      message: `Verification decision (${decision}) recorded.`,
      complaint: updated,
    });
  } catch (error) {
    next(error);
  }
};

export const createComplaint = async (req, res, next) => {
  try {
    const {
      title,
      description,
      category,
      subcategory,
      urgency = 'medium',
      lat,
      lng,
      accuracy,
      address = '',
      area = 'Bhopal',
      ward = '',
      photoMetadata,
    } = req.body;

    if (!title || !description || !category || lat === undefined || lng === undefined || lat === '' || lng === '') {
      return res.status(400).json({
        message: 'Title, description, category, and valid GPS latitude/longitude are required.',
      });
    }

    const parsedLat = Number(lat);
    const parsedLng = Number(lng);
    const parsedAccuracy =
      accuracy !== undefined && accuracy !== '' && !Number.isNaN(Number(accuracy))
        ? Number(accuracy)
        : null;

    if (
      Number.isNaN(parsedLat) ||
      Number.isNaN(parsedLng) ||
      parsedLat < -90 ||
      parsedLat > 90 ||
      parsedLng < -180 ||
      parsedLng > 180
    ) {
      return res.status(400).json({ message: 'Invalid GPS latitude or longitude values.' });
    }

    // Handle live camera captured images & optional voice note
    const imageFiles = req.files?.images || [];
    const voiceFiles = req.files?.voiceNote || [];

    if (imageFiles.length === 0) {
      return res.status(400).json({
        message: 'At least one live camera photo is required to submit a complaint.',
      });
    }

    let parsedPhotoMeta = [];
    if (photoMetadata) {
      try {
        const raw = typeof photoMetadata === 'string' ? JSON.parse(photoMetadata) : photoMetadata;
        if (Array.isArray(raw)) parsedPhotoMeta = raw;
      } catch {
        parsedPhotoMeta = [];
      }
    }

    const submissionTimestamp = new Date();
    const uploadedImages = [];
    let primaryImageBuffer = null;
    let primaryMimeType = 'image/jpeg';
    let primaryImageHash = '';

    for (let i = 0; i < imageFiles.length; i++) {
      const file = imageFiles[i];
      const fileHash = computeFileSha256(file.path);
      if (i === 0) {
        primaryImageHash = fileHash;
        primaryMimeType = file.mimetype;
        if (fs.existsSync(file.path)) {
          primaryImageBuffer = fs.readFileSync(file.path);
        }
      }

      const saved = await persistUploadedFile(file, 'nagarsetu/complaints');
      if (saved) {
        const meta = parsedPhotoMeta[i] || {};
        const photoLat =
          meta.lat !== undefined && meta.lat !== null && !Number.isNaN(Number(meta.lat))
            ? Number(meta.lat)
            : parsedLat;
        const photoLng =
          meta.lng !== undefined && meta.lng !== null && !Number.isNaN(Number(meta.lng))
            ? Number(meta.lng)
            : parsedLng;
        const photoAcc =
          meta.accuracy !== undefined && meta.accuracy !== null && !Number.isNaN(Number(meta.accuracy))
            ? Number(meta.accuracy)
            : parsedAccuracy;

        uploadedImages.push({
          ...saved,
          capturedAt: meta.capturedAt ? new Date(meta.capturedAt) : submissionTimestamp,
          gps: {
            lat: photoLat,
            lng: photoLng,
            accuracy: photoAcc,
          },
          captureSource: 'camera',
          imageHash: fileHash,
        });
      }
    }

    let uploadedVoice = null;
    if (voiceFiles[0]) {
      uploadedVoice = await persistUploadedFile(voiceFiles[0], 'nagarsetu/voice');
    }

    const settings = await getOrCreateSettings();

    // 1. AI Photo Verification + Enhanced Duplicate Detection + Location Verification
    const [aiResult, dupResult] = await Promise.all([
      verifyComplaintPhoto({
        buffer: primaryImageBuffer,
        mimeType: primaryMimeType,
        category,
        title,
        description,
      }),
      analyzeDuplicateComplaints({
        category,
        title,
        description,
        lat: parsedLat,
        lng: parsedLng,
        imageHash: primaryImageHash,
      }),
    ]);

    const locationVerification = verifyLocationConsistency({
      lat: parsedLat,
      lng: parsedLng,
      accuracy: parsedAccuracy,
      area,
      address,
    });

    // 2. Smart Automated Routing Engine (hold uncertain/rejected reports for Admin Verification)
    let routingResult;
    if (aiResult.status === 'ai_verified') {
      routingResult = await routeComplaintAutomatically({
        category,
        area,
        ward,
      });
    } else {
      routingResult = {
        routed: false,
        department: null,
        staff: null,
        routingStatus: 'unassigned_queue',
        routingNotes: `Held in Admin AI Verification Queue (${aiResult.status.replace('_', ' ')}). Awaiting administrator approval before department dispatch.`,
      };
    }

    // 3. Dynamic Priority Calculation
    const priorityCalc = calculatePriorityScore({
      urgency,
      category,
      nearbyReportsCount: dupResult.matches.length,
      departmentPriorityBoost: routingResult.department?.priorityBoost || 0,
      weights: settings.priorityWeights,
    });

    const complaintId = await generateComplaintId();

    const initialStatus =
      aiResult.status !== 'ai_verified'
        ? 'under_verification'
        : routingResult.routed
        ? 'assigned'
        : 'submitted';

    const complaint = await Complaint.create({
      complaintId,
      citizenId: req.user._id,
      title: String(title).trim(),
      description: String(description).trim(),
      category,
      subcategory: subcategory || 'General',
      urgency,
      priority: priorityCalc.priority,
      priorityScore: priorityCalc.priorityScore,
      priorityBreakdown: priorityCalc.priorityBreakdown,
      status: initialStatus,
      assignedAt: routingResult.routed ? submissionTimestamp : null,
      location: {
        type: 'Point',
        coordinates: [parsedLng, parsedLat],
        address: String(address).trim(),
        area: String(area).trim() || 'Bhopal',
        ward: String(ward).trim(),
        accuracy: parsedAccuracy,
      },
      submittedAt: submissionTimestamp,
      images: uploadedImages,
      voiceNote: uploadedVoice,
      departmentId: routingResult.department?._id || null,
      assignedDepartmentName: routingResult.department?.name || '',
      assignedStaffId: routingResult.staff?._id || null,
      routingStatus: routingResult.routingStatus,
      routingNotes: routingResult.routingNotes,
      isPotentialDuplicate: dupResult.matches.length > 0,
      potentialDuplicates: dupResult.matches.slice(0, 5).map((m) => ({
        complaintRef: m.complaintRef,
        complaintId: m.complaintId,
        title: m.title,
        category: m.category,
        distanceMeters: m.distanceMeters,
        textSimilarityPct: m.textSimilarityPct || 0,
        imageMatch: Boolean(m.imageMatch),
        matchReason: m.matchReason || '',
        status: m.status,
      })),
      aiVerification: {
        status: aiResult.status,
        confidenceScore: aiResult.confidenceScore,
        reason: aiResult.reason,
        detectedCategory: aiResult.detectedCategory,
        categoryMatch: aiResult.categoryMatch,
        qualityFlags: aiResult.qualityFlags,
        mode: aiResult.mode,
        provider: aiResult.provider,
        analyzedAt: aiResult.analyzedAt,
        adminReview: {
          decision: 'pending',
        },
      },
      locationVerification: {
        status: locationVerification.status,
        accuracyMeters: locationVerification.accuracyMeters,
        message: locationVerification.message,
      },
    });

    // Record timeline entries
    await ComplaintActivity.create({
      complaintId: complaint._id,
      actorId: req.user._id,
      actorName: req.user.name,
      actorRole: 'citizen',
      action: 'Complaint Submitted',
      newStatus: initialStatus,
      note: `Submitted under ${category} (${urgency} urgency) with ${uploadedImages.length} live camera photo(s) at GPS (${parsedLat.toFixed(5)}, ${parsedLng.toFixed(5)}${parsedAccuracy ? `, ±${Math.round(parsedAccuracy)}m` : ''}). Priority: ${priorityCalc.priority.toUpperCase()} (${priorityCalc.priorityScore}/100).`,
    });

    await ComplaintActivity.create({
      complaintId: complaint._id,
      actorRole: 'system',
      actorName:
        aiResult.mode === 'live_ai'
          ? `AI Vision (${aiResult.provider})`
          : 'Verification Demo Mode',
      action: `AI Verification: ${aiResult.status.replace(/_/g, ' ').toUpperCase()}`,
      note: `${aiResult.confidenceScore}% confidence — ${aiResult.reason}`,
    });

    await ComplaintActivity.create({
      complaintId: complaint._id,
      actorRole: 'system',
      actorName: 'NagarSetu Routing Engine',
      action: routingResult.routed ? 'Auto-Routed to Department' : 'Queued for Admin Triage',
      note: routingResult.routingNotes,
    });

    // Notifications
    await createNotification({
      recipientId: req.user._id,
      complaintId: complaint._id,
      complaintCode: complaint.complaintId,
      type: 'complaint_submitted',
      title: `Report ${complaint.complaintId} Submitted`,
      message: `Your issue "${complaint.title}" has been logged.${
        routingResult.department
          ? ` Auto-assigned to ${routingResult.department.name}.`
          : ' Queued for municipal review.'
      }`,
    });

    if (routingResult.department) {
      await createNotification({
        recipientId: req.user._id,
        complaintId: complaint._id,
        complaintCode: complaint.complaintId,
        type: 'department_assigned',
        title: `${routingResult.department.name} Assigned`,
        message: `${complaint.complaintId} was automatically routed to ${routingResult.department.name}.`,
      });

      await notifyDepartmentStaff({
        departmentId: routingResult.department._id,
        complaintId: complaint._id,
        complaintCode: complaint.complaintId,
        type: 'department_assigned',
        title: `New Issue Routed: ${complaint.complaintId}`,
        message: `${complaint.title} in ${complaint.location.area} (${complaint.priority.toUpperCase()} priority).`,
      });
    }

    await notifyAdmins({
      complaintId: complaint._id,
      complaintCode: complaint.complaintId,
      type: 'complaint_submitted',
      title: `New Civic Report: ${complaint.complaintId}`,
      message: `${complaint.title} (${complaint.category}) reported in ${complaint.location.area}.`,
    });

    const populated = await Complaint.findById(complaint._id)
      .populate('citizenId', 'name email phone')
      .populate('departmentId', 'name code')
      .populate({
        path: 'assignedStaffId',
        populate: { path: 'userId', select: 'name email phone' },
      });

    emitToAdmins('complaint:created', populated);
    if (routingResult.department) {
      emitToDepartment(routingResult.department._id, 'complaint:created', populated);
    }

    res.status(201).json({
      message: 'Complaint submitted successfully.',
      complaint: populated,
    });
  } catch (error) {
    next(error);
  }
};

export const getComplaints = async (req, res, next) => {
  try {
    const {
      status,
      aiStatus,
      acceptanceStatus,
      category,
      priority,
      departmentId,
      area,
      search,
      startDate,
      endDate,
      unassignedOnly,
      mine,
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = req.query;

    const query = {};

    // Role-based scoping for Department Staff (strictly isolated to own department)
    if (req.user?.role === 'staff') {
      const deptId = req.user.departmentId?._id || req.user.departmentId;
      if (!deptId) {
        return res.json({ complaints: [], pagination: { total: 0, page: 1, pages: 1 } });
      }
      query.departmentId = deptId;
    } else if (departmentId) {
      query.departmentId = departmentId;
    }

    if (mine === 'true' && req.user) {
      query.citizenId = req.user._id;
    }

    if (unassignedOnly === 'true' && req.user?.role !== 'staff') {
      query.departmentId = null;
    }

    if (status && status !== 'all') query.status = status;
    if (acceptanceStatus && acceptanceStatus !== 'all') {
      query['departmentAcceptance.status'] = acceptanceStatus;
    }
    if (aiStatus && aiStatus !== 'all') {
      if (aiStatus === 'duplicates') query.isPotentialDuplicate = true;
      else query['aiVerification.status'] = aiStatus;
    }
    if (category && category !== 'all') query.category = category;
    if (priority && priority !== 'all') query.priority = priority;
    if (area && area !== 'all') {
      query['location.area'] = new RegExp(escapeRegex(area.trim()), 'i');
    }

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
          const [y, m, d] = startDate.split('-').map(Number);
          query.createdAt.$gte = new Date(y, m - 1, d, 0, 0, 0, 0);
        } else {
          query.createdAt.$gte = new Date(startDate);
        }
      }
      if (endDate) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
          const [y, m, d] = endDate.split('-').map(Number);
          query.createdAt.$lte = new Date(y, m - 1, d, 23, 59, 59, 999);
        } else {
          const end = new Date(endDate);
          end.setHours(23, 59, 59, 999);
          query.createdAt.$lte = end;
        }
      }
    }

    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      const matchingUsers = await User.find({ name: regex }).select('_id').lean();
      const citizenIds = matchingUsers.map((u) => u._id);
      query.$or = [
        { complaintId: regex },
        { title: regex },
        { description: regex },
        { 'location.area': regex },
        { 'location.address': regex },
        ...(citizenIds.length ? [{ citizenId: { $in: citizenIds } }] : []),
      ];
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));
    const sortField = ['createdAt', 'priorityScore', 'updatedAt'].includes(sortBy)
      ? sortBy
      : 'createdAt';
    const sortDir = sortOrder === 'asc' ? 1 : -1;

    const [complaints, total] = await Promise.all([
      Complaint.find(query)
        .populate('citizenId', 'name email phone')
        .populate('departmentId', 'name code')
        .populate({
          path: 'assignedStaffId',
          populate: { path: 'userId', select: 'name email phone' },
        })
        .sort({ [sortField]: sortDir })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      Complaint.countDocuments(query),
    ]);

    res.json({
      complaints,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getMyComplaints = async (req, res, next) => {
  try {
    const { status = 'all', search = '' } = req.query;
    const query = { citizenId: req.user._id };

    if (status !== 'all') query.status = status;
    if (search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      query.$or = [{ complaintId: regex }, { title: regex }, { 'location.area': regex }];
    }

    const [complaints, countsAgg] = await Promise.all([
      Complaint.find(query)
        .populate('departmentId', 'name code')
        .populate({
          path: 'assignedStaffId',
          populate: { path: 'userId', select: 'name email phone' },
        })
        .sort({ createdAt: -1 })
        .lean(),
      Complaint.aggregate([
        { $match: { citizenId: new mongoose.Types.ObjectId(req.user._id) } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);

    const summary = {
      total: 0,
      submitted: 0,
      under_verification: 0,
      approved: 0,
      assigned: 0,
      pending: 0,
      acknowledged: 0,
      in_progress: 0,
      resolved: 0,
      rejected: 0,
    };

    for (const row of countsAgg) {
      summary[row._id] = row.count;
      summary.total += row.count;
    }

    res.json({ complaints, summary });
  } catch (error) {
    next(error);
  }
};

export const getMapComplaints = async (req, res, next) => {
  try {
    const { category, status, priority } = req.query;
    const query = {};

    if (req.user?.role === 'staff') {
      const deptId = req.user.departmentId?._id || req.user.departmentId;
      if (deptId) query.departmentId = deptId;
    }

    if (category && category !== 'all') query.category = category;
    if (status && status !== 'all') query.status = status;
    if (priority && priority !== 'all') query.priority = priority;

    const complaints = await Complaint.find(query)
      .select(
        'complaintId title category subcategory priority priorityScore status location createdAt departmentId'
      )
      .populate('departmentId', 'name code')
      .sort({ createdAt: -1 })
      .limit(300)
      .lean();

    const settings = await getOrCreateSettings();
    const hotspots = detectHotspots(complaints, {
      radiusMeters: settings.hotspotRadiusMeters || 800,
      minComplaints: settings.hotspotMinComplaints || 2,
    });

    res.json({ complaints, hotspots });
  } catch (error) {
    next(error);
  }
};

export const getComplaintById = async (req, res, next) => {
  try {
    const param = req.params.id;
    const isObjectId = mongoose.Types.ObjectId.isValid(param);
    const filter = isObjectId ? { _id: param } : { complaintId: param.toUpperCase() };

    const complaint = await Complaint.findOne(filter)
      .populate('citizenId', 'name email phone ward')
      .populate('departmentId', 'name code categories handledIssues contactEmail contactPhone slaHours headName')
      .populate('assignedByAdminId', 'name email')
      .populate('departmentAcceptance.respondedBy', 'name email')
      .populate('workProgress.completedBy', 'name email')
      .populate({
        path: 'assignedStaffId',
        populate: { path: 'userId', select: 'name email phone' },
      })
      .lean();

    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found.' });
    }

    // Staff authorization check
    if (req.user?.role === 'staff') {
      const userDeptId = String(req.user.departmentId?._id || req.user.departmentId || '');
      const compDeptId = String(complaint.departmentId?._id || complaint.departmentId || '');
      if (!userDeptId || userDeptId !== compDeptId) {
        return res.status(403).json({
          message: 'Department staff can only view complaints assigned to their own department.',
        });
      }
    }

    const canSeeInternal = req.user && ['admin', 'staff'].includes(req.user.role);
    const activityQuery = { complaintId: complaint._id };
    if (!canSeeInternal) {
      activityQuery.isInternal = false;
    }

    const [timeline, feedback] = await Promise.all([
      ComplaintActivity.find(activityQuery).sort({ createdAt: 1 }).lean(),
      Feedback.findOne({ complaintId: complaint._id }).populate('citizenId', 'name').lean(),
    ]);

    res.json({ complaint, timeline, feedback });
  } catch (error) {
    next(error);
  }
};

export const updateComplaintAdmin = async (req, res, next) => {
  try {
    const param = req.params.id;
    const isObjectId = mongoose.Types.ObjectId.isValid(param);
    const filter = isObjectId ? { _id: param } : { complaintId: param.toUpperCase() };

    const complaint = await Complaint.findOne(filter);
    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found.' });
    }

    // Staff authorization enforcement
    if (req.user.role === 'staff') {
      const userDeptId = String(req.user.departmentId?._id || req.user.departmentId || '');
      const compDeptId = String(complaint.departmentId || '');
      if (!userDeptId || userDeptId !== compDeptId) {
        return res.status(403).json({
          message: 'Access denied. You may only manage complaints assigned to your department.',
        });
      }
    }

    const {
      status,
      priority,
      departmentId,
      assignedStaffId,
      adminRemarks,
      internalRemark,
      citizenUpdateMessage,
      resolutionNotes,
      rejectionReason,
      sendForManualVerification,
    } = req.body;

    const previousStatus = complaint.status;
    const activities = [];
    const notifications = [];

    // Department assignment (Admin only)
    if (departmentId !== undefined && req.user.role === 'admin') {
      if (departmentId && String(departmentId) !== String(complaint.departmentId || '')) {
        const dept = await Department.findById(departmentId);
        if (!dept) return res.status(404).json({ message: 'Department not found.' });
        const nowAssign = new Date();
        const isReassign = Boolean(complaint.departmentId);
        complaint.departmentId = dept._id;
        complaint.assignedDepartmentName = dept.name;
        complaint.assignedByAdminId = req.user._id;
        complaint.assignedAt = nowAssign;
        complaint.assignedStaffId = null;
        complaint.departmentAcceptance = {
          status: 'pending_acceptance',
          respondedBy: null,
          respondedAt: null,
          note: '',
        };
        if (!complaint.workProgress) complaint.workProgress = { history: [] };
        complaint.workProgress.stage = 'not_started';
        complaint.workProgress.history.push({
          stage: 'assigned',
          note: `${isReassign ? 'Reassigned' : 'Assigned'} to ${dept.name} by ${req.user.name}.`,
          updatedBy: req.user._id,
          updatedByName: req.user.name,
          updatedAt: nowAssign,
        });
        complaint.routingStatus = 'manual_assigned';
        complaint.routingNotes = `${isReassign ? 'Reassigned' : 'Manually assigned'} to ${dept.name} by ${req.user.name}.`;

        activities.push({
          complaintId: complaint._id,
          actorId: req.user._id,
          actorName: req.user.name,
          actorRole: req.user.role,
          action: isReassign ? 'Department Reassigned' : 'Department Assigned',
          note: `${isReassign ? 'Reassigned' : 'Assigned'} to ${dept.name}.`,
        });

        notifications.push({
          type: 'department_assigned',
          title: `${dept.name} Assigned`,
          message: `Complaint ${complaint.complaintId} has been assigned to ${dept.name}.`,
        });

        await notifyDepartmentStaff({
          departmentId: dept._id,
          complaintId: complaint._id,
          complaintCode: complaint.complaintId,
          type: 'department_assigned',
          title: `Complaint Assigned: ${complaint.complaintId}`,
          message: `${complaint.title} in ${complaint.location.area} was assigned to your department.`,
        });
      } else if (!departmentId) {
        complaint.departmentId = null;
        complaint.assignedDepartmentName = '';
        complaint.assignedByAdminId = null;
        complaint.assignedStaffId = null;
        complaint.routingStatus = 'unassigned_queue';
      }
    }

    // Staff assignment
    if (assignedStaffId !== undefined) {
      if (assignedStaffId) {
        const staffDoc = await Staff.findById(assignedStaffId).populate('userId', 'name');
        if (!staffDoc) return res.status(404).json({ message: 'Staff member not found.' });
        if (
          req.user.role === 'staff' &&
          String(staffDoc.departmentId) !== String(req.user.departmentId?._id || req.user.departmentId)
        ) {
          return res.status(403).json({ message: 'Cannot assign staff outside your department.' });
        }
        complaint.assignedStaffId = staffDoc._id;
        if (!complaint.departmentId) {
          complaint.departmentId = staffDoc.departmentId;
          complaint.routingStatus = 'manual_assigned';
        }
        activities.push({
          complaintId: complaint._id,
          actorId: req.user._id,
          actorName: req.user.name,
          actorRole: req.user.role,
          action: 'Staff Assigned',
          note: `Assigned field officer: ${staffDoc.userId?.name || staffDoc.employeeId}.`,
        });
      } else {
        complaint.assignedStaffId = null;
      }
    }

    // Priority override
    if (priority && priority !== complaint.priority) {
      const prevPriority = complaint.priority;
      complaint.priority = priority;
      activities.push({
        complaintId: complaint._id,
        actorId: req.user._id,
        actorName: req.user.name,
        actorRole: req.user.role,
        action: 'Priority Updated',
        note: `Priority changed from ${prevPriority.toUpperCase()} to ${priority.toUpperCase()}.`,
      });
    }

    // Handle resolution evidence files if uploaded
    const resolutionFiles = req.files?.resolutionImages || [];
    if (resolutionFiles.length > 0) {
      for (const file of resolutionFiles) {
        const saved = await persistUploadedFile(file, 'nagarsetu/resolutions');
        if (saved) {
          complaint.resolutionEvidence.push({
            ...saved,
            captureSource: 'resolution',
            capturedAt: new Date(),
          });
        }
      }
    }

    if (resolutionNotes !== undefined) {
      complaint.resolutionNotes = String(resolutionNotes).trim();
    }

    if (adminRemarks !== undefined) {
      complaint.adminRemarks = String(adminRemarks).trim();
    }

    if (rejectionReason !== undefined) {
      complaint.rejectionReason = String(rejectionReason).trim();
    }

    // Send for manual verification action
    if (sendForManualVerification === true || sendForManualVerification === 'true') {
      if (!complaint.aiVerification) complaint.aiVerification = {};
      complaint.aiVerification.status = 'needs_manual_review';
      if (!complaint.aiVerification.adminReview) complaint.aiVerification.adminReview = {};
      complaint.aiVerification.adminReview.decision = 'pending';
      complaint.aiVerification.adminReview.reviewedBy = req.user._id;
      complaint.aiVerification.adminReview.reviewedAt = new Date();
      complaint.status = 'under_verification';
      activities.push({
        complaintId: complaint._id,
        actorId: req.user._id,
        actorName: req.user.name,
        actorRole: req.user.role,
        action: 'Sent for Manual Verification',
        previousStatus,
        newStatus: 'under_verification',
        note: adminRemarks || 'Flagged for manual verification by administrator.',
      });
    }

    // Status update
    if (status && status !== previousStatus) {
      complaint.status = status;
      const now = new Date();
      if (status === 'approved' && !complaint.approvedAt) {
        complaint.approvedAt = now;
        if (!complaint.aiVerification) complaint.aiVerification = {};
        complaint.aiVerification.adminReview = {
          decision: 'approved',
          reviewedBy: req.user._id,
          reviewedAt: now,
          note: adminRemarks || 'Approved by administrator.',
        };
      }
      if (status === 'assigned' && !complaint.assignedAt) complaint.assignedAt = now;
      if (status === 'acknowledged' && !complaint.acknowledgedAt) complaint.acknowledgedAt = now;
      if (status === 'in_progress' && !complaint.inProgressAt) complaint.inProgressAt = now;
      if (status === 'work_completed') {
        if (!complaint.workProgress) complaint.workProgress = { history: [] };
        complaint.workProgress.stage = 'work_completed';
        complaint.workProgress.completedAt = now;
        complaint.workProgress.completedBy = req.user._id;
      }
      if (status === 'resolved') {
        complaint.resolvedAt = now;
        if (!complaint.workProgress) complaint.workProgress = { history: [] };
        complaint.workProgress.stage = 'verified_closed';
        complaint.workProgress.history.push({
          stage: 'verified_closed',
          note: complaint.resolutionNotes || adminRemarks || 'Completion verified and complaint closed by Admin.',
          updatedBy: req.user._id,
          updatedByName: req.user.name,
          updatedAt: now,
        });
      }
      if (status === 'rejected') {
        complaint.rejectedAt = now;
        if (!complaint.workProgress) complaint.workProgress = { history: [] };
        complaint.workProgress.stage = 'returned';
        if (!complaint.aiVerification) complaint.aiVerification = {};
        complaint.aiVerification.adminReview = {
          decision: 'rejected',
          reviewedBy: req.user._id,
          reviewedAt: now,
          note: rejectionReason || adminRemarks || 'Rejected by administrator.',
        };
      }

      const statusLabels = {
        submitted: 'Complaint Submitted',
        under_verification: 'Moved to Under Verification',
        approved: 'Complaint Approved',
        assigned: 'Assigned to Department',
        pending: 'Moved to Pending',
        acknowledged: 'Complaint Acknowledged',
        in_progress: 'Work Started',
        work_completed: 'Work Completed (Awaiting Admin Verification)',
        resolved: 'Completion Verified & Complaint Resolved',
        rejected: 'Complaint Rejected',
      };

      const statusNote =
        status === 'resolved'
          ? complaint.resolutionNotes || adminRemarks || 'Issue resolved and verified.'
          : status === 'rejected'
          ? complaint.rejectionReason || adminRemarks || 'Marked as invalid/duplicate.'
          : adminRemarks || `Status updated to ${status.replace(/_/g, ' ')}.`;

      activities.push({
        complaintId: complaint._id,
        actorId: req.user._id,
        actorName: req.user.name,
        actorRole: req.user.role,
        action: statusLabels[status] || 'Status Updated',
        previousStatus,
        newStatus: status,
        note: statusNote,
      });

      const notifMap = {
        under_verification: {
          type: 'verification_update',
          title: `${complaint.complaintId} Under Verification`,
          message: `Your complaint "${complaint.title}" is under municipal verification.`,
        },
        approved: {
          type: 'verification_update',
          title: `${complaint.complaintId} Approved`,
          message: `Your complaint "${complaint.title}" has been approved for municipal action.`,
        },
        assigned: {
          type: 'department_assigned',
          title: `${complaint.complaintId} Assigned`,
          message: `Your complaint "${complaint.title}" has been assigned to a municipal department.`,
        },
        acknowledged: {
          type: 'complaint_acknowledged',
          title: `${complaint.complaintId} Acknowledged`,
          message: `Municipal authorities have acknowledged "${complaint.title}".`,
        },
        in_progress: {
          type: 'work_started',
          title: `Work Started on ${complaint.complaintId}`,
          message: `Field team has started work on "${complaint.title}".`,
        },
        resolved: {
          type: 'complaint_resolved',
          title: `${complaint.complaintId} Resolved`,
          message: `"${complaint.title}" has been marked as resolved. Please share your feedback!`,
        },
        rejected: {
          type: 'complaint_rejected',
          title: `${complaint.complaintId} Rejected`,
          message: `"${complaint.title}" was closed: ${complaint.rejectionReason || 'Invalid or duplicate report.'}`,
        },
      };

      if (notifMap[status]) {
        notifications.push(notifMap[status]);
      }
    }

    // Internal remarks (visible only to admin/staff)
    if (internalRemark && String(internalRemark).trim()) {
      activities.push({
        complaintId: complaint._id,
        actorId: req.user._id,
        actorName: req.user.name,
        actorRole: req.user.role,
        action: 'Internal Remark Added',
        note: String(internalRemark).trim(),
        isInternal: true,
      });
    }

    // Explicit citizen update message
    if (citizenUpdateMessage && String(citizenUpdateMessage).trim()) {
      const msgText = String(citizenUpdateMessage).trim();
      complaint.adminRemarks = msgText;
      activities.push({
        complaintId: complaint._id,
        actorId: req.user._id,
        actorName: req.user.name,
        actorRole: req.user.role,
        action: 'Official Update Sent to Citizen',
        note: msgText,
        isInternal: false,
      });
      notifications.push({
        type: 'citizen_update',
        title: `Update on ${complaint.complaintId}`,
        message: msgText,
      });
    }

    await complaint.save();

    if (activities.length) {
      await ComplaintActivity.insertMany(activities);
    }

    for (const notif of notifications) {
      await createNotification({
        recipientId: complaint.citizenId,
        complaintId: complaint._id,
        complaintCode: complaint.complaintId,
        ...notif,
      });
    }

    const updated = await Complaint.findById(complaint._id)
      .populate('citizenId', 'name email phone ward')
      .populate('departmentId', 'name code contactEmail contactPhone')
      .populate({
        path: 'assignedStaffId',
        populate: { path: 'userId', select: 'name email phone' },
      });

    emitToUser(complaint.citizenId, 'complaint:updated', updated);
    emitToAdmins('complaint:updated', updated);
    if (updated.departmentId) {
      emitToDepartment(updated.departmentId._id, 'complaint:updated', updated);
    }

    res.json({
      message: 'Complaint updated successfully.',
      complaint: updated,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteComplaint = async (req, res, next) => {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found.' });
    }
    await Promise.all([
      ComplaintActivity.deleteMany({ complaintId: complaint._id }),
      Feedback.deleteMany({ complaintId: complaint._id }),
      complaint.deleteOne(),
    ]);
    res.json({ message: 'Complaint deleted successfully.' });
  } catch (error) {
    next(error);
  }
};

export const getDepartmentDashboard = async (req, res, next) => {
  try {
    const deptId = req.user.departmentId?._id || req.user.departmentId;
    if (!deptId) {
      return res.status(403).json({ message: 'No municipal department is linked to this account.' });
    }

    const deptObjId = new mongoose.Types.ObjectId(deptId);
    const [department, allDeptComplaints] = await Promise.all([
      Department.findById(deptObjId).lean(),
      Complaint.find({ departmentId: deptObjId })
        .populate('citizenId', 'name email phone ward')
        .populate('assignedByAdminId', 'name email')
        .populate({
          path: 'assignedStaffId',
          populate: { path: 'userId', select: 'name email' },
        })
        .sort({ updatedAt: -1, createdAt: -1 })
        .lean(),
    ]);

    const stats = {
      totalAssigned: allDeptComplaints.length,
      newComplaints: 0,
      inProgress: 0,
      workCompleted: 0,
      resolved: 0,
      rejectedOrReturned: 0,
    };

    for (const c of allDeptComplaints) {
      const accStatus = c.departmentAcceptance?.status || 'pending_acceptance';
      if (c.status === 'rejected' || accStatus === 'returned') {
        stats.rejectedOrReturned += 1;
      } else if (c.status === 'resolved') {
        stats.resolved += 1;
      } else if (c.status === 'work_completed') {
        stats.workCompleted += 1;
      } else if (c.status === 'in_progress' || accStatus === 'accepted') {
        stats.inProgress += 1;
      } else {
        stats.newComplaints += 1;
      }
    }

    res.json({
      department,
      stats,
      recentComplaints: allDeptComplaints.slice(0, 12),
    });
  } catch (error) {
    next(error);
  }
};

export const assignDepartment = async (req, res, next) => {
  try {
    const param = req.params.id;
    const isObjectId = mongoose.Types.ObjectId.isValid(param);
    const filter = isObjectId ? { _id: param } : { complaintId: param.toUpperCase() };

    const complaint = await Complaint.findOne(filter);
    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found.' });
    }

    const { departmentId, assignmentInstructions = '', staffId } = req.body;
    if (!departmentId) {
      return res.status(400).json({ message: 'Please select a department to assign.' });
    }

    const dept = await Department.findById(departmentId);
    if (!dept) {
      return res.status(404).json({ message: 'Selected department not found.' });
    }

    const now = new Date();
    const isReassign = Boolean(complaint.departmentId);
    const previousStatus = complaint.status;

    complaint.departmentId = dept._id;
    complaint.assignedDepartmentName = dept.name;
    complaint.assignedByAdminId = req.user._id;
    complaint.assignedAt = now;
    complaint.assignmentInstructions = String(assignmentInstructions || '').trim();
    complaint.routingStatus = 'manual_assigned';
    complaint.routingNotes = `${isReassign ? 'Reassigned' : 'Assigned'} to ${dept.name} by Admin (${req.user.name}).`;

    complaint.departmentAcceptance = {
      status: 'pending_acceptance',
      respondedBy: null,
      respondedAt: null,
      note: '',
    };

    if (!complaint.workProgress) complaint.workProgress = { history: [] };
    complaint.workProgress.stage = 'not_started';
    complaint.workProgress.history.push({
      stage: 'assigned',
      note: complaint.assignmentInstructions
        ? `${isReassign ? 'Reassigned' : 'Assigned'} to ${dept.name}. Instructions: ${complaint.assignmentInstructions}`
        : `${isReassign ? 'Reassigned' : 'Assigned'} to ${dept.name}.`,
      updatedBy: req.user._id,
      updatedByName: req.user.name,
      updatedAt: now,
    });

    if (staffId) {
      const staffDoc = await Staff.findById(staffId).populate('userId', 'name');
      if (staffDoc && String(staffDoc.departmentId) === String(dept._id)) {
        complaint.assignedStaffId = staffDoc._id;
      }
    } else if (isReassign) {
      complaint.assignedStaffId = null;
    }

    if (!complaint.approvedAt) complaint.approvedAt = now;
    if (!['resolved', 'rejected'].includes(complaint.status)) {
      complaint.status = 'assigned';
    }

    await complaint.save();

    await ComplaintActivity.create({
      complaintId: complaint._id,
      actorId: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: isReassign ? 'Department Reassigned by Admin' : 'Department Assigned by Admin',
      previousStatus,
      newStatus: complaint.status,
      note: complaint.assignmentInstructions
        ? `Assigned to ${dept.name} — Instructions: ${complaint.assignmentInstructions}`
        : `Assigned to ${dept.name}.`,
    });

    await createNotification({
      recipientId: complaint.citizenId,
      complaintId: complaint._id,
      complaintCode: complaint.complaintId,
      type: 'department_assigned',
      title: `${dept.name} Assigned`,
      message: `Your complaint ${complaint.complaintId} has been assigned to ${dept.name}.`,
    });

    await notifyDepartmentStaff({
      departmentId: dept._id,
      complaintId: complaint._id,
      complaintCode: complaint.complaintId,
      type: 'department_assigned',
      title: `New Department Assignment: ${complaint.complaintId}`,
      message: `${complaint.title} (${complaint.location?.area || 'Bhopal'})${
        complaint.assignmentInstructions ? ` — ${complaint.assignmentInstructions}` : ''
      }`,
    });

    const updated = await Complaint.findById(complaint._id)
      .populate('citizenId', 'name email phone ward')
      .populate('departmentId', 'name code categories handledIssues contactEmail contactPhone slaHours headName')
      .populate('assignedByAdminId', 'name email')
      .populate('departmentAcceptance.respondedBy', 'name email')
      .populate({
        path: 'assignedStaffId',
        populate: { path: 'userId', select: 'name email phone' },
      });

    emitToUser(complaint.citizenId, 'complaint:updated', updated);
    emitToAdmins('complaint:updated', updated);
    emitToDepartment(dept._id, 'complaint:updated', updated);

    res.json({
      message: `${isReassign ? 'Reassigned' : 'Assigned'} to ${dept.name}.`,
      complaint: updated,
    });
  } catch (error) {
    next(error);
  }
};

export const departmentAction = async (req, res, next) => {
  try {
    const param = req.params.id;
    const isObjectId = mongoose.Types.ObjectId.isValid(param);
    const filter = isObjectId ? { _id: param } : { complaintId: param.toUpperCase() };

    const complaint = await Complaint.findOne(filter).populate('departmentId', 'name code');
    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found.' });
    }

    const userDeptId = String(req.user.departmentId?._id || req.user.departmentId || '');
    const compDeptId = String(complaint.departmentId?._id || complaint.departmentId || '');
    if (!userDeptId || userDeptId !== compDeptId) {
      return res.status(403).json({
        message: 'Access denied. A department cannot access or modify another department’s complaints.',
      });
    }

    const { action, note = '', progressStage = 'in_progress' } = req.body;
    const trimmedNote = String(note || '').trim();
    const now = new Date();
    const previousStatus = complaint.status;
    const deptName = complaint.departmentId?.name || complaint.assignedDepartmentName || 'Department';

    if (!['accept', 'return', 'progress', 'complete'].includes(action)) {
      return res.status(400).json({
        message: 'Invalid department action. Must be accept, return, progress, or complete.',
      });
    }

    if (!complaint.workProgress) complaint.workProgress = { history: [] };

    if (action === 'accept') {
      complaint.departmentAcceptance = {
        status: 'accepted',
        respondedBy: req.user._id,
        respondedAt: now,
        note: trimmedNote || `Accepted by ${deptName}.`,
      };
      complaint.acknowledgedAt = complaint.acknowledgedAt || now;
      complaint.workProgress.stage = 'accepted';
      complaint.workProgress.history.push({
        stage: 'accepted',
        note: trimmedNote || `${deptName} accepted complaint assignment.`,
        updatedBy: req.user._id,
        updatedByName: req.user.name,
        updatedAt: now,
      });
      if (['submitted', 'under_verification', 'approved', 'assigned', 'pending'].includes(complaint.status)) {
        complaint.status = 'in_progress';
        complaint.inProgressAt = complaint.inProgressAt || now;
      }
      complaint.adminRemarks = trimmedNote || `${deptName} accepted the assignment and scheduled field action.`;

      await ComplaintActivity.create({
        complaintId: complaint._id,
        actorId: req.user._id,
        actorName: req.user.name,
        actorRole: 'staff',
        action: 'Department Accepted Complaint',
        previousStatus,
        newStatus: complaint.status,
        note: complaint.adminRemarks,
      });

      await Promise.all([
        createNotification({
          recipientId: complaint.citizenId,
          complaintId: complaint._id,
          complaintCode: complaint.complaintId,
          type: 'work_started',
          title: `${deptName} Accepted ${complaint.complaintId}`,
          message: `${deptName} has accepted your complaint and initiated work.`,
        }),
        notifyAdmins({
          complaintId: complaint._id,
          complaintCode: complaint.complaintId,
          type: 'complaint_acknowledged',
          title: `${complaint.complaintId} Accepted by ${deptName}`,
          message: trimmedNote || `${req.user.name} accepted the complaint for field execution.`,
        }),
      ]);
    } else if (action === 'return') {
      if (!trimmedNote) {
        return res.status(400).json({ message: 'Please provide a reason for returning this complaint.' });
      }
      complaint.departmentAcceptance = {
        status: 'returned',
        respondedBy: req.user._id,
        respondedAt: now,
        note: trimmedNote,
      };
      complaint.workProgress.stage = 'returned';
      complaint.workProgress.history.push({
        stage: 'returned',
        note: `Returned by ${deptName}: ${trimmedNote}`,
        updatedBy: req.user._id,
        updatedByName: req.user.name,
        updatedAt: now,
      });
      complaint.routingStatus = 'unassigned_queue';
      complaint.routingNotes = `Returned by ${deptName}: ${trimmedNote}`;
      complaint.status = 'approved';

      await ComplaintActivity.create({
        complaintId: complaint._id,
        actorId: req.user._id,
        actorName: req.user.name,
        actorRole: 'staff',
        action: 'Returned by Department for Reassignment',
        previousStatus,
        newStatus: complaint.status,
        note: `${deptName} returned complaint: ${trimmedNote}`,
      });

      await notifyAdmins({
        complaintId: complaint._id,
        complaintCode: complaint.complaintId,
        type: 'department_assigned',
        title: `${complaint.complaintId} Returned by ${deptName}`,
        message: `Reason: ${trimmedNote}. Please reassign to the appropriate department.`,
      });
    } else if (action === 'progress') {
      if (!trimmedNote) {
        return res.status(400).json({ message: 'Please enter a progress update note.' });
      }
      if (complaint.departmentAcceptance?.status !== 'accepted') {
        complaint.departmentAcceptance = {
          status: 'accepted',
          respondedBy: req.user._id,
          respondedAt: now,
          note: 'Accepted upon starting field work.',
        };
      }
      complaint.status = 'in_progress';
      complaint.inProgressAt = complaint.inProgressAt || now;
      complaint.workProgress.stage = progressStage === 'accepted' ? 'accepted' : 'in_progress';
      complaint.workProgress.history.push({
        stage: 'in_progress',
        note: trimmedNote,
        updatedBy: req.user._id,
        updatedByName: req.user.name,
        updatedAt: now,
      });
      complaint.adminRemarks = trimmedNote;

      await ComplaintActivity.create({
        complaintId: complaint._id,
        actorId: req.user._id,
        actorName: req.user.name,
        actorRole: 'staff',
        action: 'Work Progress Updated',
        previousStatus,
        newStatus: complaint.status,
        note: trimmedNote,
      });

      await Promise.all([
        createNotification({
          recipientId: complaint.citizenId,
          complaintId: complaint._id,
          complaintCode: complaint.complaintId,
          type: 'work_started',
          title: `Work Update: ${complaint.complaintId}`,
          message: trimmedNote,
        }),
        notifyAdmins({
          complaintId: complaint._id,
          complaintCode: complaint.complaintId,
          type: 'work_started',
          title: `Progress Update (${deptName}): ${complaint.complaintId}`,
          message: trimmedNote,
        }),
      ]);
    } else if (action === 'complete') {
      const resolutionFiles = req.files?.resolutionImages || [];
      if (resolutionFiles.length === 0 && (complaint.resolutionEvidence || []).length === 0) {
        return res.status(400).json({
          message: 'Please capture at least one completion evidence photo using your camera.',
        });
      }

      let parsedMeta = [];
      if (req.body.photoMetadata) {
        try {
          parsedMeta = JSON.parse(req.body.photoMetadata);
        } catch {
          parsedMeta = [];
        }
      }

      for (let i = 0; i < resolutionFiles.length; i++) {
        const saved = await persistUploadedFile(resolutionFiles[i], 'nagarsetu/resolutions');
        if (saved) {
          const meta = parsedMeta[i] || {};
          complaint.resolutionEvidence.push({
            ...saved,
            captureSource: 'resolution',
            capturedAt: meta.capturedAt ? new Date(meta.capturedAt) : now,
            gps: {
              lat: meta.lat !== undefined && meta.lat !== null ? Number(meta.lat) : null,
              lng: meta.lng !== undefined && meta.lng !== null ? Number(meta.lng) : null,
              accuracy: meta.accuracy !== undefined && meta.accuracy !== null ? Number(meta.accuracy) : null,
            },
          });
        }
      }

      if (complaint.departmentAcceptance?.status !== 'accepted') {
        complaint.departmentAcceptance = {
          status: 'accepted',
          respondedBy: req.user._id,
          respondedAt: complaint.departmentAcceptance?.respondedAt || now,
          note: 'Accepted & completed by department.',
        };
      }

      const completionMsg = trimmedNote || `${deptName} completed the field work and uploaded completion evidence.`;
      complaint.status = 'work_completed';
      complaint.inProgressAt = complaint.inProgressAt || now;
      complaint.workProgress.stage = 'work_completed';
      complaint.workProgress.completionNotes = completionMsg;
      complaint.workProgress.completedBy = req.user._id;
      complaint.workProgress.completedAt = now;
      complaint.workProgress.history.push({
        stage: 'work_completed',
        note: completionMsg,
        updatedBy: req.user._id,
        updatedByName: req.user.name,
        updatedAt: now,
      });
      complaint.resolutionNotes = completionMsg;
      complaint.adminRemarks = completionMsg;

      await ComplaintActivity.create({
        complaintId: complaint._id,
        actorId: req.user._id,
        actorName: req.user.name,
        actorRole: 'staff',
        action: 'Work Completed — Evidence Submitted',
        previousStatus,
        newStatus: 'work_completed',
        note: completionMsg,
      });

      await Promise.all([
        createNotification({
          recipientId: complaint.citizenId,
          complaintId: complaint._id,
          complaintCode: complaint.complaintId,
          type: 'work_started',
          title: `Work Completed on ${complaint.complaintId}`,
          message: `${deptName} submitted completion evidence. Final verification by Municipal Admin is underway.`,
        }),
        notifyAdmins({
          complaintId: complaint._id,
          complaintCode: complaint.complaintId,
          type: 'complaint_resolved',
          title: `Completion Ready for Review: ${complaint.complaintId}`,
          message: `${deptName} marked ${complaint.complaintId} work completed with camera evidence. Ready to verify & close.`,
        }),
      ]);
    }

    await complaint.save();

    const updated = await Complaint.findById(complaint._id)
      .populate('citizenId', 'name email phone ward')
      .populate('departmentId', 'name code categories handledIssues contactEmail contactPhone slaHours headName')
      .populate('assignedByAdminId', 'name email')
      .populate('departmentAcceptance.respondedBy', 'name email')
      .populate('workProgress.completedBy', 'name email')
      .populate({
        path: 'assignedStaffId',
        populate: { path: 'userId', select: 'name email phone' },
      });

    emitToUser(complaint.citizenId, 'complaint:updated', updated);
    emitToAdmins('complaint:updated', updated);
    if (updated.departmentId) {
      emitToDepartment(updated.departmentId._id, 'complaint:updated', updated);
    }

    res.json({
      message: 'Department workflow updated successfully.',
      complaint: updated,
    });
  } catch (error) {
    next(error);
  }
};
