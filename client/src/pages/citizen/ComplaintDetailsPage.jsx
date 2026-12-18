import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  Building2,
  UserCheck,
  Clock,
  Star,
  CheckCircle2,
  MessageSquare,
  Volume2,
  Image as ImageIcon,
  ShieldAlert,
  Bot,
  User,
  Copy,
  AlertTriangle,
  Sliders,
  XCircle,
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, Circle, Popup } from 'react-leaflet';
import L from 'leaflet';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PublicNavbar from '../../components/layout/PublicNavbar';
import PublicFooter from '../../components/layout/PublicFooter';
import StatusBadge from '../../components/common/StatusBadge';
import PriorityBadge from '../../components/common/PriorityBadge';
import AiStatusBadge from '../../components/common/AiStatusBadge';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import api, { getErrorMessage } from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import {
  COMPLAINT_STATUS_OPTIONS,
  PRIORITY_OPTIONS,
  CATEGORY_DEPARTMENT_MAP,
  ACCEPTANCE_META,
  formatDateTime,
  getMediaUrl,
} from '../../utils/constants';

const markerIcon = L.divIcon({
  className: 'detail-pin',
  html: `<div style="width:26px;height:26px;border-radius:9999px;background:#0D9488;border:3px solid #FFFFFF;box-shadow:0 2px 10px rgba(15,23,42,0.45);display:flex;align-items:center;justify-content:center;"><div style="width:7px;height:7px;border-radius:9999px;background:#FFFFFF;"></div></div>`,
  iconSize: [26, 26],
  iconAnchor: [13, 13],
});

export default function ComplaintDetailsPage({ inDashboard = true }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [complaint, setComplaint] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [resolvedSatisfactorily, setResolvedSatisfactorily] = useState(true);
  const [fbSubmitting, setFbSubmitting] = useState(false);
  const [fbError, setFbError] = useState('');

  // Admin control panel state
  const isAdminView =
    inDashboard && Boolean(user && ['admin', 'staff'].includes(user.role));
  const [departments, setDepartments] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [adminStatus, setAdminStatus] = useState('submitted');
  const [adminPriority, setAdminPriority] = useState('medium');
  const [adminDept, setAdminDept] = useState('');
  const [adminStaff, setAdminStaff] = useState('');
  const [assignmentInstructions, setAssignmentInstructions] = useState('');
  const [adminRemarks, setAdminRemarks] = useState('');
  const [internalNote, setInternalNote] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [actionSaving, setActionSaving] = useState(false);
  const [actionSuccess, setActionSuccess] = useState('');
  const [actionError, setActionError] = useState('');

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/complaints/${id}`);
      const c = data.complaint;
      setComplaint(c);
      setTimeline(data.timeline || []);
      setFeedback(data.feedback || null);
      if (c) {
        setAdminStatus(c.status || 'submitted');
        setAdminPriority(c.priority || 'medium');
        setAdminDept(c.departmentId?._id || c.departmentId || '');
        setAdminStaff(c.assignedStaffId?._id || c.assignedStaffId || '');
        setAssignmentInstructions(c.assignmentInstructions || '');
        setAdminRemarks(c.adminRemarks || '');
        setRejectionReason(c.rejectionReason || '');
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load complaint details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  useEffect(() => {
    if (!isAdminView) return;
    Promise.all([api.get('/departments'), api.get('/staff')])
      .then(([dRes, sRes]) => {
        const depts = dRes.data.departments || [];
        setDepartments(depts);
        setStaffList(sRes.data.staff || []);
      })
      .catch(() => {});
  }, [isAdminView]);

  // Auto-suggest department based on complaint category when complaint has no assigned department yet
  const suggestedDept =
    complaint && departments.length
      ? departments.find((d) =>
          (d.categories || []).some(
            (cat) => cat.toLowerCase() === String(complaint.category || '').toLowerCase()
          )
        ) ||
        departments.find(
          (d) =>
            d.name.toLowerCase() ===
            String(CATEGORY_DEPARTMENT_MAP[complaint.category] || '').toLowerCase()
        ) ||
        null
      : null;

  useEffect(() => {
    if (complaint && !complaint.departmentId && !adminDept && suggestedDept) {
      setAdminDept(suggestedDept._id);
    }
  }, [complaint, adminDept, suggestedDept]);

  const handleAssignDepartment = async () => {
    if (!complaint || !adminDept) {
      setActionError('Please select a department to assign.');
      return;
    }
    setActionError('');
    setActionSuccess('');
    setActionSaving(true);
    try {
      const { data } = await api.patch(`/complaints/${complaint._id}/assign-department`, {
        departmentId: adminDept,
        assignmentInstructions: assignmentInstructions.trim(),
        staffId: adminStaff || undefined,
      });
      setActionSuccess(data.message || 'Department assigned successfully.');
      await loadDetails();
    } catch (err) {
      setActionError(getErrorMessage(err, 'Failed to assign department.'));
    } finally {
      setActionSaving(false);
    }
  };

  const handleVerifyCompletion = async () => {
    if (!complaint) return;
    setActionError('');
    setActionSuccess('');
    setActionSaving(true);
    try {
      await api.patch(`/complaints/${complaint._id}`, {
        status: 'resolved',
        resolutionNotes:
          complaint.resolutionNotes ||
          adminRemarks.trim() ||
          'Department completion evidence verified and complaint closed by Municipal Admin.',
        adminRemarks:
          adminRemarks.trim() ||
          'Completion verified and issue officially resolved.',
      });
      setActionSuccess('Completion verified and complaint closed (Resolved). Citizen notified.');
      await loadDetails();
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not close complaint.'));
    } finally {
      setActionSaving(false);
    }
  };

  const handleAdminQuickAction = async (mode) => {
    if (!complaint) return;
    setActionError('');
    setActionSuccess('');

    if (mode === 'reject' && !rejectionReason.trim()) {
      setShowRejectBox(true);
      setActionError('Please enter a rejection reason before rejecting.');
      return;
    }

    setActionSaving(true);
    try {
      if (mode === 'approve') {
        await api.patch(`/complaints/${complaint._id}/ai-review`, {
          decision: 'approved',
          departmentId: adminDept || undefined,
          note: adminRemarks.trim() || 'Complaint verified and approved by municipal administrator.',
        });
        setActionSuccess('Complaint approved and logged in timeline.');
      } else if (mode === 'manual_verification') {
        await api.patch(`/complaints/${complaint._id}`, {
          sendForManualVerification: true,
          internalRemark:
            internalNote.trim() || 'Marked for manual verification inspection.',
        });
        setInternalNote('');
        setActionSuccess('Complaint sent to Manual Verification queue.');
      } else if (mode === 'reject') {
        await api.patch(`/complaints/${complaint._id}`, {
          status: 'rejected',
          rejectionReason: rejectionReason.trim(),
          adminRemarks: rejectionReason.trim(),
          internalRemark: internalNote.trim() || undefined,
        });
        setInternalNote('');
        setShowRejectBox(false);
        setActionSuccess('Complaint rejected with reason.');
      }
      await loadDetails();
    } catch (err) {
      setActionError(getErrorMessage(err, 'Action failed.'));
    } finally {
      setActionSaving(false);
    }
  };

  const handleAdminSaveChanges = async (e) => {
    e.preventDefault();
    if (!complaint) return;
    setActionError('');
    setActionSuccess('');

    if (adminStatus === 'rejected' && !rejectionReason.trim()) {
      setActionError('Rejection reason is required when setting status to Rejected.');
      return;
    }

    setActionSaving(true);
    try {
      await api.patch(`/complaints/${complaint._id}`, {
        status: adminStatus,
        priority: adminPriority,
        departmentId: adminDept || undefined,
        assignedStaffId: adminStaff || undefined,
        adminRemarks: adminRemarks.trim() || undefined,
        internalRemark: internalNote.trim() || undefined,
        rejectionReason:
          adminStatus === 'rejected' ? rejectionReason.trim() : undefined,
      });
      setInternalNote('');
      setActionSuccess('Dispatch & status updated in MongoDB.');
      await loadDetails();
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not update complaint.'));
    } finally {
      setActionSaving(false);
    }
  };

  const handleSubmitFeedback = async (e) => {
    e.preventDefault();
    setFbError('');
    setFbSubmitting(true);
    try {
      const { data } = await api.post('/feedback', {
        complaintId: complaint._id,
        rating,
        comment,
        resolvedSatisfactorily,
      });
      setFeedback(data.feedback);
      loadDetails();
    } catch (err) {
      setFbError(getErrorMessage(err, 'Could not submit feedback.'));
    } finally {
      setFbSubmitting(false);
    }
  };

  const isOwnerCitizen =
    user &&
    complaint &&
    String(user._id) === String(complaint.citizenId?._id || complaint.citizenId);

  const canLeaveFeedback =
    isOwnerCitizen && complaint?.status === 'resolved' && !feedback;

  const body = loading ? (
    <LoadingSpinner fullPage label="Loading incident dossier..." />
  ) : error || !complaint ? (
    <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-8 text-center space-y-4">
      <p className="text-[#F87171] font-semibold">{error || 'Complaint not found.'}</p>
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="px-4 py-2 rounded-lg bg-[#23B4AC] text-[#060809] text-sm font-semibold"
      >
        Go Back
      </button>
    </div>
  ) : (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-xs font-mono uppercase text-[#A5A8A9] hover:text-[#EDEEEF]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3 py-1 rounded bg-[#101719] border border-[#23B4AC]/40 font-mono text-xs font-bold text-[#23B4AC]">
            {complaint.complaintId}
          </span>
          <PriorityBadge priority={complaint.priority} />
          <StatusBadge status={complaint.status} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 min-w-0 space-y-6">
          <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-6 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#A5A8A9]">
              <span className="px-2.5 py-0.5 rounded bg-[#101719] border border-[#303A3D] text-[#EDEEEF] font-medium">
                {complaint.category}
              </span>
              <span>•</span>
              <span>{complaint.subcategory}</span>
              <span>•</span>
              <span className="font-mono">{formatDateTime(complaint.createdAt)}</span>
            </div>

            <h1 className="text-xl sm:text-2xl font-bold text-[#EDEEEF]">{complaint.title}</h1>
            <p className="text-sm text-[#A5A8A9] leading-relaxed whitespace-pre-line">
              {complaint.description}
            </p>

            {complaint.adminRemarks && (
              <div className="p-4 rounded-xl bg-[#101719] border border-[#23B4AC]/40 space-y-1">
                <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#23B4AC] flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5" />
                  Official Municipal Remarks
                </p>
                <p className="text-sm text-[#EDEEEF]">{complaint.adminRemarks}</p>
              </div>
            )}

            {complaint.status === 'resolved' && complaint.resolutionNotes && (
              <div className="p-4 rounded-xl bg-[#122D2B] border border-[#23B4AC]/50 space-y-1">
                <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#23B4AC] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Resolution Summary
                </p>
                <p className="text-sm text-[#EDEEEF]">{complaint.resolutionNotes}</p>
              </div>
            )}

            {complaint.status === 'rejected' && complaint.rejectionReason && (
              <div className="p-4 rounded-xl bg-[#2E1A1E] border border-[#F87171]/40 space-y-1">
                <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#F87171]">
                  Rejection Reason
                </p>
                <p className="text-sm text-[#EDEEEF]">{complaint.rejectionReason}</p>
              </div>
            )}
          </div>

          {/* Live Citizen & Municipal Progress Tracker */}
          <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-mono uppercase tracking-wider text-[#23B4AC] font-semibold">
                Live Resolution Lifecycle
              </h2>
              {complaint.departmentId?.name && (
                <span className="text-xs text-[#A5A8A9]">
                  Division: <strong className="text-[#EDEEEF]">{complaint.departmentId.name}</strong>
                </span>
              )}
            </div>
            {(() => {
              const accStat = complaint.departmentAcceptance?.status;
              const milestones = [
                {
                  label: 'Submitted',
                  done: true,
                  time: complaint.submittedAt || complaint.createdAt,
                },
                {
                  label: `AI: ${(complaint.aiVerification?.status || 'pending').replace(/_/g, ' ')}`,
                  done: complaint.aiVerification?.status === 'ai_verified' || Boolean(complaint.approvedAt),
                  time: complaint.aiVerification?.analyzedAt,
                },
                {
                  label: complaint.departmentId?.name || complaint.assignedDepartmentName || 'Dept Assigned',
                  done: Boolean(complaint.departmentId),
                  time: complaint.assignedAt,
                },
                {
                  label: accStat === 'returned' ? 'Dept Returned' : 'Dept Accepted',
                  done: accStat === 'accepted',
                  warn: accStat === 'returned',
                  time: complaint.departmentAcceptance?.respondedAt,
                },
                {
                  label: 'Work In Progress',
                  done: Boolean(complaint.inProgressAt) || ['in_progress', 'work_completed', 'resolved'].includes(complaint.status),
                  time: complaint.inProgressAt,
                },
                {
                  label: 'Work Completed',
                  done: Boolean(complaint.workProgress?.completedAt) || ['work_completed', 'resolved'].includes(complaint.status),
                  time: complaint.workProgress?.completedAt,
                },
                {
                  label: complaint.status === 'rejected' ? 'Rejected' : 'Verified & Closed',
                  done: complaint.status === 'resolved',
                  warn: complaint.status === 'rejected',
                  time: complaint.resolvedAt || complaint.rejectedAt,
                },
              ];

              return (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                  {milestones.map((m, i) => (
                    <div
                      key={i}
                      className={`p-2.5 rounded-lg border text-[11px] ${
                        m.warn
                          ? 'bg-[#2E1A1E] border-[#F87171]/45 text-[#F87171]'
                          : m.done
                          ? 'bg-[#193538]/70 border-[#23B4AC]/45 text-[#EDEEEF]'
                          : 'bg-[#101719] border-[#303A3D] text-[#A5A8A9]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-semibold">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            m.warn ? 'bg-[#F87171]' : m.done ? 'bg-[#23B4AC]' : 'bg-[#303A3D]'
                          }`}
                        />
                        <span className="truncate">{m.label}</span>
                      </div>
                      {m.time && (
                        <p className="font-mono text-[9px] text-[#A5A8A9] mt-1 truncate">
                          {formatDateTime(m.time)}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>

          {(complaint.images?.length > 0 ||
            complaint.voiceNote?.url ||
            complaint.resolutionEvidence?.length > 0) && (
            <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-6 space-y-5">
              {complaint.images?.length > 0 && (
                <div>
                  <h2 className="text-xs font-mono uppercase tracking-wider text-[#EDEEEF] flex items-center gap-2 mb-3">
                    <ImageIcon className="w-4 h-4 text-[#23B4AC]" />
                    Submitted Evidence Photos
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {complaint.images.map((img, i) => (
                      <div
                        key={i}
                        className="rounded-lg overflow-hidden border border-[#303A3D] bg-[#101719] flex flex-col"
                      >
                        <a
                          href={getMediaUrl(img.url)}
                          target="_blank"
                          rel="noreferrer"
                          className="block aspect-video overflow-hidden"
                        >
                          <img
                            src={getMediaUrl(img.url)}
                            alt={`Report evidence ${i + 1}`}
                            className="w-full h-full object-cover hover:opacity-90 transition-opacity"
                          />
                        </a>
                        <div className="p-2.5 space-y-1 text-[10px] font-mono text-[#A5A8A9] border-t border-[#303A3D]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#23B4AC] uppercase">
                              {img.captureSource === 'camera' ? 'Live Camera' : 'Evidence'} #{i + 1}
                            </span>
                            {img.capturedAt && (
                              <span className="text-[#EDEEEF] truncate">
                                {formatDateTime(img.capturedAt)}
                              </span>
                            )}
                          </div>
                          {img.gps?.lat !== null &&
                            img.gps?.lat !== undefined &&
                            img.gps?.lng !== null &&
                            img.gps?.lng !== undefined && (
                              <p className="text-[#23B4AC] truncate">
                                GPS: {img.gps.lat}, {img.gps.lng}
                                {img.gps.accuracy ? ` (±${Math.round(img.gps.accuracy)}m)` : ''}
                              </p>
                            )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {complaint.voiceNote?.url && (
                <div>
                  <h2 className="text-xs font-mono uppercase tracking-wider text-[#EDEEEF] flex items-center gap-2 mb-2">
                    <Volume2 className="w-4 h-4 text-[#23B4AC]" />
                    Citizen Voice Recording
                  </h2>
                  <audio controls src={getMediaUrl(complaint.voiceNote.url)} className="w-full max-w-md" />
                </div>
              )}

              {complaint.resolutionEvidence?.length > 0 && (
                <div>
                  <h2 className="text-xs font-mono uppercase tracking-wider text-[#23B4AC] flex items-center gap-2 mb-3">
                    <CheckCircle2 className="w-4 h-4" />
                    Post-Resolution Verification Photos
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {complaint.resolutionEvidence.map((img, i) => (
                      <a
                        key={i}
                        href={getMediaUrl(img.url)}
                        target="_blank"
                        rel="noreferrer"
                        className="block aspect-video rounded-lg overflow-hidden border border-[#23B4AC]/40 bg-[#101719]"
                      >
                        <img
                          src={getMediaUrl(img.url)}
                          alt={`Resolution evidence ${i + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Duplicate Complaint Warnings */}
          {Array.isArray(complaint.potentialDuplicates) &&
            complaint.potentialDuplicates.length > 0 && (
              <div className="bg-[#2C2617]/60 rounded-xl border border-[#C9A146]/45 p-5 space-y-3">
                <div className="flex items-center gap-2 text-[#C9A146]">
                  <Copy className="w-4 h-4 shrink-0" />
                  <h2 className="text-sm font-bold">
                    Potential Duplicate Reports Detected ({complaint.potentialDuplicates.length})
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {complaint.potentialDuplicates.map((dup, idx) => (
                    <div
                      key={dup._id || idx}
                      className="rounded-lg bg-[#101719] border border-[#303A3D] p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-[#C9A146]">
                          {dup.complaintId || 'Nearby Report'}
                        </span>
                        {dup.distanceMeters !== undefined && (
                          <span className="font-mono text-[10px] text-[#A5A8A9]">
                            {dup.distanceMeters}m away
                          </span>
                        )}
                      </div>
                      {dup.title && (
                        <p className="text-[#EDEEEF] truncate">{dup.title}</p>
                      )}
                      {dup.status && <StatusBadge status={dup.status} />}
                    </div>
                  ))}
                </div>
              </div>
            )}

          {/* Citizen Reporter Info (Admin & Staff View) */}
          {isAdminView && complaint.citizenId && (
            <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-5 space-y-3">
              <h2 className="text-sm font-bold text-[#EDEEEF] flex items-center gap-2">
                <User className="w-4 h-4 text-[#23B4AC]" />
                Citizen Reporter Details
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="bg-[#101719] rounded-lg border border-[#303A3D] p-3">
                  <p className="text-[#A5A8A9] font-mono uppercase text-[10px]">Name</p>
                  <p className="text-[#EDEEEF] font-semibold mt-0.5">
                    {complaint.citizenId.name || 'Citizen'}
                  </p>
                </div>
                <div className="bg-[#101719] rounded-lg border border-[#303A3D] p-3">
                  <p className="text-[#A5A8A9] font-mono uppercase text-[10px]">Email</p>
                  <p className="text-[#EDEEEF] font-mono mt-0.5 truncate">
                    {complaint.citizenId.email || '—'}
                  </p>
                </div>
                <div className="bg-[#101719] rounded-lg border border-[#303A3D] p-3">
                  <p className="text-[#A5A8A9] font-mono uppercase text-[10px]">Phone</p>
                  <p className="text-[#EDEEEF] font-mono mt-0.5">
                    {complaint.citizenId.phone || '—'}
                  </p>
                </div>
                <div className="bg-[#101719] rounded-lg border border-[#303A3D] p-3">
                  <p className="text-[#A5A8A9] font-mono uppercase text-[10px]">Ward</p>
                  <p className="text-[#EDEEEF] mt-0.5">
                    {complaint.citizenId.ward || complaint.location?.ward || 'Bhopal'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Complaint Timeline */}
          <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-6 space-y-4">
            <h2 className="text-sm font-bold text-[#EDEEEF] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#23B4AC]" />
              Operations Timeline
            </h2>
            <div className="space-y-4 relative before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-px before:bg-[#303A3D]">
              {timeline.map((act) => (
                <div key={act._id} className="relative pl-8">
                  <span
                    className={`absolute left-0 top-1.5 w-6 h-6 rounded-md border flex items-center justify-center text-[10px] font-bold ${
                      act.isInternal
                        ? 'bg-[#2C2617] border-[#C9A146] text-[#C9A146]'
                        : 'bg-[#193538] border-[#23B4AC] text-[#23B4AC]'
                    }`}
                  >
                    •
                  </span>
                  <div className="bg-[#101719] rounded-lg border border-[#303A3D] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[#EDEEEF]">
                        {act.action}
                        {act.isInternal && (
                          <span className="ml-2 px-2 py-0.5 rounded bg-[#2C2617] text-[#C9A146] font-mono text-[10px] uppercase">
                            Internal
                          </span>
                        )}
                      </p>
                      <span className="text-[11px] font-mono text-[#A5A8A9]">
                        {formatDateTime(act.createdAt)}
                      </span>
                    </div>
                    {act.note && <p className="text-xs text-[#A5A8A9] mt-1">{act.note}</p>}
                    <p className="text-[10px] font-mono text-[#A5A8A9]/80 mt-1.5 uppercase">
                      Actor: {act.actorName} ({act.actorRole})
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {(feedback || canLeaveFeedback) && (
            <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-6 space-y-4">
              <h2 className="text-sm font-bold text-[#EDEEEF]">Citizen Resolution Feedback</h2>
              {feedback ? (
                <div className="p-4 rounded-lg bg-[#101719] border border-[#23B4AC]/40 space-y-2">
                  <div className="flex items-center gap-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-4 h-4 ${
                          i < feedback.rating ? 'fill-[#C9A146] text-[#C9A146]' : 'text-[#303A3D]'
                        }`}
                      />
                    ))}
                    <span className="ml-2 text-xs font-mono font-bold text-[#EDEEEF]">
                      {feedback.rating}/5 Stars
                    </span>
                  </div>
                  {feedback.comment && <p className="text-sm text-[#A5A8A9]">{feedback.comment}</p>}
                </div>
              ) : (
                <form onSubmit={handleSubmitFeedback} className="space-y-4">
                  {fbError && (
                    <p className="text-xs text-[#F87171] bg-[#2E1A1E] p-2.5 rounded-lg">
                      {fbError}
                    </p>
                  )}
                  <div>
                    <label className="block text-xs font-mono uppercase text-[#A5A8A9] mb-1.5">
                      Rate Resolution Quality
                    </label>
                    <div className="flex items-center gap-2">
                      {[1, 2, 3, 4, 5].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setRating(num)}
                          className="p-1.5 rounded-lg hover:bg-[#101719]"
                        >
                          <Star
                            className={`w-6 h-6 ${
                              num <= rating ? 'fill-[#C9A146] text-[#C9A146]' : 'text-[#303A3D]'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Share your feedback on the resolution..."
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#101719] border border-[#303A3D] text-sm text-[#EDEEEF]"
                  />
                  <label className="flex items-center gap-2 text-sm text-[#A5A8A9]">
                    <input
                      type="checkbox"
                      checked={resolvedSatisfactorily}
                      onChange={(e) => setResolvedSatisfactorily(e.target.checked)}
                      className="rounded accent-[#23B4AC]"
                    />
                    Issue was resolved satisfactorily on site
                  </label>
                  <button
                    type="submit"
                    disabled={fbSubmitting}
                    className="px-5 py-2.5 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-sm font-semibold"
                  >
                    {fbSubmitting ? 'Submitting...' : 'Submit Feedback'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>

        {/* Right Info & Map Column */}
        <div className="lg:col-span-4 min-w-0 space-y-6">
          <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-5 space-y-4">
            <h3 className="text-xs font-mono uppercase tracking-wider text-[#A5A8A9]">
              Dispatch & Priority Telemetry
            </h3>

            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-3">
                <Building2 className="w-4 h-4 text-[#23B4AC] mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-[#A5A8A9]">Assigned Division</p>
                  <p className="font-semibold text-[#EDEEEF]">
                    {complaint.departmentId?.name || complaint.assignedDepartmentName || 'Unassigned Admin Queue'}
                  </p>
                  {complaint.assignedAt && (
                    <p className="text-[11px] font-mono text-[#A5A8A9] mt-0.5">
                      Assigned: {formatDateTime(complaint.assignedAt)}
                    </p>
                  )}
                  {complaint.departmentId && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {(() => {
                        const accKey = complaint.departmentAcceptance?.status || 'pending_acceptance';
                        const acc = ACCEPTANCE_META[accKey] || ACCEPTANCE_META.pending_acceptance;
                        return (
                          <span className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${acc.badgeClass}`}>
                            {acc.label}
                          </span>
                        );
                      })()}
                      {complaint.departmentAcceptance?.respondedAt && (
                        <span className="text-[10px] font-mono text-[#A5A8A9]">
                          {formatDateTime(complaint.departmentAcceptance.respondedAt)}
                        </span>
                      )}
                    </div>
                  )}
                  {complaint.departmentAcceptance?.note && (
                    <p className="text-[11px] text-[#A5A8A9] mt-1 italic">
                      “{complaint.departmentAcceptance.note}”
                    </p>
                  )}
                  {complaint.assignmentInstructions && (
                    <p className="text-[11px] text-[#C9A146] mt-1">
                      Instructions: {complaint.assignmentInstructions}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-3">
                <UserCheck className="w-4 h-4 text-[#23B4AC] mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-[#A5A8A9]">Assigned Field Staff</p>
                  <p className="font-semibold text-[#EDEEEF]">
                    {complaint.assignedStaffId?.userId?.name || 'Pending staff assignment'}
                  </p>
                  {complaint.assignedStaffId?.employeeId && (
                    <p className="text-xs font-mono text-[#23B4AC]">
                      {complaint.assignedStaffId.employeeId}
                    </p>
                  )}
                </div>
              </div>

              {complaint.priorityBreakdown && (
                <div className="pt-3 border-t border-[#303A3D] space-y-1.5">
                  <p className="text-xs font-mono font-semibold text-[#C9A146] flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    SCORE: {complaint.priorityScore}/100
                  </p>
                  <div className="text-xs font-mono text-[#A5A8A9] space-y-1">
                    <div className="flex justify-between">
                      <span>User Urgency</span>
                      <span>+{complaint.priorityBreakdown.urgencyPoints}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Nearby Reports</span>
                      <span>+{complaint.priorityBreakdown.nearbyReportsPoints}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Category Weight</span>
                      <span>+{complaint.priorityBreakdown.categoryWeightPoints}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Age Factor</span>
                      <span>+{complaint.priorityBreakdown.agePoints}</span>
                    </div>
                  </div>
                </div>
              )}

              {complaint.aiVerification && (
                <div className="pt-3 border-t border-[#303A3D] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-semibold text-[#EDEEEF] flex items-center gap-1.5">
                      <Bot className="w-3.5 h-3.5 text-[#23B4AC]" />
                      AI Verification
                    </span>
                    <AiStatusBadge status={complaint.aiVerification.status} />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#A5A8A9]">
                    <span>Confidence: {complaint.aiVerification.confidenceScore ?? 0}%</span>
                    <span>
                      {complaint.aiVerification.mode === 'live_ai'
                        ? complaint.aiVerification.provider
                        : 'Demo / Mock'}
                    </span>
                  </div>
                  {complaint.aiVerification.reason && (
                    <p className="text-xs text-[#A5A8A9]">{complaint.aiVerification.reason}</p>
                  )}
                  {complaint.aiVerification.adminReview?.decision &&
                    complaint.aiVerification.adminReview.decision !== 'pending' && (
                      <p className="text-[11px] font-mono text-[#23B4AC] uppercase">
                        Admin Review: {complaint.aiVerification.adminReview.decision.replace('_', ' ')}
                      </p>
                    )}
                </div>
              )}
            </div>
          </div>

          <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-5 space-y-3">
            <h3 className="text-xs font-mono uppercase tracking-wider text-[#EDEEEF] flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#23B4AC]" />
              Pinned Coordinates
            </h3>
            <p className="text-xs text-[#A5A8A9]">
              {complaint.location?.address || complaint.location?.area}
              {complaint.location?.ward ? ` (${complaint.location.ward})` : ''}
            </p>
            {complaint.location?.coordinates?.length === 2 && (
              <>
                <div className="p-2.5 rounded-lg bg-[#101719] border border-[#303A3D] text-[11px] font-mono space-y-1">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#A5A8A9]">LAT / LNG</span>
                    <span className="text-[#23B4AC]">
                      {complaint.location.coordinates[1]}, {complaint.location.coordinates[0]}
                    </span>
                  </div>
                  {complaint.location.accuracy && (
                    <div className="flex justify-between gap-2">
                      <span className="text-[#A5A8A9]">ACCURACY</span>
                      <span className="text-[#EDEEEF]">±{Math.round(complaint.location.accuracy)} m</span>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <span className="text-[#A5A8A9]">SUBMITTED</span>
                    <span className="text-[#EDEEEF]">
                      {formatDateTime(complaint.submittedAt || complaint.createdAt)}
                    </span>
                  </div>
                </div>
                <div className="h-56 sm:h-64 rounded-lg overflow-hidden border border-[#303A3D] bg-slate-200">
                <MapContainer
                  center={[
                    complaint.location.coordinates[1],
                    complaint.location.coordinates[0],
                  ]}
                  zoom={16}
                  zoomControl={true}
                  scrollWheelZoom={true}
                  className="w-full h-full"
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  {complaint.location.accuracy && (
                    <Circle
                      center={[
                        complaint.location.coordinates[1],
                        complaint.location.coordinates[0],
                      ]}
                      radius={Math.min(Math.max(Number(complaint.location.accuracy), 12), 400)}
                      pathOptions={{
                        color: '#2563EB',
                        fillColor: '#3B82F6',
                        fillOpacity: 0.14,
                        weight: 1.5,
                      }}
                    />
                  )}
                  <Marker
                    position={[
                      complaint.location.coordinates[1],
                      complaint.location.coordinates[0],
                    ]}
                    icon={markerIcon}
                  >
                    <Popup>
                      <div className="text-xs space-y-0.5">
                        <p className="font-semibold text-[#23B4AC]">{complaint.complaintId}</p>
                        <p className="text-[#EDEEEF]">{complaint.location?.area}</p>
                      </div>
                    </Popup>
                  </Marker>
                </MapContainer>
                </div>
              </>
            )}
          </div>

          {/* Admin Operations Control Panel */}
          {isAdminView && (
            <div className="bg-[#172124] rounded-xl border border-[#23B4AC]/40 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-mono uppercase tracking-wider text-[#23B4AC] flex items-center gap-1.5 font-semibold">
                  <Sliders className="w-3.5 h-3.5" />
                  Admin Dispatch & Verification Controls
                </h3>
              </div>

              {actionSuccess && (
                <div className="p-2.5 rounded-lg bg-[#193538] border border-[#23B4AC]/45 text-xs text-[#23B4AC]">
                  {actionSuccess}
                </div>
              )}
              {actionError && (
                <div className="p-2.5 rounded-lg bg-[#2B1416] border border-[#F87171]/40 text-xs text-[#F87171]">
                  {actionError}
                </div>
              )}

              {/* Completion Verification Banner for Admin when work_completed */}
              {complaint.status === 'work_completed' && (
                <div className="p-3.5 rounded-lg bg-[#163136] border border-[#38BDF8]/50 space-y-2.5">
                  <p className="text-xs font-bold text-[#38BDF8]">
                    Department Marked Work Completed
                  </p>
                  <p className="text-[11px] text-[#EDEEEF]">
                    {complaint.workProgress?.completionNotes || 'Completion photos submitted for final verification.'}
                  </p>
                  <button
                    type="button"
                    disabled={actionSaving}
                    onClick={handleVerifyCompletion}
                    className="w-full py-2 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-xs font-bold"
                  >
                    {actionSaving ? 'Closing...' : 'Verify Completion & Close Complaint'}
                  </button>
                </div>
              )}

              {/* Dedicated Department Assignment Card */}
              <div className="p-3.5 rounded-lg bg-[#101719] border border-[#303A3D] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono uppercase text-[#23B4AC] font-semibold">
                    {complaint.departmentId ? 'Reassign Department' : 'Assign Department'}
                  </span>
                  {suggestedDept && (
                    <button
                      type="button"
                      onClick={() => setAdminDept(suggestedDept._id)}
                      className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#193538] border border-[#23B4AC]/40 text-[#23B4AC]"
                      title="Auto-suggested based on category"
                    >
                      Suggested: {suggestedDept.code}
                    </button>
                  )}
                </div>
                <select
                  value={adminDept}
                  onChange={(e) => setAdminDept(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#172124] border border-[#303A3D] text-xs text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]"
                >
                  <option value="">Select Responsible Department</option>
                  {departments.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
                <textarea
                  rows={2}
                  value={assignmentInstructions}
                  onChange={(e) => setAssignmentInstructions(e.target.value)}
                  placeholder="Assignment instructions for the department..."
                  className="w-full px-3 py-2 rounded-lg bg-[#172124] border border-[#303A3D] text-xs text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]"
                />
                <button
                  type="button"
                  disabled={actionSaving || !adminDept}
                  onClick={handleAssignDepartment}
                  className="w-full py-2 rounded-lg bg-[#2C4348] hover:bg-[#355056] disabled:opacity-50 text-[#EDEEEF] text-xs font-semibold"
                >
                  {complaint.departmentId ? 'Confirm Department Reassignment' : 'Confirm Department Assignment'}
                </button>
              </div>

              {/* Quick Decision Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={actionSaving}
                  onClick={() => handleAdminQuickAction('approve')}
                  className="px-3 py-2 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Approve
                </button>
                <button
                  type="button"
                  disabled={actionSaving}
                  onClick={() => handleAdminQuickAction('manual_verification')}
                  className="px-3 py-2 rounded-lg bg-[#2C2617] hover:bg-[#3A321E] border border-[#C9A146]/45 text-[#C9A146] text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Manual Review
                </button>
                <button
                  type="button"
                  disabled={actionSaving}
                  onClick={() => {
                    if (!showRejectBox && !rejectionReason.trim()) {
                      setShowRejectBox(true);
                    } else {
                      handleAdminQuickAction('reject');
                    }
                  }}
                  className="px-3 py-2 rounded-lg bg-[#2B1416] hover:bg-[#3C1C1F] border border-[#F87171]/40 text-[#F87171] text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Reject
                </button>
              </div>

              {(showRejectBox || adminStatus === 'rejected') && (
                <div>
                  <label className="block text-[11px] font-mono uppercase text-[#F87171] mb-1">
                    Rejection Reason *
                  </label>
                  <textarea
                    rows={2}
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="Specify why this report is being rejected..."
                    className="w-full px-3 py-2 rounded-lg bg-[#101719] border border-[#F87171]/40 text-xs text-[#EDEEEF] focus:outline-none"
                  />
                </div>
              )}

              <form onSubmit={handleAdminSaveChanges} className="space-y-3 pt-2 border-t border-[#303A3D]">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
                      Complaint Status
                    </label>
                    <select
                      value={adminStatus}
                      onChange={(e) => setAdminStatus(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg bg-[#101719] border border-[#303A3D] text-xs text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]"
                    >
                      {COMPLAINT_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
                      Priority
                    </label>
                    <select
                      value={adminPriority}
                      onChange={(e) => setAdminPriority(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg bg-[#101719] border border-[#303A3D] text-xs text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]"
                    >
                      {PRIORITY_OPTIONS.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
                    Assign Department
                  </label>
                  <select
                    value={adminDept}
                    onChange={(e) => setAdminDept(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#101719] border border-[#303A3D] text-xs text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]"
                  >
                    <option value="">Unassigned Queue</option>
                    {departments.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
                    Assign Field Staff
                  </label>
                  <select
                    value={adminStaff}
                    onChange={(e) => setAdminStaff(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#101719] border border-[#303A3D] text-xs text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]"
                  >
                    <option value="">Pending Staff Assignment</option>
                    {staffList
                      .filter(
                        (s) =>
                          !adminDept ||
                          String(s.departmentId?._id || s.departmentId) === String(adminDept)
                      )
                      .map((s) => (
                        <option key={s._id} value={s._id}>
                          {s.userId?.name || s.employeeId} ({s.designation || 'Officer'})
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
                    Public Citizen Update
                  </label>
                  <textarea
                    rows={2}
                    value={adminRemarks}
                    onChange={(e) => setAdminRemarks(e.target.value)}
                    placeholder="Visible to citizen..."
                    className="w-full px-3 py-2 rounded-lg bg-[#101719] border border-[#303A3D] text-xs text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono uppercase text-[#C9A146] mb-1">
                    Add Internal Admin Note
                  </label>
                  <textarea
                    rows={2}
                    value={internalNote}
                    onChange={(e) => setInternalNote(e.target.value)}
                    placeholder="Internal audit note (hidden from citizen)..."
                    className="w-full px-3 py-2 rounded-lg bg-[#101719] border border-[#C9A146]/35 text-xs text-[#EDEEEF] focus:outline-none focus:border-[#C9A146]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={actionSaving}
                  className="w-full py-2.5 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  {actionSaving ? 'Saving Update...' : 'Save Dispatch & Status'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (inDashboard) {
    return (
      <DashboardLayout
        title={complaint ? `Incident ${complaint.complaintId}` : 'Incident Details'}
        subtitle="Evidence, location coordinates, and municipal resolution timeline"
      >
        {body}
      </DashboardLayout>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#060809]">
      <PublicNavbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {body}
      </main>
      <PublicFooter />
    </div>
  );
}
