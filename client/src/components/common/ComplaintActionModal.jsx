import { useState, useEffect } from 'react';
import { Upload, CheckCircle2, AlertCircle } from 'lucide-react';
import Modal from '../common/Modal';
import api, { getErrorMessage } from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { COMPLAINT_STATUS_OPTIONS } from '../../utils/constants';

export default function ComplaintActionModal({
  open,
  onClose,
  complaint,
  departments = [],
  staffList = [],
  onUpdated,
}) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [form, setForm] = useState({
    status: 'submitted',
    priority: 'medium',
    departmentId: '',
    assignedStaffId: '',
    citizenUpdateMessage: '',
    internalRemark: '',
    resolutionNotes: '',
    rejectionReason: '',
  });
  const [resolutionFiles, setResolutionFiles] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (complaint) {
      setForm({
        status: complaint.status || 'submitted',
        priority: complaint.priority || 'medium',
        departmentId: complaint.departmentId?._id || complaint.departmentId || '',
        assignedStaffId:
          complaint.assignedStaffId?._id || complaint.assignedStaffId || '',
        citizenUpdateMessage: '',
        internalRemark: '',
        resolutionNotes: complaint.resolutionNotes || '',
        rejectionReason: complaint.rejectionReason || '',
      });
      setResolutionFiles([]);
      setError('');
    }
  }, [complaint]);

  if (!complaint) return null;

  const filteredStaff = staffList.filter((s) => {
    const deptId = s.departmentId?._id || s.departmentId;
    if (!form.departmentId) return true;
    return String(deptId) === String(form.departmentId);
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');

    try {
      const payload = new FormData();
      payload.append('status', form.status);
      payload.append('priority', form.priority);
      if (isAdmin) {
        payload.append('departmentId', form.departmentId);
      }
      payload.append('assignedStaffId', form.assignedStaffId);
      if (form.citizenUpdateMessage.trim()) {
        payload.append('citizenUpdateMessage', form.citizenUpdateMessage.trim());
      }
      if (form.internalRemark.trim()) {
        payload.append('internalRemark', form.internalRemark.trim());
      }
      if (form.status === 'resolved' || form.resolutionNotes.trim()) {
        payload.append('resolutionNotes', form.resolutionNotes.trim());
      }
      if (form.status === 'rejected' || form.rejectionReason.trim()) {
        payload.append('rejectionReason', form.rejectionReason.trim());
      }
      resolutionFiles.forEach((file) => {
        payload.append('resolutionImages', file);
      });

      const { data } = await api.patch(`/complaints/${complaint._id}`, payload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      onUpdated?.(data.complaint);
      onClose?.();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update complaint.'));
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full px-3 py-2.5 rounded-lg bg-[#101719] border border-[#303A3D] text-sm text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Control Panel — ${complaint.complaintId}`}
      subtitle={complaint.title}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-[#2E1A1E] border border-[#F87171]/40 text-[#F87171] text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A5A8A9] mb-1.5">
              Status
            </label>
            <select
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              className={inputClass}
            >
              {COMPLAINT_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A5A8A9] mb-1.5">
              Priority
            </label>
            <select
              value={form.priority}
              onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
              className={inputClass}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {isAdmin && (
            <div>
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A5A8A9] mb-1.5">
                Assign Department
              </label>
              <select
                value={form.departmentId}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    departmentId: e.target.value,
                    assignedStaffId: '',
                  }))
                }
                className={inputClass}
              >
                <option value="">Unassigned Queue</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className={isAdmin ? '' : 'sm:col-span-2'}>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A5A8A9] mb-1.5">
              Assign Field Staff
            </label>
            <select
              value={form.assignedStaffId}
              onChange={(e) => setForm((f) => ({ ...f, assignedStaffId: e.target.value }))}
              className={inputClass}
            >
              <option value="">Not assigned</option>
              {filteredStaff.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.userId?.name} ({s.employeeId}) — Load: {s.workload?.activeCount || 0}
                </option>
              ))}
            </select>
          </div>
        </div>

        {form.status === 'resolved' && (
          <div className="p-4 rounded-xl bg-[#101719] border border-[#23B4AC]/40 space-y-3">
            <div>
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[#23B4AC] mb-1.5">
                Resolution Notes (Visible to Citizen)
              </label>
              <textarea
                rows={2}
                value={form.resolutionNotes}
                onChange={(e) => setForm((f) => ({ ...f, resolutionNotes: e.target.value }))}
                placeholder="Describe the repair/clearance completed on site..."
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[#23B4AC] mb-1.5">
                Upload Resolution Evidence Photos
              </label>
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#172124] border border-[#23B4AC]/40 text-xs font-semibold text-[#23B4AC] cursor-pointer hover:bg-[#193538]">
                <Upload className="w-4 h-4" />
                Select Photos ({resolutionFiles.length} chosen)
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => setResolutionFiles(Array.from(e.target.files || []).slice(0, 4))}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        )}

        {form.status === 'rejected' && (
          <div className="p-4 rounded-xl bg-[#2E1A1E] border border-[#F87171]/40">
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[#F87171] mb-1.5">
              Rejection Reason *
            </label>
            <textarea
              rows={2}
              value={form.rejectionReason}
              onChange={(e) => setForm((f) => ({ ...f, rejectionReason: e.target.value }))}
              placeholder="Explain why this report is invalid or duplicate..."
              className={inputClass}
            />
          </div>
        )}

        <div>
          <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A5A8A9] mb-1.5">
            Send Citizen Update (Public Remark)
          </label>
          <input
            type="text"
            value={form.citizenUpdateMessage}
            onChange={(e) =>
              setForm((f) => ({ ...f, citizenUpdateMessage: e.target.value }))
            }
            placeholder="Optional update message sent directly to the citizen..."
            className={inputClass}
          />
        </div>

        <div>
          <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A5A8A9] mb-1.5">
            Internal Remark (Admin & Staff Only)
          </label>
          <input
            type="text"
            value={form.internalRemark}
            onChange={(e) => setForm((f) => ({ ...f, internalRemark: e.target.value }))}
            placeholder="Internal coordination note (hidden from citizen)..."
            className={inputClass}
          />
        </div>

        <div className="pt-3 border-t border-[#303A3D] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2 rounded-lg border border-[#303A3D] text-sm font-medium text-[#A5A8A9] hover:text-[#EDEEEF] hover:bg-[#101719]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] disabled:opacity-60 text-[#060809] text-sm font-semibold"
          >
            <CheckCircle2 className="w-4 h-4" />
            {saving ? 'Saving Updates...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
