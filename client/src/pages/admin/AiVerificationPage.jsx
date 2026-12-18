import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Bot,
  CheckCircle2,
  XCircle,
  MessageSquarePlus,
  Copy,
  AlertTriangle,
  MapPin,
  Eye,
  ShieldCheck,
} from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import LocationPickerMap from '../../components/map/LocationPickerMap';
import AiStatusBadge from '../../components/common/AiStatusBadge';
import StatusBadge from '../../components/common/StatusBadge';
import PriorityBadge from '../../components/common/PriorityBadge';
import Modal from '../../components/common/Modal';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import api, { getErrorMessage } from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { formatDateTime, getMediaUrl } from '../../utils/constants';

const FILTER_TABS = [
  { key: 'all', label: 'All Reports' },
  { key: 'needs_manual_review', label: 'Needs Manual Review' },
  { key: 'ai_verified', label: 'AI Verified' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'duplicates', label: 'Potential Duplicates' },
];

export default function AiVerificationPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [summary, setSummary] = useState({
    totalAiVerified: 0,
    pendingManualReview: 0,
    rejectedByAi: 0,
    potentialDuplicates: 0,
    pendingAdminDecision: 0,
  });
  const [complaints, setComplaints] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [aiStatus, setAiStatus] = useState('all');
  const [loading, setLoading] = useState(true);

  const [reviewModal, setReviewModal] = useState(null); // { complaint, decision }
  const [reviewNote, setReviewNote] = useState('');
  const [selectedDeptId, setSelectedDeptId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState('');

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const [queueRes, deptRes] = await Promise.all([
        api.get('/complaints/ai-verification', { params: { aiStatus } }),
        api.get('/departments'),
      ]);
      setSummary(queueRes.data.summary || {});
      setComplaints(queueRes.data.complaints || []);
      setDepartments(deptRes.data.departments || []);
    } catch {
      setComplaints([]);
    } finally {
      setLoading(false);
    }
  }, [aiStatus]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const openDecisionModal = (complaint, decision) => {
    setReviewModal({ complaint, decision });
    setReviewNote('');
    setSelectedDeptId(complaint.departmentId?._id || complaint.departmentId || '');
    setReviewError('');
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewModal) return;
    setSubmitting(true);
    setReviewError('');

    try {
      await api.patch(`/complaints/${reviewModal.complaint._id}/ai-review`, {
        decision: reviewModal.decision,
        note: reviewNote,
        departmentId: selectedDeptId,
      });
      setReviewModal(null);
      loadQueue();
    } catch (err) {
      setReviewError(getErrorMessage(err, 'Could not record verification decision.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title="AI Complaint Verification"
      subtitle="Audit photo relevance, confidence scores, GPS consistency, and duplicate alerts"
    >
      <div className="space-y-6">
        {/* KPI Telemetry Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-4">
            <p className="text-[11px] font-mono uppercase text-[#23B4AC]">AI Verified</p>
            <p className="text-3xl font-bold text-[#EDEEEF] mt-1">
              {summary.totalAiVerified ?? 0}
            </p>
            <p className="text-[11px] text-[#A5A8A9] mt-1">Image & category aligned</p>
          </div>
          <div className="bg-[#172124] rounded-xl border border-[#C9A146]/45 p-4">
            <p className="text-[11px] font-mono uppercase text-[#C9A146]">
              Pending Manual Verification
            </p>
            <p className="text-3xl font-bold text-[#C9A146] mt-1">
              {summary.pendingManualReview ?? 0}
            </p>
            <p className="text-[11px] text-[#A5A8A9] mt-1">Requires human triage</p>
          </div>
          <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-4">
            <p className="text-[11px] font-mono uppercase text-[#F87171]">Rejected</p>
            <p className="text-3xl font-bold text-[#F87171] mt-1">
              {summary.rejectedByAi ?? 0}
            </p>
            <p className="text-[11px] text-[#A5A8A9] mt-1">Irrelevant / invalid</p>
          </div>
          <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-4">
            <p className="text-[11px] font-mono uppercase text-[#C9A146]">
              Potential Duplicates
            </p>
            <p className="text-3xl font-bold text-[#EDEEEF] mt-1">
              {summary.potentialDuplicates ?? 0}
            </p>
            <p className="text-[11px] text-[#A5A8A9] mt-1">Nearby GPS / text / image matches</p>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap gap-1.5 bg-[#101719] p-1.5 rounded-xl border border-[#303A3D] w-full sm:w-fit max-w-full">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setAiStatus(tab.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                aiStatus === tab.key
                  ? 'bg-[#23B4AC] text-[#060809]'
                  : 'text-[#A5A8A9] hover:text-[#EDEEEF] hover:bg-[#172124]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingSpinner label="Loading AI verification queue..." />
        ) : complaints.length === 0 ? (
          <EmptyState
            icon={Bot}
            title="No complaints in this verification filter"
            description="Switch filter tabs above to inspect other verified, pending, or duplicate reports."
          />
        ) : (
          <div className="space-y-5">
            {complaints.map((c) => {
              const ai = c.aiVerification || {};
              const locVer = c.locationVerification || {};
              const coords = c.location?.coordinates || [];
              const hasCoords = coords.length === 2;
              const adminDecision = ai.adminReview?.decision || 'pending';

              return (
                <div
                  key={c._id}
                  className="bg-[#172124] rounded-xl border border-[#303A3D] p-5 space-y-5"
                >
                  {/* Header Row */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[#303A3D]">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#23B4AC]">
                          {c.complaintId}
                        </span>
                        <AiStatusBadge status={ai.status} />
                        <span className="px-2 py-0.5 rounded bg-[#101719] border border-[#303A3D] font-mono text-[11px] text-[#EDEEEF]">
                          Confidence: {ai.confidenceScore ?? 0}%
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase border ${
                            ai.mode === 'live_ai'
                              ? 'bg-[#193538] border-[#23B4AC]/40 text-[#23B4AC]'
                              : 'bg-[#2C2617] border-[#C9A146]/40 text-[#C9A146]'
                          }`}
                        >
                          {ai.mode === 'live_ai' ? `LIVE AI (${ai.provider})` : 'DEMO / MOCK MODE'}
                        </span>
                        <PriorityBadge priority={c.priority} />
                        <StatusBadge status={c.status} />
                      </div>
                      <h3 className="text-base font-bold text-[#EDEEEF]">{c.title}</h3>
                      <p className="text-xs text-[#A5A8A9]">
                        {c.category} • Reported by {c.citizenId?.name || 'Citizen'} •{' '}
                        {formatDateTime(c.createdAt)} •{' '}
                        {c.departmentId?.name || 'Awaiting Admin Dispatch'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => openDecisionModal(c, 'approved')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-xs font-semibold"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => openDecisionModal(c, 'info_requested')}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2C2617] border border-[#C9A146]/50 text-[#C9A146] hover:bg-[#3A311D] text-xs font-semibold"
                          >
                            <MessageSquarePlus className="w-3.5 h-3.5" />
                            Request Info
                          </button>
                          <button
                            type="button"
                            onClick={() => openDecisionModal(c, 'rejected')}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2E1A1E] border border-[#F87171]/40 text-[#F87171] hover:bg-[#3F2228] text-xs font-semibold"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        </>
                      )}
                      <Link
                        to={`/admin/complaints/${c.complaintId}`}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#101719] border border-[#303A3D] hover:border-[#23B4AC] text-xs font-semibold text-[#EDEEEF]"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Details
                      </Link>
                    </div>
                  </div>

                  {/* Body Grid: AI Reason + Photo + Light Map */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    <div className="lg:col-span-5 min-w-0 space-y-3">
                      <div className="p-3.5 rounded-lg bg-[#101719] border border-[#303A3D] space-y-2">
                        <p className="text-[11px] font-mono uppercase text-[#23B4AC] flex items-center gap-1.5">
                          <Bot className="w-3.5 h-3.5" />
                          AI Verification Analysis
                        </p>
                        <p className="text-xs text-[#EDEEEF]">
                          {ai.reason || 'No analysis summary recorded.'}
                        </p>
                        {ai.qualityFlags?.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {ai.qualityFlags.map((flag) => (
                              <span
                                key={flag}
                                className="px-2 py-0.5 rounded bg-[#2E1A1E] border border-[#F87171]/40 text-[#F87171] font-mono text-[10px] uppercase"
                              >
                                {flag.replace(/_/g, ' ')}
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="pt-2 border-t border-[#303A3D]/60 flex items-center justify-between text-[11px] font-mono text-[#A5A8A9]">
                          <span>
                            Admin Decision:{' '}
                            <strong className="text-[#EDEEEF] uppercase">
                              {adminDecision.replace('_', ' ')}
                            </strong>
                          </span>
                          {ai.analyzedAt && <span>{formatDateTime(ai.analyzedAt)}</span>}
                        </div>
                      </div>

                      <div className="p-3.5 rounded-lg bg-[#101719] border border-[#303A3D] space-y-1">
                        <p className="text-[11px] font-mono uppercase text-[#A5A8A9] flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#23B4AC]" />
                          GPS Location Verification
                        </p>
                        <p className="text-xs text-[#EDEEEF]">
                          {locVer.message ||
                            `Location logged at ${c.location?.area || 'Bhopal'}.`}
                        </p>
                        <p className="text-[10px] text-[#A5A8A9]">
                          Note: GPS confirms device position at submission, not physical truth of
                          the issue.
                        </p>
                      </div>

                      {c.isPotentialDuplicate && c.potentialDuplicates?.length > 0 && (
                        <div className="p-3.5 rounded-lg bg-[#2C2617]/70 border border-[#C9A146]/50 space-y-2">
                          <p className="text-[11px] font-mono font-bold uppercase text-[#C9A146] flex items-center gap-1.5">
                            <Copy className="w-3.5 h-3.5" />
                            Potential Duplicate Matches ({c.potentialDuplicates.length})
                          </p>
                          <div className="space-y-1.5">
                            {c.potentialDuplicates.map((dup, idx) => (
                              <Link
                                key={idx}
                                to={`/admin/complaints/${dup.complaintId}`}
                                className="block p-2 rounded bg-[#101719] border border-[#303A3D] hover:border-[#C9A146] text-xs"
                              >
                                <span className="font-mono font-bold text-[#23B4AC] mr-2">
                                  {dup.complaintId}
                                </span>
                                <span className="text-[#EDEEEF]">{dup.title}</span>
                                <p className="text-[10px] font-mono text-[#C9A146] mt-0.5">
                                  {dup.matchReason || `${dup.distanceMeters}m away`}
                                </p>
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Complaint Image(s) */}
                    <div className="lg:col-span-3 min-w-0 space-y-2">
                      <p className="text-[11px] font-mono uppercase text-[#A5A8A9]">
                        Captured Photo(s) ({c.images?.length || 0})
                      </p>
                      {c.images?.length > 0 ? (
                        <div className="space-y-2">
                          {c.images.slice(0, 2).map((img, i) => (
                            <a
                              key={i}
                              href={getMediaUrl(img.url)}
                              target="_blank"
                              rel="noreferrer"
                              className="block rounded-lg overflow-hidden border border-[#303A3D] bg-[#101719]"
                            >
                              <img
                                src={getMediaUrl(img.url)}
                                alt={`Verification ${c.complaintId} #${i + 1}`}
                                className="w-full h-36 object-cover"
                              />
                              <div className="p-2 text-[10px] font-mono text-[#A5A8A9] flex justify-between">
                                <span className="text-[#23B4AC]">
                                  {img.captureSource === 'camera' ? 'LIVE CAM' : 'PHOTO'}
                                </span>
                                {img.capturedAt && <span>{formatDateTime(img.capturedAt)}</span>}
                              </div>
                            </a>
                          ))}
                        </div>
                      ) : (
                        <div className="h-36 rounded-lg border border-dashed border-[#303A3D] bg-[#101719] flex items-center justify-center text-xs text-[#A5A8A9] p-4 text-center">
                          No photo evidence attached
                        </div>
                      )}
                    </div>

                    {/* Normal Light Map Preview */}
                    <div className="lg:col-span-4 min-w-0 space-y-2">
                      <p className="text-[11px] font-mono uppercase text-[#A5A8A9] flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#23B4AC]" />
                        GPS Map Location ({c.location?.area})
                      </p>
                      {hasCoords ? (
                        <LocationPickerMap
                          lat={coords[1]}
                          lng={coords[0]}
                          gpsLat={coords[1]}
                          gpsLng={coords[0]}
                          accuracy={c.location?.accuracy}
                          readOnly={true}
                          heightClass="min-h-[220px] h-[220px] sm:min-h-[200px] sm:h-[200px]"
                        />
                      ) : (
                        <div className="h-[200px] rounded-lg border border-[#303A3D] bg-[#101719] flex items-center justify-center text-xs text-[#A5A8A9]">
                          No coordinates recorded
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Admin Decision Modal */}
      <Modal
        open={Boolean(reviewModal)}
        onClose={() => setReviewModal(null)}
        title={
          reviewModal?.decision === 'approved'
            ? `Approve & Dispatch ${reviewModal?.complaint?.complaintId}`
            : reviewModal?.decision === 'rejected'
            ? `Reject ${reviewModal?.complaint?.complaintId}`
            : `Request Additional Info — ${reviewModal?.complaint?.complaintId}`
        }
        size="md"
      >
        <form onSubmit={handleReviewSubmit} className="space-y-4">
          {reviewError && (
            <div className="p-3 rounded-lg bg-[#2E1A1E] border border-[#F87171]/40 text-[#F87171] text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              {reviewError}
            </div>
          )}

          {reviewModal?.decision === 'approved' && (
            <div>
              <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1.5">
                Assign Department (leave auto to use Smart Routing)
              </label>
              <select
                value={selectedDeptId}
                onChange={(e) => setSelectedDeptId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg bg-[#101719] border border-[#303A3D] text-sm text-[#EDEEEF]"
              >
                <option value="">Auto-route based on category & locality</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1.5">
              {reviewModal?.decision === 'rejected'
                ? 'Rejection Reason *'
                : reviewModal?.decision === 'info_requested'
                ? 'Message / Requested Details for Citizen *'
                : 'Verification Note (Optional)'}
            </label>
            <textarea
              rows={3}
              required={reviewModal?.decision !== 'approved'}
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              placeholder={
                reviewModal?.decision === 'info_requested'
                  ? 'e.g., Please capture a clearer photo showing the surrounding street landmark.'
                  : 'Enter administrative verification notes...'
              }
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#101719] border border-[#303A3D] text-sm text-[#EDEEEF]"
            />
          </div>

          <div className="pt-3 border-t border-[#303A3D] flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setReviewModal(null)}
              className="px-4 py-2 rounded-lg border border-[#303A3D] text-sm font-medium text-[#A5A8A9]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`px-5 py-2 rounded-lg text-sm font-semibold ${
                reviewModal?.decision === 'rejected'
                  ? 'bg-[#F87171] text-[#060809]'
                  : reviewModal?.decision === 'info_requested'
                  ? 'bg-[#C9A146] text-[#060809]'
                  : 'bg-[#23B4AC] text-[#060809]'
              }`}
            >
              {submitting ? 'Saving...' : 'Confirm Decision'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
