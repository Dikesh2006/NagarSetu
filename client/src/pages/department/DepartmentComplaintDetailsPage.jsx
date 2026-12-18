import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Camera,
  RotateCcw,
  CheckCircle2,
  MapPin,
  Clock,
  Wrench,
  XCircle,
  AlertCircle,
  Image as ImageIcon,
  ShieldCheck,
  User,
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, Circle, Popup } from 'react-leaflet';
import L from 'leaflet';
import DashboardLayout from '../../components/layout/DashboardLayout';
import StatusBadge from '../../components/common/StatusBadge';
import PriorityBadge from '../../components/common/PriorityBadge';
import AiStatusBadge from '../../components/common/AiStatusBadge';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import api, { getErrorMessage } from '../../api/axios';
import {
  ACCEPTANCE_META,
  formatDateTime,
  getMediaUrl,
} from '../../utils/constants';

const markerIcon = L.divIcon({
  className: 'dept-detail-pin',
  html: `<div style="width:26px;height:26px;border-radius:9999px;background:#0D9488;border:3px solid #FFFFFF;box-shadow:0 2px 10px rgba(15,23,42,0.45);display:flex;align-items:center;justify-content:center;"><div style="width:7px;height:7px;border-radius:9999px;background:#FFFFFF;"></div></div>`,
  iconSize: [26, 26],
  iconAnchor: [13, 13],
});

export default function DepartmentComplaintDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [complaint, setComplaint] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Department Actions state
  const [acceptNote, setAcceptNote] = useState('');
  const [returnReason, setReturnReason] = useState('');
  const [showReturnBox, setShowReturnBox] = useState(false);
  const [progressNote, setProgressNote] = useState('');
  const [completionNotes, setCompletionNotes] = useState('');

  // Camera capture state for completion evidence (Camera only - no file picker)
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [pendingShot, setPendingShot] = useState(null);
  const [evidenceShots, setEvidenceShots] = useState([]);

  const [saving, setSaving] = useState(false);
  const [actionSuccess, setActionSuccess] = useState('');
  const [actionError, setActionError] = useState('');

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpen(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  useEffect(() => {
    if (cameraOpen && !pendingShot && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraOpen, pendingShot]);

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/complaints/${id}`);
      setComplaint(data.complaint);
      setTimeline(data.timeline || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load complaint dossier.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const openCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Live camera API is unavailable on this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setPendingShot(null);
      setCameraOpen(true);
    } catch (err) {
      setCameraError(
        err?.name === 'NotAllowedError'
          ? 'Camera permission denied. Enable camera access to capture completion evidence.'
          : 'Could not start device camera.'
      );
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const previewUrl = URL.createObjectURL(blob);
        const capturedAt = new Date().toISOString();

        const attachShot = (gps = { lat: null, lng: null, accuracy: null }) => {
          setPendingShot({ blob, previewUrl, capturedAt, gps });
        };

        if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            (pos) =>
              attachShot({
                lat: Number(pos.coords.latitude.toFixed(6)),
                lng: Number(pos.coords.longitude.toFixed(6)),
                accuracy: pos.coords.accuracy ? Math.round(pos.coords.accuracy) : null,
              }),
            () => attachShot(),
            { enableHighAccuracy: true, timeout: 4000 }
          );
        } else {
          attachShot();
        }
      },
      'image/jpeg',
      0.88
    );
  };

  const confirmShot = () => {
    if (!pendingShot) return;
    setEvidenceShots((prev) => [...prev, pendingShot].slice(0, 4));
    setPendingShot(null);
    stopCamera();
  };

  const retakeShot = () => {
    if (pendingShot?.previewUrl) URL.revokeObjectURL(pendingShot.previewUrl);
    setPendingShot(null);
  };

  const removeShot = (idx) => {
    setEvidenceShots((prev) => {
      const removed = prev[idx];
      if (removed?.previewUrl) URL.revokeObjectURL(removed.previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleAction = async (actionType) => {
    if (!complaint) return;
    setActionError('');
    setActionSuccess('');

    if (actionType === 'return' && !returnReason.trim()) {
      setActionError('Please enter a clear reason for returning this complaint to Admin.');
      return;
    }
    if (actionType === 'progress' && !progressNote.trim()) {
      setActionError('Please enter a field progress note before updating.');
      return;
    }
    if (actionType === 'complete') {
      if (evidenceShots.length === 0 && (complaint.resolutionEvidence || []).length === 0) {
        setActionError('Capture at least one completion evidence photo using your camera.');
        return;
      }
    }

    setSaving(true);
    try {
      if (actionType === 'complete') {
        const fd = new FormData();
        fd.append('action', 'complete');
        fd.append('note', completionNotes.trim() || 'Field work completed and verified.');
        const metadata = evidenceShots.map((s) => ({
          capturedAt: s.capturedAt,
          lat: s.gps?.lat ?? null,
          lng: s.gps?.lng ?? null,
          accuracy: s.gps?.accuracy ?? null,
        }));
        fd.append('photoMetadata', JSON.stringify(metadata));
        evidenceShots.forEach((s, i) => {
          fd.append('resolutionImages', s.blob, `completion-${Date.now()}-${i}.jpg`);
        });
        await api.patch(`/complaints/${complaint._id}/department-action`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        evidenceShots.forEach((s) => {
          if (s.previewUrl) URL.revokeObjectURL(s.previewUrl);
        });
        setEvidenceShots([]);
        setCompletionNotes('');
        setActionSuccess('Work marked as completed & completion evidence submitted for Admin review.');
      } else {
        const payload =
          actionType === 'accept'
            ? { action: 'accept', note: acceptNote.trim() }
            : actionType === 'return'
            ? { action: 'return', note: returnReason.trim() }
            : { action: 'progress', note: progressNote.trim() };

        await api.patch(`/complaints/${complaint._id}/department-action`, payload);
        if (actionType === 'accept') {
          setAcceptNote('');
          setActionSuccess('Assignment accepted and status moved to In Progress.');
        } else if (actionType === 'return') {
          setReturnReason('');
          setShowReturnBox(false);
          setActionSuccess('Complaint returned to Municipal Admin for reassignment.');
        } else {
          setProgressNote('');
          setActionSuccess('Work progress update logged and shared with citizen & Admin.');
        }
      }
      await loadDetails();
    } catch (err) {
      setActionError(getErrorMessage(err, 'Failed to update department action.'));
    } finally {
      setSaving(false);
    }
  };

  const accStatus = complaint?.departmentAcceptance?.status || 'pending_acceptance';
  const accMeta = ACCEPTANCE_META[accStatus] || ACCEPTANCE_META.pending_acceptance;
  const isClosed = ['resolved', 'rejected'].includes(complaint?.status);
  const isWorkCompleted = complaint?.status === 'work_completed';

  return (
    <DashboardLayout
      title={complaint ? `Department Task ${complaint.complaintId}` : 'Department Task Dossier'}
      subtitle="Accept assigned complaint, inspect GPS site, update field work, and submit live camera completion evidence"
    >
      {loading ? (
        <LoadingSpinner fullPage label="Loading department assignment..." />
      ) : error || !complaint ? (
        <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-8 text-center space-y-4">
          <p className="text-[#F87171] font-semibold">{error || 'Complaint not accessible.'}</p>
          <button
            type="button"
            onClick={() => navigate('/department/complaints')}
            className="px-4 py-2 rounded-lg bg-[#23B4AC] text-[#060809] text-sm font-semibold"
          >
            Back to Assigned Queue
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => navigate('/department/complaints')}
              className="inline-flex items-center gap-1.5 text-xs font-mono uppercase text-[#A5A8A9] hover:text-[#EDEEEF]"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Department Queue
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded bg-[#101719] border border-[#23B4AC]/40 font-mono text-xs font-bold text-[#23B4AC]">
                {complaint.complaintId}
              </span>
              <PriorityBadge priority={complaint.priority} />
              <span className={`inline-flex px-2.5 py-0.5 rounded border text-xs font-medium ${accMeta.badgeClass}`}>
                {accMeta.label}
              </span>
              <StatusBadge status={complaint.status} />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Details, Citizen Photos, Progress History, Timeline */}
            <div className="lg:col-span-7 min-w-0 space-y-6">
              <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-6 space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#A5A8A9]">
                  <span className="px-2.5 py-0.5 rounded bg-[#101719] border border-[#303A3D] text-[#EDEEEF] font-medium">
                    {complaint.category}
                  </span>
                  <span>•</span>
                  <span>{complaint.subcategory}</span>
                  <span>•</span>
                  <span className="font-mono">Reported: {formatDateTime(complaint.createdAt)}</span>
                </div>
                <h2 className="text-xl font-bold text-[#EDEEEF]">{complaint.title}</h2>
                <p className="text-sm text-[#A5A8A9] leading-relaxed whitespace-pre-line">
                  {complaint.description}
                </p>

                {complaint.assignmentInstructions && (
                  <div className="rounded-lg bg-[#2C2617]/70 border border-[#C9A146]/45 p-3.5 space-y-1">
                    <p className="text-[11px] font-mono uppercase text-[#C9A146] font-semibold">
                      Admin Assignment Instructions
                    </p>
                    <p className="text-xs text-[#EDEEEF]">{complaint.assignmentInstructions}</p>
                    {complaint.assignedAt && (
                      <p className="text-[10px] font-mono text-[#A5A8A9]">
                        Assigned {formatDateTime(complaint.assignedAt)}
                        {complaint.assignedByAdminId?.name ? ` by ${complaint.assignedByAdminId.name}` : ''}
                      </p>
                    )}
                  </div>
                )}

                {complaint.citizenId && (
                  <div className="pt-2 border-t border-[#303A3D] flex flex-wrap items-center gap-4 text-xs text-[#A5A8A9]">
                    <span className="inline-flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-[#23B4AC]" />
                      Citizen: <strong className="text-[#EDEEEF]">{complaint.citizenId.name}</strong>
                    </span>
                    {complaint.citizenId.phone && (
                      <span className="font-mono">{complaint.citizenId.phone}</span>
                    )}
                  </div>
                )}
              </div>

              {/* Evidence Photos */}
              <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-6 space-y-4">
                <h3 className="text-sm font-bold text-[#EDEEEF] flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-[#23B4AC]" />
                  Citizen Submitted Site Photos ({complaint.images?.length || 0})
                </h3>
                {complaint.images?.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {complaint.images.map((img, i) => (
                      <a
                        key={i}
                        href={getMediaUrl(img.url)}
                        target="_blank"
                        rel="noreferrer"
                        className="group relative aspect-video rounded-lg overflow-hidden border border-[#303A3D] bg-[#101719]"
                      >
                        <img
                          src={getMediaUrl(img.url)}
                          alt={`Evidence ${i + 1}`}
                          className="w-full h-full object-cover"
                        />
                        {(img.capturedAt || img.gps?.lat) && (
                          <div className="px-2.5 py-1.5 bg-[#060809]/85 text-[10px] font-mono text-[#A5A8A9] flex justify-between">
                            <span>{img.capturedAt ? formatDateTime(img.capturedAt) : 'Live capture'}</span>
                            {img.gps?.lat && <span>GPS: {img.gps.lat}, {img.gps.lng}</span>}
                          </div>
                        )}
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#A5A8A9]">No citizen photos attached.</p>
                )}

                {complaint.resolutionEvidence?.length > 0 && (
                  <div className="pt-4 border-t border-[#303A3D] space-y-3">
                    <h4 className="text-xs font-mono uppercase text-[#23B4AC] font-semibold flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      Submitted Completion Evidence ({complaint.resolutionEvidence.length})
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {complaint.resolutionEvidence.map((img, i) => (
                        <a
                          key={i}
                          href={getMediaUrl(img.url)}
                          target="_blank"
                          rel="noreferrer"
                          className="block aspect-video rounded-lg overflow-hidden border border-[#23B4AC]/45 bg-[#101719]"
                        >
                          <img
                            src={getMediaUrl(img.url)}
                            alt={`Completion ${i + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Work Progress History & Operations Timeline */}
              <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-6 space-y-4">
                <h3 className="text-sm font-bold text-[#EDEEEF] flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#23B4AC]" />
                  Work Progress &amp; Activity History
                </h3>
                <div className="space-y-3">
                  {timeline.map((act) => (
                    <div
                      key={act._id}
                      className="rounded-lg bg-[#101719] border border-[#303A3D] p-3.5 text-xs space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#EDEEEF]">{act.action}</span>
                        <span className="font-mono text-[11px] text-[#A5A8A9]">
                          {formatDateTime(act.createdAt)}
                        </span>
                      </div>
                      {act.note && <p className="text-[#A5A8A9]">{act.note}</p>}
                      <p className="text-[10px] font-mono uppercase text-[#A5A8A9]/75">
                        {act.actorName} ({act.actorRole})
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column: Normal Map + AI Summary + Department Execution Controls */}
            <div className="lg:col-span-5 min-w-0 space-y-6">
              {/* Normal Light-Colored OpenStreetMap */}
              <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-5 space-y-3">
                <h3 className="text-xs font-mono uppercase tracking-wider text-[#A5A8A9] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#23B4AC]" />
                  Site GPS Location ({complaint.location?.area || 'Bhopal'})
                </h3>
                <p className="text-xs text-[#EDEEEF]">{complaint.location?.address}</p>
                {complaint.location?.coordinates?.length === 2 && (
                  <>
                    <p className="text-[11px] font-mono text-[#23B4AC]">
                      {complaint.location.coordinates[1].toFixed(5)},{' '}
                      {complaint.location.coordinates[0].toFixed(5)}
                      {complaint.location.accuracy ? ` (±${complaint.location.accuracy}m)` : ''}
                    </p>
                    <div className="h-64 w-full rounded-lg overflow-hidden border border-[#303A3D]">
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
                              <p className="font-semibold text-[#0F766E]">{complaint.complaintId}</p>
                              <p>{complaint.location?.area}</p>
                            </div>
                          </Popup>
                        </Marker>
                      </MapContainer>
                    </div>
                  </>
                )}

                {complaint.aiVerification && (
                  <div className="pt-3 border-t border-[#303A3D] flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#A5A8A9]">AI Verification:</span>
                    <AiStatusBadge status={complaint.aiVerification.status} />
                  </div>
                )}
              </div>

              {/* Department Work & Completion Actions */}
              <div className="bg-[#172124] rounded-xl border border-[#23B4AC]/45 p-5 space-y-4">
                <h3 className="text-xs font-mono uppercase tracking-wider text-[#23B4AC] font-semibold flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5" />
                  Department Execution &amp; Completion
                </h3>

                {actionSuccess && (
                  <div className="p-3 rounded-lg bg-[#193538] border border-[#23B4AC]/45 text-xs text-[#23B4AC] flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{actionSuccess}</span>
                  </div>
                )}
                {actionError && (
                  <div className="p-3 rounded-lg bg-[#2E1A1E] border border-[#F87171]/40 text-xs text-[#F87171] flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{actionError}</span>
                  </div>
                )}

                {isClosed ? (
                  <div className="p-3.5 rounded-lg bg-[#101719] border border-[#303A3D] text-xs text-[#A5A8A9] flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#23B4AC] shrink-0" />
                    <span>
                      This complaint is {complaint.status.toUpperCase()}
                      {complaint.resolvedAt ? ` on ${formatDateTime(complaint.resolvedAt)}` : ''}.
                    </span>
                  </div>
                ) : isWorkCompleted ? (
                  <div className="p-3.5 rounded-lg bg-[#163136] border border-[#38BDF8]/40 text-xs text-[#EDEEEF] space-y-1">
                    <p className="font-semibold text-[#38BDF8]">
                      Completion Evidence Submitted — Pending Admin Verification
                    </p>
                    <p className="text-[#A5A8A9]">
                      Submitted {formatDateTime(complaint.workProgress?.completedAt)}. Municipal Admin will verify completion and close the complaint.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Step A: Accept or Return if Pending Acceptance */}
                    {accStatus === 'pending_acceptance' && (
                      <div className="p-4 rounded-lg bg-[#101719] border border-[#C9A146]/40 space-y-3">
                        <p className="text-xs font-semibold text-[#C9A146]">
                          Step 1: Confirm Division Acceptance
                        </p>
                        <input
                          type="text"
                          value={acceptNote}
                          onChange={(e) => setAcceptNote(e.target.value)}
                          placeholder="Optional acknowledgement / crew dispatch note..."
                          className="w-full px-3 py-2 rounded-lg bg-[#172124] border border-[#303A3D] text-xs text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleAction('accept')}
                            className="px-3 py-2.5 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-xs font-semibold flex items-center justify-center gap-1.5"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Accept Complaint
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => setShowReturnBox((s) => !s)}
                            className="px-3 py-2.5 rounded-lg bg-[#2E1A1E] hover:bg-[#3F2329] border border-[#F87171]/40 text-[#F87171] text-xs font-semibold flex items-center justify-center gap-1.5"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Return to Admin
                          </button>
                        </div>

                        {showReturnBox && (
                          <div className="pt-2 space-y-2 border-t border-[#303A3D]">
                            <textarea
                              rows={2}
                              value={returnReason}
                              onChange={(e) => setReturnReason(e.target.value)}
                              placeholder="Reason this complaint belongs to another division..."
                              className="w-full px-3 py-2 rounded-lg bg-[#172124] border border-[#F87171]/40 text-xs text-[#EDEEEF]"
                            />
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => handleAction('return')}
                              className="w-full py-2 rounded-lg bg-[#F87171] text-[#060809] text-xs font-semibold"
                            >
                              Confirm Return Assignment
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Step B: Update Work Progress */}
                    <div className="p-4 rounded-lg bg-[#101719] border border-[#303A3D] space-y-2.5">
                      <label className="block text-xs font-semibold text-[#EDEEEF]">
                        Update Field Work Progress Note
                      </label>
                      <textarea
                        rows={2}
                        value={progressNote}
                        onChange={(e) => setProgressNote(e.target.value)}
                        placeholder="E.g. Site inspected, materials procured, repair crew working on site..."
                        className="w-full px-3 py-2 rounded-lg bg-[#172124] border border-[#303A3D] text-xs text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]"
                      />
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleAction('progress')}
                        className="w-full py-2 rounded-lg bg-[#2C4348] hover:bg-[#355056] text-[#EDEEEF] text-xs font-semibold"
                      >
                        {saving ? 'Updating...' : 'Post Work Progress Update'}
                      </button>
                    </div>

                    {/* Step C: Capture Completion Evidence (Camera Only) & Mark Work Completed */}
                    <div className="p-4 rounded-lg bg-[#101719] border border-[#23B4AC]/35 space-y-3">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold text-[#23B4AC]">
                          Completion Evidence (Live Camera Only)
                        </p>
                        <span className="font-mono text-[10px] text-[#A5A8A9]">
                          {evidenceShots.length}/4 captured
                        </span>
                      </div>

                      {cameraError && (
                        <p className="text-xs text-[#F87171] bg-[#2E1A1E] border border-[#F87171]/35 p-2.5 rounded-lg">
                          {cameraError}
                        </p>
                      )}

                      {!cameraOpen && !pendingShot && (
                        <button
                          type="button"
                          onClick={openCamera}
                          className="w-full py-2.5 rounded-lg border border-[#23B4AC]/60 bg-[#193538] hover:bg-[#214549] text-[#23B4AC] text-xs font-semibold flex items-center justify-center gap-2"
                        >
                          <Camera className="w-4 h-4" />
                          Open Camera for Completion Photo
                        </button>
                      )}

                      {cameraOpen && !pendingShot && (
                        <div className="space-y-2.5">
                          <div className="aspect-video rounded-lg overflow-hidden bg-black border border-[#303A3D]">
                            <video
                              ref={videoRef}
                              autoPlay
                              playsInline
                              muted
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={capturePhoto}
                              className="py-2 rounded-lg bg-[#23B4AC] text-[#060809] text-xs font-semibold"
                            >
                              Capture Photo
                            </button>
                            <button
                              type="button"
                              onClick={stopCamera}
                              className="py-2 rounded-lg bg-[#172124] border border-[#303A3D] text-[#A5A8A9] text-xs font-semibold"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}

                      {pendingShot && (
                        <div className="space-y-2.5">
                          <img
                            src={pendingShot.previewUrl}
                            alt="Captured completion preview"
                            className="w-full aspect-video object-cover rounded-lg border border-[#23B4AC]/50"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={confirmShot}
                              className="py-2 rounded-lg bg-[#23B4AC] text-[#060809] text-xs font-semibold"
                            >
                              Confirm Photo
                            </button>
                            <button
                              type="button"
                              onClick={retakeShot}
                              className="py-2 rounded-lg bg-[#172124] border border-[#303A3D] text-[#A5A8A9] text-xs font-semibold flex items-center justify-center gap-1"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Retake
                            </button>
                          </div>
                        </div>
                      )}

                      <canvas ref={canvasRef} className="hidden" />

                      {evidenceShots.length > 0 && (
                        <div className="grid grid-cols-2 gap-2">
                          {evidenceShots.map((s, idx) => (
                            <div
                              key={idx}
                              className="relative rounded-lg overflow-hidden border border-[#23B4AC]/45 bg-[#172124]"
                            >
                              <img
                                src={s.previewUrl}
                                alt={`Evidence shot ${idx + 1}`}
                                className="w-full h-20 object-cover"
                              />
                              <button
                                type="button"
                                onClick={() => removeShot(idx)}
                                className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-[#060809]/85 text-[10px] text-[#F87171]"
                              >
                                Remove
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <textarea
                        rows={2}
                        value={completionNotes}
                        onChange={(e) => setCompletionNotes(e.target.value)}
                        placeholder="Final completion summary for Admin verification..."
                        className="w-full px-3 py-2 rounded-lg bg-[#172124] border border-[#303A3D] text-xs text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]"
                      />

                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleAction('complete')}
                        className="w-full py-2.5 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] disabled:opacity-50 text-[#060809] text-xs font-bold"
                      >
                        {saving ? 'Submitting Completion...' : 'Mark Work Completed & Submit Evidence'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
