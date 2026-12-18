import { useState, useRef, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Camera,
  RotateCcw,
  Check,
  X,
  Mic,
  Square,
  MapPin,
  Crosshair,
  Sparkles,
  AlertTriangle,
  Send,
  FileCheck,
  Clock,
  RefreshCw,
  VideoOff,
  Bot,
  ShieldCheck,
} from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import LocationPickerMap from '../../components/map/LocationPickerMap';
import StatusBadge from '../../components/common/StatusBadge';
import PriorityBadge from '../../components/common/PriorityBadge';
import AiStatusBadge from '../../components/common/AiStatusBadge';
import api, { getErrorMessage } from '../../api/axios';
import { CATEGORIES, BHOPAL_AREAS, formatDateTime } from '../../utils/constants';

const STEPS = [
  { id: 1, title: 'Issue Details' },
  { id: 2, title: 'Live Camera' },
  { id: 3, title: 'GPS & Map' },
  { id: 4, title: 'Review & Submit' },
];

export default function ReportIssuePage() {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: CATEGORIES[0].name,
    subcategory: CATEGORIES[0].subcategories[0],
    urgency: 'medium',
    lat: null,
    lng: null,
    accuracy: null,
    area: 'MP Nagar',
    ward: '',
    address: '',
  });

  // Rule-based category suggestion
  const [suggestion, setSuggestion] = useState(null);
  const [suggestLoading, setSuggestLoading] = useState(false);

  // Camera-only state (No file/gallery upload allowed)
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [cameraStarting, setCameraStarting] = useState(false);
  const [pendingShot, setPendingShot] = useState(null); // { blob, previewUrl, capturedAt, gps }
  const [capturedPhotos, setCapturedPhotos] = useState([]); // [{ blob, previewUrl, capturedAt, lat, lng, accuracy }]
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  // Automatic GPS state (never faked)
  const [detectedGps, setDetectedGps] = useState(null); // { lat, lng, accuracy }
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [gpsLastUpdated, setGpsLastUpdated] = useState(null);
  const [duplicates, setDuplicates] = useState([]);

  // Optional Voice Recording
  const [voiceBlob, setVoiceBlob] = useState(null);
  const [voiceUrl, setVoiceUrl] = useState('');
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const mediaRecorderRef = useRef(null);
  const recTimerRef = useRef(null);

  // AI Verification preview state
  const [aiVerifying, setAiVerifying] = useState(false);
  const [aiPreview, setAiPreview] = useState(null); // { aiVerification, duplicates, locationVerification }

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedComplaint, setSubmittedComplaint] = useState(null);

  const selectedCategoryObj =
    CATEGORIES.find((c) => c.name === form.category) || CATEGORIES[0];

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpen(false);
  }, []);

  // Attach active camera stream when <video> mounts
  useEffect(() => {
    if (cameraOpen && !pendingShot && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraOpen, pendingShot]);

  const runDuplicateCheck = useCallback(async (category, lat, lng) => {
    if (lat === null || lng === null) return;
    try {
      const { data } = await api.post('/complaints/check-duplicates', {
        category,
        lat,
        lng,
      });
      setDuplicates(data.matches || []);
    } catch {
      setDuplicates([]);
    }
  }, []);

  const tryReverseGeocode = useCallback(async (lat, lng) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
        { headers: { Accept: 'application/json' } }
      );
      if (!res.ok) return;
      const geo = await res.json();
      if (geo?.display_name) {
        setForm((prev) => ({
          ...prev,
          address: prev.address ? prev.address : geo.display_name,
        }));
      }
    } catch {
      // Non-critical: reverse geocode unavailable offline
    }
  }, []);

  const requestGpsLocation = useCallback(() => {
    return new Promise((resolve) => {
      setGpsError('');
      if (!navigator.geolocation) {
        const msg = 'Geolocation is not supported by this browser.';
        setGpsError(msg);
        resolve(null);
        return;
      }

      setGpsLoading(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(6));
          const lng = Number(pos.coords.longitude.toFixed(6));
          const accuracy = pos.coords.accuracy ? Math.round(pos.coords.accuracy) : null;
          const timestamp = new Date().toISOString();

          setDetectedGps({ lat, lng, accuracy });
          setForm((prev) => ({ ...prev, lat, lng, accuracy }));
          setGpsLastUpdated(timestamp);
          setGpsLoading(false);
          setGpsError('');

          runDuplicateCheck(form.category, lat, lng);
          tryReverseGeocode(lat, lng);

          // Also enrich pending shot if waiting for GPS
          setPendingShot((prev) =>
            prev ? { ...prev, gps: { lat, lng, accuracy } } : prev
          );

          resolve({ lat, lng, accuracy });
        },
        (geoErr) => {
          setGpsLoading(false);
          let msg = 'Unable to detect GPS location. Please retry.';
          if (geoErr.code === 1) {
            msg =
              'Location permission denied. Allow GPS access in browser settings and click Retry Location.';
          } else if (geoErr.code === 2) {
            msg = 'GPS position unavailable. Move to an open area or check device location services, then retry.';
          } else if (geoErr.code === 3) {
            msg = 'GPS request timed out. Click Retry Location to try again.';
          }
          setGpsError(msg);
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
      );
    });
  }, [form.category, runDuplicateCheck, tryReverseGeocode]);

  // Request GPS location automatically when the complaint page opens
  useEffect(() => {
    requestGpsLocation();
    return () => {
      stopCameraStream();
      capturedPhotos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      if (pendingShot?.previewUrl) URL.revokeObjectURL(pendingShot.previewUrl);
      if (voiceUrl) URL.revokeObjectURL(voiceUrl);
      if (recTimerRef.current) clearInterval(recTimerRef.current);
    };
  }, []);

  const openCamera = async () => {
    setCameraError('');
    setError('');

    if (!window.isSecureContext && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      setCameraError(
        'Camera access requires HTTPS in production. Please open NagarSetu over a secure HTTPS connection.'
      );
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera API (getUserMedia) is not supported on this browser.');
      return;
    }

    setCameraStarting(true);
    try {
      let mediaStream;
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      } catch (constraintErr) {
        if (constraintErr.name === 'OverconstrainedError') {
          mediaStream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        } else {
          throw constraintErr;
        }
      }

      streamRef.current = mediaStream;
      setPendingShot(null);
      setCameraOpen(true);
      // Automatically request GPS permission & coordinates alongside camera session
      requestGpsLocation();
    } catch (err) {
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setCameraError(
          'Camera permission denied. Please allow camera access in your browser permissions to capture complaint evidence.'
        );
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setCameraError('No camera hardware was detected on this device.');
      } else if (err.name === 'NotReadableError') {
        setCameraError('Camera is currently in use by another application.');
      } else {
        setCameraError(err.message || 'Unable to access device camera.');
      }
    } finally {
      setCameraStarting(false);
    }
  };

  const capturePhoto = async () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;

    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, width, height);

    const capturedAt = new Date().toISOString();

    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          setCameraError('Failed to capture image frame. Please try again.');
          return;
        }
        const previewUrl = URL.createObjectURL(blob);
        setPendingShot({
          blob,
          previewUrl,
          capturedAt,
          gps:
            form.lat !== null && form.lng !== null
              ? { lat: form.lat, lng: form.lng, accuracy: form.accuracy }
              : null,
        });

        // Automatically capture fresh GPS coordinates on photo capture
        const freshGps = await requestGpsLocation();
        if (freshGps) {
          setPendingShot((prev) => (prev ? { ...prev, gps: freshGps } : prev));
        }
      },
      'image/jpeg',
      0.9
    );
  };

  const retakePhoto = () => {
    if (pendingShot?.previewUrl) {
      URL.revokeObjectURL(pendingShot.previewUrl);
    }
    setPendingShot(null);
  };

  const runAiVerificationPreview = async (photo) => {
    setAiVerifying(true);
    try {
      const fd = new FormData();
      fd.append('image', photo.blob, 'camera-capture.jpg');
      fd.append('category', form.category);
      fd.append('title', form.title);
      fd.append('description', form.description);
      if (photo.lat !== null && photo.lng !== null) {
        fd.append('lat', String(photo.lat));
        fd.append('lng', String(photo.lng));
      }
      if (photo.accuracy !== null && photo.accuracy !== undefined) {
        fd.append('accuracy', String(photo.accuracy));
      }
      fd.append('area', form.area);
      fd.append('address', form.address);

      const { data } = await api.post('/complaints/verify-photo', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setAiPreview(data);
      if (data?.duplicates?.matches) {
        setDuplicates(data.duplicates.matches);
      }
    } catch {
      setAiPreview({
        aiVerification: {
          status: 'needs_manual_review',
          confidenceScore: 0,
          reason: 'Verification preview unavailable; complaint will be manually verified upon submission.',
          mode: 'unavailable',
          qualityFlags: [],
        },
      });
    } finally {
      setAiVerifying(false);
    }
  };

  const confirmPhoto = () => {
    if (!pendingShot) return;

    const photoLat = pendingShot.gps?.lat ?? form.lat;
    const photoLng = pendingShot.gps?.lng ?? form.lng;
    const photoAccuracy = pendingShot.gps?.accuracy ?? form.accuracy;

    const confirmed = {
      blob: pendingShot.blob,
      previewUrl: pendingShot.previewUrl,
      capturedAt: pendingShot.capturedAt,
      lat: photoLat,
      lng: photoLng,
      accuracy: photoAccuracy,
    };

    setCapturedPhotos((prev) => [...prev, confirmed]);
    setPendingShot(null);
    setError('');
    runAiVerificationPreview(confirmed);

    if (capturedPhotos.length + 1 >= 5) {
      stopCameraStream();
    }
  };

  const removeCapturedPhoto = (idx) => {
    setCapturedPhotos((prev) => {
      const target = prev[idx];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleSuggestCategory = async () => {
    setSuggestLoading(true);
    try {
      const { data } = await api.post('/complaints/suggest-category', {
        title: form.title,
        description: form.description,
      });
      setSuggestion(data);
    } catch {
      setSuggestion(null);
    } finally {
      setSuggestLoading(false);
    }
  };

  const applySuggestion = () => {
    if (!suggestion?.suggestedCategory) return;
    const cat = CATEGORIES.find((c) => c.name === suggestion.suggestedCategory);
    setForm((f) => ({
      ...f,
      category: suggestion.suggestedCategory,
      subcategory:
        suggestion.suggestedSubcategory || cat?.subcategories[0] || 'General',
    }));
  };

  const startRecording = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Voice recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        if (voiceUrl) URL.revokeObjectURL(voiceUrl);
        setVoiceBlob(blob);
        setVoiceUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecSeconds(0);
      recTimerRef.current = setInterval(() => {
        setRecSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setError('Microphone permission denied or no audio device found.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      if (recTimerRef.current) clearInterval(recTimerRef.current);
    }
  };

  const discardVoice = () => {
    if (voiceUrl) URL.revokeObjectURL(voiceUrl);
    setVoiceBlob(null);
    setVoiceUrl('');
    setRecSeconds(0);
  };

  const validateStep = (targetStep) => {
    setError('');
    if (targetStep > 1) {
      if (form.title.trim().length < 5) {
        setError('Please enter a clear issue title (at least 5 characters).');
        return false;
      }
      if (form.description.trim().length < 10) {
        setError('Please describe the civic issue in at least 10 characters.');
        return false;
      }
    }
    if (targetStep > 2) {
      if (pendingShot) {
        setError('Please Confirm or Retake your pending camera photo before continuing.');
        return false;
      }
      if (capturedPhotos.length === 0) {
        setError('At least one live camera photo is required. Open Camera and capture evidence.');
        return false;
      }
    }
    if (targetStep > 3) {
      if (form.lat === null || form.lng === null || Number.isNaN(Number(form.lat)) || Number.isNaN(Number(form.lng))) {
        setError('Verified GPS location is required before submitting. Click Retry GPS Location.');
        return false;
      }
    }
    return true;
  };

  const goToStep = (nextStep) => {
    if (nextStep < step || validateStep(nextStep)) {
      if (nextStep !== 2 && cameraOpen) {
        stopCameraStream();
      }
      if (nextStep === 3 && form.lat === null) {
        requestGpsLocation();
      }
      if (nextStep === 3 || nextStep === 4) {
        runDuplicateCheck(form.category, form.lat, form.lng);
      }
      setStep(nextStep);
    }
  };

  const handleSubmit = async () => {
    if (!validateStep(4)) return;
    setSubmitting(true);
    setError('');

    try {
      const payload = new FormData();
      payload.append('title', form.title.trim());
      payload.append('description', form.description.trim());
      payload.append('category', form.category);
      payload.append('subcategory', form.subcategory);
      payload.append('urgency', form.urgency);
      payload.append('lat', String(form.lat));
      payload.append('lng', String(form.lng));
      if (form.accuracy !== null) {
        payload.append('accuracy', String(form.accuracy));
      }
      payload.append('area', form.area);
      payload.append('ward', form.ward);
      payload.append('address', form.address);

      const photoMetadata = capturedPhotos.map((p) => ({
        capturedAt: p.capturedAt,
        lat: p.lat ?? form.lat,
        lng: p.lng ?? form.lng,
        accuracy: p.accuracy ?? form.accuracy,
      }));
      payload.append('photoMetadata', JSON.stringify(photoMetadata));

      capturedPhotos.forEach((item, idx) => {
        payload.append('images', item.blob, `camera-capture-${idx + 1}.jpg`);
      });

      if (voiceBlob) {
        payload.append('voiceNote', voiceBlob, 'voice-note.webm');
      }

      const { data } = await api.post('/complaints', payload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      stopCameraStream();
      setSubmittedComplaint(data.complaint);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to submit complaint.'));
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-lg bg-[#101719] border border-[#303A3D] text-sm text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]';

  if (submittedComplaint) {
    return (
      <DashboardLayout
        title="Dispatch Confirmation"
        subtitle="Your verified camera & GPS civic report has been logged"
      >
        <div className="max-w-2xl mx-auto bg-[#172124] rounded-xl border border-[#303A3D] p-6 sm:p-8 text-center space-y-6">
          <div className="w-16 h-16 rounded-xl bg-[#193538] border border-[#23B4AC]/40 text-[#23B4AC] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div className="space-y-2">
            <span className="inline-block px-3 py-1 rounded bg-[#101719] border border-[#23B4AC]/40 text-[#23B4AC] font-mono text-sm font-bold">
              {submittedComplaint.complaintId}
            </span>
            <h2 className="text-2xl font-bold text-[#EDEEEF]">Report Logged & Routed</h2>
            <p className="text-sm text-[#A5A8A9]">
              {submittedComplaint.routingNotes ||
                'Your complaint has been registered in the municipal queue.'}
            </p>
          </div>

          <div className="bg-[#101719] rounded-xl border border-[#303A3D] p-4 text-left space-y-2.5 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-[#A5A8A9]">Issue</span>
              <span className="font-semibold text-[#EDEEEF] text-right">
                {submittedComplaint.title}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#A5A8A9]">Assigned Division</span>
              <span className="font-semibold text-[#23B4AC]">
                {submittedComplaint.departmentId?.name || 'Admin Triage Queue'}
              </span>
            </div>
            <div className="flex justify-between items-center gap-4">
              <span className="text-[#A5A8A9]">Priority Score</span>
              <span className="flex items-center gap-2">
                <PriorityBadge priority={submittedComplaint.priority} />
                <span className="text-xs font-mono text-[#A5A8A9]">
                  {submittedComplaint.priorityScore}/100
                </span>
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#A5A8A9]">Submitted At</span>
              <span className="font-mono text-xs text-[#EDEEEF]">
                {formatDateTime(submittedComplaint.submittedAt || submittedComplaint.createdAt)}
              </span>
            </div>
            {submittedComplaint.aiVerification && (
              <div className="pt-2 border-t border-[#303A3D] space-y-1.5">
                <div className="flex justify-between items-center gap-4">
                  <span className="text-[#A5A8A9]">AI Verification</span>
                  <AiStatusBadge status={submittedComplaint.aiVerification.status} />
                </div>
                <p className="text-xs text-[#A5A8A9]">
                  {submittedComplaint.aiVerification.confidenceScore}% confidence •{' '}
                  {submittedComplaint.aiVerification.reason}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <Link
              to={`/citizen/complaints/${submittedComplaint.complaintId}`}
              className="px-6 py-3 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-sm font-semibold transition-colors"
            >
              Inspect Complaint Dossier
            </Link>
            <Link
              to="/citizen/complaints"
              className="px-6 py-3 rounded-lg bg-[#101719] border border-[#303A3D] hover:border-[#2C4348] text-[#EDEEEF] text-sm font-semibold transition-colors"
            >
              My Complaints
            </Link>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const hasValidGps =
    form.lat !== null &&
    form.lng !== null &&
    !Number.isNaN(Number(form.lat)) &&
    !Number.isNaN(Number(form.lng));

  return (
    <DashboardLayout
      title="Report a Civic Issue"
      subtitle="Live street map, automatic GPS lock, and camera-only site verification"
    >
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 min-w-0 order-2 lg:order-1 space-y-6">
        {/* Stepper */}
        <div className="bg-[#101719] rounded-xl border border-[#303A3D] p-3.5 sm:p-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4">
            {STEPS.map((s) => {
              const active = step === s.id;
              const completed = step > s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => goToStep(s.id)}
                  className="flex flex-col sm:flex-row items-center gap-2 text-center sm:text-left"
                >
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 border transition-colors ${
                      completed
                        ? 'bg-[#193538] border-[#23B4AC] text-[#23B4AC]'
                        : active
                        ? 'bg-[#23B4AC] border-[#23B4AC] text-[#060809]'
                        : 'bg-[#172124] border-[#303A3D] text-[#A5A8A9]'
                    }`}
                  >
                    {completed ? <CheckCircle2 className="w-4 h-4" /> : `0${s.id}`}
                  </span>
                  <span
                    className={`text-xs sm:text-sm font-medium truncate ${
                      active || completed ? 'text-[#EDEEEF]' : 'text-[#A5A8A9]'
                    }`}
                  >
                    {s.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 p-4 rounded-xl bg-[#2E1A1E] border border-[#F87171]/40 text-[#F87171] text-sm">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-5 sm:p-7 space-y-6">
          {/* STEP 1: ISSUE DETAILS */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A5A8A9] mb-1.5">
                  Issue Title *
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="e.g., Deep pothole near MP Nagar Zone 1 traffic signal"
                  className={inputClass}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A5A8A9]">
                    Detailed Description *
                  </label>
                  <button
                    type="button"
                    onClick={handleSuggestCategory}
                    disabled={suggestLoading}
                    className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#23B4AC] bg-[#193538] px-3 py-1 rounded border border-[#23B4AC]/40 hover:bg-[#23B4AC] hover:text-[#060809] transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {suggestLoading ? 'Analyzing...' : 'Suggest Category'}
                  </button>
                </div>
                <textarea
                  rows={4}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Describe the severity, landmark, and impact on commuters or residents..."
                  className={inputClass}
                />
              </div>

              {suggestion && (
                <div className="p-4 rounded-xl bg-[#101719] border border-[#303A3D] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-[#EDEEEF]">
                        RULE-BASED SUGGESTION
                      </span>
                      {suggestion.confidence > 0 && (
                        <span className="px-2 py-0.5 rounded bg-[#193538] text-[#23B4AC] font-mono text-[11px]">
                          {suggestion.confidence}% match
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#A5A8A9]">{suggestion.explanation}</p>
                  </div>
                  {suggestion.suggestedCategory && (
                    <button
                      type="button"
                      onClick={applySuggestion}
                      className="px-3.5 py-2 rounded-lg bg-[#23B4AC] text-[#060809] text-xs font-semibold hover:bg-[#1D9B94] shrink-0"
                    >
                      Apply: {suggestion.suggestedCategory}
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A5A8A9] mb-1.5">
                    Category *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => {
                      const nextCat = e.target.value;
                      const catObj = CATEGORIES.find((c) => c.name === nextCat);
                      setForm((f) => ({
                        ...f,
                        category: nextCat,
                        subcategory: catObj?.subcategories[0] || 'General',
                      }));
                    }}
                    className={inputClass}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A5A8A9] mb-1.5">
                    Subcategory
                  </label>
                  <select
                    value={form.subcategory}
                    onChange={(e) => setForm((f) => ({ ...f, subcategory: e.target.value }))}
                    className={inputClass}
                  >
                    {selectedCategoryObj.subcategories.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A5A8A9] mb-2">
                  Urgency Level
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {[
                    { value: 'low', label: 'Low', desc: 'Minor inconvenience' },
                    { value: 'medium', label: 'Medium', desc: 'Needs attention' },
                    { value: 'high', label: 'High', desc: 'Disrupts daily life' },
                    { value: 'critical', label: 'Critical', desc: 'Immediate hazard' },
                  ].map((u) => (
                    <button
                      key={u.value}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, urgency: u.value }))}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        form.urgency === u.value
                          ? u.value === 'critical' || u.value === 'high'
                            ? 'border-[#C9A146] bg-[#2C2617]/60'
                            : 'border-[#23B4AC] bg-[#193538]/60'
                          : 'border-[#303A3D] bg-[#101719] hover:border-[#2C4348]'
                      }`}
                    >
                      <p className="text-sm font-semibold text-[#EDEEEF]">{u.label}</p>
                      <p className="text-[11px] text-[#A5A8A9]">{u.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: LIVE CAMERA ONLY + VOICE NOTE */}
          {step === 2 && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-[#EDEEEF]">
                    Live Camera Capture (Required)
                  </h2>
                  <p className="text-xs text-[#A5A8A9]">
                    Only live device camera photos are accepted. Gallery/file uploads are disabled for
                    authenticity. ({capturedPhotos.length}/5 captured)
                  </p>
                </div>

                {!cameraOpen && capturedPhotos.length < 5 && (
                  <button
                    type="button"
                    onClick={openCamera}
                    disabled={cameraStarting}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] disabled:opacity-60 text-[#060809] text-xs font-semibold shrink-0 transition-colors"
                  >
                    <Camera className="w-4 h-4" />
                    {cameraStarting ? 'Starting Camera...' : 'Open Camera'}
                  </button>
                )}

                {cameraOpen && (
                  <button
                    type="button"
                    onClick={stopCameraStream}
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[#101719] border border-[#303A3D] hover:border-[#F87171] text-xs font-medium text-[#A5A8A9] hover:text-[#F87171] shrink-0"
                  >
                    <VideoOff className="w-4 h-4" />
                    Close Camera
                  </button>
                )}
              </div>

              {/* Live GPS Telemetry Status Strip inside Camera Step */}
              <div className="p-3.5 rounded-xl bg-[#101719] border border-[#303A3D] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Crosshair
                    className={`w-4 h-4 shrink-0 ${
                      gpsError
                        ? 'text-[#F87171]'
                        : hasValidGps
                        ? 'text-[#23B4AC]'
                        : 'text-[#C9A146]'
                    }`}
                  />
                  <div className="min-w-0">
                    {gpsLoading ? (
                      <p className="text-xs font-mono text-[#C9A146]">
                        Acquiring live GPS coordinates...
                      </p>
                    ) : gpsError ? (
                      <p className="text-xs text-[#F87171]">{gpsError}</p>
                    ) : hasValidGps ? (
                      <p className="text-xs font-mono text-[#23B4AC] truncate">
                        GPS LOCKED: {form.lat}, {form.lng}
                        {form.accuracy ? ` (±${form.accuracy}m)` : ''}
                      </p>
                    ) : (
                      <p className="text-xs font-mono text-[#A5A8A9]">
                        GPS will activate automatically when you open camera or capture a photo.
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={requestGpsLocation}
                  disabled={gpsLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#172124] border border-[#303A3D] hover:border-[#23B4AC] text-xs font-mono text-[#EDEEEF] shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${gpsLoading ? 'animate-spin' : ''}`} />
                  Retry GPS
                </button>
              </div>

              {cameraError && (
                <div className="p-4 rounded-xl bg-[#2E1A1E] border border-[#F87171]/40 text-[#F87171] text-sm flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{cameraError}</span>
                </div>
              )}

              {/* Hidden offscreen canvas for capturing frames */}
              <canvas ref={canvasRef} className="hidden" />

              {/* Live Camera Preview OR Pending Shot Confirmation */}
              {cameraOpen && (
                <div className="bg-[#101719] rounded-xl border border-[#303A3D] overflow-hidden">
                  {!pendingShot ? (
                    <div className="space-y-4 p-4">
                      <div className="relative rounded-lg overflow-hidden bg-[#060809] border border-[#303A3D] aspect-video max-h-[420px] flex items-center justify-center">
                        <video
                          ref={videoRef}
                          autoPlay
                          playsInline
                          muted
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-[#060809]/80 border border-[#303A3D] text-[10px] font-mono text-[#23B4AC] flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#23B4AC] animate-pulse" />
                          LIVE CAMERA VIEWFINDER
                        </div>
                      </div>

                      <div className="flex justify-center">
                        <button
                          type="button"
                          onClick={capturePhoto}
                          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-sm font-bold transition-colors"
                        >
                          <Camera className="w-4 h-4" />
                          Capture Photo
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4 p-4">
                      <div className="relative rounded-lg overflow-hidden bg-[#060809] border border-[#C9A146]/50 aspect-video max-h-[420px]">
                        <img
                          src={pendingShot.previewUrl}
                          alt="Captured preview"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute bottom-3 left-3 right-3 px-3 py-2 rounded-lg bg-[#060809]/85 border border-[#303A3D] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                          <span className="text-[#EDEEEF] inline-flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-[#C9A146]" />
                            {formatDateTime(pendingShot.capturedAt)}
                          </span>
                          <span className="text-[#23B4AC]">
                            {pendingShot.gps
                              ? `${pendingShot.gps.lat}, ${pendingShot.gps.lng}${
                                  pendingShot.gps.accuracy
                                    ? ` (±${pendingShot.gps.accuracy}m)`
                                    : ''
                                }`
                              : gpsLoading
                              ? 'Locking GPS...'
                              : 'GPS pending — tap Retry GPS above'}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={retakePhoto}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#172124] border border-[#303A3D] hover:border-[#C9A146] text-[#EDEEEF] text-sm font-semibold"
                        >
                          <RotateCcw className="w-4 h-4 text-[#C9A146]" />
                          Retake
                        </button>
                        <button
                          type="button"
                          onClick={confirmPhoto}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-sm font-semibold"
                        >
                          <Check className="w-4 h-4" />
                          Confirm Photo
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Empty state CTA if camera not open and 0 photos */}
              {!cameraOpen && capturedPhotos.length === 0 && (
                <button
                  type="button"
                  onClick={openCamera}
                  disabled={cameraStarting}
                  className="w-full flex flex-col items-center justify-center p-10 rounded-xl border-2 border-dashed border-[#303A3D] hover:border-[#23B4AC] bg-[#101719] transition-colors"
                >
                  <div className="w-12 h-12 rounded-xl bg-[#193538] border border-[#23B4AC]/40 text-[#23B4AC] flex items-center justify-center mb-3">
                    <Camera className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-semibold text-[#EDEEEF]">
                    Tap &ldquo;Open Camera&rdquo; to Capture Live Site Photo
                  </p>
                  <p className="text-xs font-mono text-[#A5A8A9] mt-1">
                    Prefers rear camera on mobile • Automatically tags GPS & timestamp
                  </p>
                </button>
              )}

              {/* Confirmed Captured Photos Grid */}
              {capturedPhotos.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-mono uppercase tracking-wider text-[#23B4AC]">
                      Confirmed Camera Captures ({capturedPhotos.length}/5)
                    </p>
                    {!cameraOpen && capturedPhotos.length < 5 && (
                      <button
                        type="button"
                        onClick={openCamera}
                        className="text-xs font-mono text-[#23B4AC] hover:underline inline-flex items-center gap-1"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        Capture Another
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {capturedPhotos.map((photo, idx) => (
                      <div
                        key={photo.previewUrl}
                        className="rounded-xl overflow-hidden border border-[#303A3D] bg-[#101719]"
                      >
                        <div className="relative aspect-video">
                          <img
                            src={photo.previewUrl}
                            alt={`Captured evidence ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => removeCapturedPhoto(idx)}
                            className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-[#060809]/90 border border-[#303A3D] text-[#EDEEEF] flex items-center justify-center hover:text-[#F87171]"
                            title="Remove photo"
                          >
                            <X className="w-4 h-4" />
                          </button>
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#060809]/85 border border-[#23B4AC]/40 text-[10px] font-mono text-[#23B4AC]">
                            CAM #{idx + 1}
                          </span>
                        </div>
                        <div className="p-2.5 space-y-1 text-[11px] font-mono text-[#A5A8A9]">
                          <p className="text-[#EDEEEF] truncate">
                            {formatDateTime(photo.capturedAt)}
                          </p>
                          <p className="text-[#23B4AC] truncate">
                            {photo.lat !== null && photo.lng !== null
                              ? `${photo.lat}, ${photo.lng}${
                                  photo.accuracy ? ` (±${photo.accuracy}m)` : ''
                                }`
                              : 'Pending GPS lock'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* AI Photo & Duplicate Verification Card */}
              {(aiVerifying || aiPreview) && (
                <div className="p-4 rounded-xl bg-[#101719] border border-[#303A3D] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#EDEEEF] inline-flex items-center gap-1.5">
                      <Bot className="w-4 h-4 text-[#23B4AC]" />
                      AI Photo & Relevance Check
                    </span>
                    {aiVerifying ? (
                      <span className="text-xs font-mono text-[#C9A146]">Analyzing photo...</span>
                    ) : (
                      aiPreview?.aiVerification && (
                        <div className="flex items-center gap-2">
                          <AiStatusBadge status={aiPreview.aiVerification.status} />
                          <span className="text-xs font-mono text-[#EDEEEF]">
                            {aiPreview.aiVerification.confidenceScore}%
                          </span>
                        </div>
                      )
                    )}
                  </div>

                  {!aiVerifying && aiPreview?.aiVerification && (
                    <>
                      {aiPreview.aiVerification.mode === 'demo_mock' && (
                        <div className="px-3 py-1.5 rounded bg-[#2C2617] border border-[#C9A146]/40 text-[11px] font-mono text-[#C9A146]">
                          DEMO / MOCK MODE: Simulated local check (configure GEMINI_API_KEY or
                          OPENAI_API_KEY in server/.env for live Vision AI).
                        </div>
                      )}
                      <p className="text-xs text-[#A5A8A9]">{aiPreview.aiVerification.reason}</p>
                      {aiPreview.aiVerification.qualityFlags?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {aiPreview.aiVerification.qualityFlags.map((flag) => (
                            <span
                              key={flag}
                              className="px-2 py-0.5 rounded bg-[#2E1A1E] border border-[#F87171]/40 text-[#F87171] font-mono text-[10px] uppercase"
                            >
                              {flag.replace(/_/g, ' ')}
                            </span>
                          ))}
                        </div>
                      )}
                      {aiPreview.locationVerification && (
                        <p className="text-[11px] text-[#A5A8A9] pt-2 border-t border-[#303A3D]/60">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#23B4AC] inline mr-1" />
                          {aiPreview.locationVerification.message}{' '}
                          <span className="opacity-80">
                            ({aiPreview.locationVerification.disclaimer})
                          </span>
                        </p>
                      )}
                      {aiPreview.duplicates?.hasPotentialDuplicates && (
                        <div className="p-2.5 rounded-lg bg-[#2C2617]/70 border border-[#C9A146]/50 text-xs text-[#C9A146]">
                          Possible duplicate alert: {aiPreview.duplicates.matches.length} similar
                          nearby report(s) detected (
                          {aiPreview.duplicates.matches[0]?.complaintId} —{' '}
                          {aiPreview.duplicates.matches[0]?.matchReason}).
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Optional Voice Note */}
              <div className="pt-4 border-t border-[#303A3D] space-y-3">
                <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A5A8A9]">
                  Optional Voice Note
                </label>
                <div className="p-4 rounded-xl bg-[#101719] border border-[#303A3D] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    {!recording ? (
                      <button
                        type="button"
                        onClick={startRecording}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#172124] border border-[#303A3D] hover:border-[#23B4AC] text-[#EDEEEF] text-xs font-semibold transition-colors"
                      >
                        <Mic className="w-4 h-4 text-[#23B4AC]" />
                        {voiceUrl ? 'Re-record Voice Note' : 'Start Recording'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={stopRecording}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#C9A146] text-[#060809] text-xs font-bold animate-pulse"
                      >
                        <Square className="w-4 h-4" />
                        Stop Recording ({recSeconds}s)
                      </button>
                    )}
                    <span className="text-xs text-[#A5A8A9]">
                      Optional audio context from the issue site.
                    </span>
                  </div>

                  {voiceUrl && (
                    <div className="flex items-center gap-2">
                      <audio controls src={voiceUrl} className="h-9 max-w-[220px]" />
                      <button
                        type="button"
                        onClick={discardVoice}
                        className="p-2 rounded-lg text-[#F87171] hover:bg-[#2E1A1E]"
                        title="Discard recording"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: LOCALITY, ADDRESS & DUPLICATE CHECK */}
          {step === 3 && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#EDEEEF]">
                    Confirm Locality & Address Details
                  </h3>
                  <p className="text-xs text-[#A5A8A9]">
                    Your live GPS coordinates and complaint pin are displayed on the map panel.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={requestGpsLocation}
                  disabled={gpsLoading}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-xs font-semibold shrink-0 transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${gpsLoading ? 'animate-spin' : ''}`} />
                  {gpsLoading ? 'Detecting GPS...' : 'Retry Location'}
                </button>
              </div>

              {hasValidGps ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#101719] rounded-xl border border-[#303A3D] p-4 text-xs font-mono">
                  <div>
                    <p className="text-[#A5A8A9] uppercase">Latitude</p>
                    <p className="text-sm font-bold text-[#23B4AC] mt-0.5">{form.lat}</p>
                  </div>
                  <div>
                    <p className="text-[#A5A8A9] uppercase">Longitude</p>
                    <p className="text-sm font-bold text-[#23B4AC] mt-0.5">{form.lng}</p>
                  </div>
                  <div>
                    <p className="text-[#A5A8A9] uppercase">GPS Accuracy</p>
                    <p className="text-sm font-bold text-[#EDEEEF] mt-0.5">
                      {form.accuracy ? `±${form.accuracy} m` : 'Detected'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#A5A8A9] uppercase">Locked At</p>
                    <p className="text-xs text-[#EDEEEF] mt-1 truncate">
                      {gpsLastUpdated ? formatDateTime(gpsLastUpdated) : 'Verified'}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-[#2C2617]/70 border border-[#C9A146]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-xs text-[#EDEEEF]">
                    <Crosshair className="w-4 h-4 text-[#C9A146] shrink-0 mt-0.5" />
                    <span>
                      GPS coordinates are required to submit. Enable browser location and click
                      Retry Location.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={requestGpsLocation}
                    disabled={gpsLoading}
                    className="px-3.5 py-2 rounded-lg bg-[#C9A146] text-[#060809] text-xs font-bold shrink-0"
                  >
                    {gpsLoading ? 'Detecting...' : 'Retry Location'}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
                    Locality / Area
                  </label>
                  <select
                    value={form.area}
                    onChange={(e) => setForm((f) => ({ ...f, area: e.target.value }))}
                    className={inputClass}
                  >
                    {BHOPAL_AREAS.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
                    Ward (Optional)
                  </label>
                  <input
                    type="text"
                    value={form.ward}
                    onChange={(e) => setForm((f) => ({ ...f, ward: e.target.value }))}
                    placeholder="e.g., Ward 43"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
                  Location Address (Auto-filled if available, editable)
                </label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                  placeholder="Detected street address or nearby landmark..."
                  className={inputClass}
                />
              </div>

              {duplicates.length > 0 && (
                <div className="p-4 rounded-xl bg-[#2C2617]/70 border border-[#C9A146]/50 space-y-2">
                  <div className="flex items-center gap-2 text-[#C9A146] text-xs font-mono font-bold uppercase">
                    <AlertTriangle className="w-4 h-4" />
                    Nearby Open Report(s) Detected ({duplicates.length})
                  </div>
                  <p className="text-xs text-[#EDEEEF]/90">
                    Similar open reports in <strong>{form.category}</strong> exist within 350m.
                  </p>
                  <div className="space-y-1.5 pt-1">
                    {duplicates.slice(0, 3).map((d) => (
                      <div
                        key={d.complaintId}
                        className="flex items-center justify-between bg-[#101719] rounded-lg px-3 py-2 border border-[#303A3D] text-xs"
                      >
                        <span className="truncate font-medium text-[#EDEEEF]">
                          <strong className="font-mono text-[#23B4AC] mr-2">
                            {d.complaintId}
                          </strong>
                          {d.title} ({d.distanceMeters}m away)
                        </span>
                        <StatusBadge status={d.status} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 4: REVIEW & CONFIRM SUBMIT */}
          {step === 4 && (
            <div className="space-y-5">
              <div className="flex items-center gap-2 text-[#EDEEEF]">
                <FileCheck className="w-5 h-5 text-[#23B4AC]" />
                <h3 className="text-base font-bold">Confirm & Submit Complaint</h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 bg-[#101719] rounded-xl border border-[#303A3D] p-5 text-sm">
                <div className="space-y-3">
                  <div>
                    <p className="text-[11px] font-mono uppercase text-[#A5A8A9]">Title</p>
                    <p className="font-semibold text-[#EDEEEF] mt-0.5">{form.title}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-mono uppercase text-[#A5A8A9]">Description</p>
                    <p className="text-[#A5A8A9] mt-0.5 whitespace-pre-line">{form.description}</p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-[11px] font-mono uppercase text-[#A5A8A9]">Category</p>
                      <p className="font-medium text-[#EDEEEF] mt-0.5">{form.category}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-mono uppercase text-[#A5A8A9]">Subcategory</p>
                      <p className="font-medium text-[#EDEEEF] mt-0.5">{form.subcategory}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-[11px] font-mono uppercase text-[#A5A8A9]">Urgency</p>
                      <div className="mt-1">
                        <PriorityBadge priority={form.urgency} />
                      </div>
                    </div>
                    <div>
                      <p className="text-[11px] font-mono uppercase text-[#A5A8A9]">Locality</p>
                      <p className="font-medium text-[#EDEEEF] mt-0.5 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#23B4AC]" />
                        {form.area}
                      </p>
                    </div>
                  </div>
                  <div>
                    <p className="text-[11px] font-mono uppercase text-[#A5A8A9]">
                      Verified GPS Coordinates
                    </p>
                    <p className="font-mono text-xs text-[#23B4AC] mt-0.5">
                      {form.lat}, {form.lng}
                      {form.accuracy ? ` (±${form.accuracy}m)` : ''}
                    </p>
                    {form.address && (
                      <p className="text-xs text-[#A5A8A9] mt-0.5">{form.address}</p>
                    )}
                  </div>
                  <div>
                    <p className="text-[11px] font-mono uppercase text-[#A5A8A9]">
                      Live Camera Evidence
                    </p>
                    <p className="text-xs text-[#EDEEEF] mt-0.5">
                      {capturedPhotos.length} verified camera capture(s)
                      {voiceBlob ? ' • 1 voice recording' : ''}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                {capturedPhotos.map((p, idx) => (
                  <div
                    key={p.previewUrl}
                    className="rounded-lg overflow-hidden border border-[#303A3D] bg-[#101719]"
                  >
                    <img
                      src={p.previewUrl}
                      alt={`Confirmed ${idx + 1}`}
                      className="w-full aspect-video object-cover"
                    />
                    <div className="p-2 text-[10px] font-mono text-[#A5A8A9] truncate">
                      {formatDateTime(p.capturedAt)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="pt-5 border-t border-[#303A3D] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => goToStep(step - 1)}
              disabled={step === 1 || submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#101719] border border-[#303A3D] text-sm font-medium text-[#EDEEEF] hover:border-[#2C4348] disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
              Back
            </button>

            {step < 4 ? (
              <button
                type="button"
                onClick={() => goToStep(step + 1)}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-sm font-semibold transition-colors"
              >
                Continue
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting || !hasValidGps || capturedPhotos.length === 0}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] disabled:opacity-50 text-[#060809] text-sm font-semibold transition-colors"
              >
                <Send className="w-4 h-4" />
                {submitting ? 'Submitting...' : 'Confirm and Submit Complaint'}
              </button>
            )}
          </div>
        </div>
        </div>

        {/* ALWAYS-VISIBLE LIVE STREET MAP PANEL */}
        <aside className="lg:col-span-5 min-w-0 order-1 lg:order-2 lg:sticky lg:top-24 bg-[#172124] rounded-xl border border-[#303A3D] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#EDEEEF] flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#23B4AC]" />
                Live Issue Location Map
              </h2>
              <p className="text-[11px] text-[#A5A8A9]">
                Blue marker = your GPS • Teal pin = complaint spot
              </p>
            </div>
            <button
              type="button"
              onClick={requestGpsLocation}
              disabled={gpsLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#101719] border border-[#303A3D] hover:border-[#23B4AC] text-xs font-mono text-[#EDEEEF] shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#23B4AC] ${gpsLoading ? 'animate-spin' : ''}`} />
              {gpsLoading ? 'Detecting...' : 'Retry Location'}
            </button>
          </div>

          {gpsLoading && (
            <div className="px-3 py-2 rounded-lg bg-[#101719] border border-[#23B4AC]/40 text-xs font-mono text-[#23B4AC] flex items-center gap-2">
              <span className="w-3.5 h-3.5 rounded-full border-2 border-[#303A3D] border-t-[#23B4AC] animate-spin shrink-0" />
              Detecting your current GPS coordinates...
            </div>
          )}

          {gpsError && (
            <div className="p-3 rounded-lg bg-[#2E1A1E] border border-[#F87171]/40 text-xs text-[#F87171] flex items-center justify-between gap-2">
              <span>{gpsError}</span>
              <button
                type="button"
                onClick={requestGpsLocation}
                className="px-2.5 py-1 rounded bg-[#F87171] text-[#060809] font-bold shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          <LocationPickerMap
            lat={form.lat}
            lng={form.lng}
            gpsLat={detectedGps?.lat ?? null}
            gpsLng={detectedGps?.lng ?? null}
            accuracy={detectedGps?.accuracy ?? null}
            readOnly={!hasValidGps}
            heightClass="min-h-[280px] h-[280px] md:min-h-[360px] md:h-[380px]"
            onChange={(nextLat, nextLng) => {
              setForm((f) => ({ ...f, lat: nextLat, lng: nextLng }));
              runDuplicateCheck(form.category, nextLat, nextLng);
            }}
          />

          <div className="grid grid-cols-2 gap-2.5 bg-[#101719] rounded-lg border border-[#303A3D] p-3 text-[11px] font-mono">
            <div>
              <p className="text-[#A5A8A9] uppercase">Current GPS</p>
              <p className="text-blue-400 font-semibold truncate mt-0.5">
                {detectedGps ? `${detectedGps.lat}, ${detectedGps.lng}` : 'Waiting for GPS'}
              </p>
            </div>
            <div>
              <p className="text-[#A5A8A9] uppercase">Complaint Pin</p>
              <p className="text-[#23B4AC] font-semibold truncate mt-0.5">
                {hasValidGps ? `${form.lat}, ${form.lng}` : 'Not locked'}
              </p>
            </div>
            {detectedGps?.accuracy && (
              <div className="col-span-2 pt-1.5 border-t border-[#303A3D]/60 flex justify-between text-[#A5A8A9]">
                <span>Accuracy: ±{detectedGps.accuracy} m</span>
                <span>Tap map to refine pin</span>
              </div>
            )}
          </div>
        </aside>
      </div>
    </DashboardLayout>
  );
}
