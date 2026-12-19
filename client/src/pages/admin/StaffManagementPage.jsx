import { useState, useEffect, useCallback } from 'react';
import { UserPlus, Edit3, AlertCircle, CheckCircle2 } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Modal from '../../components/common/Modal';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import api, { getErrorMessage } from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { BHOPAL_AREAS } from '../../utils/constants';

export default function StaffManagementPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [staffList, setStaffList] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    departmentId: '',
    employeeId: '',
    designation: 'Field Officer',
    assignedZones: ['ALL'],
    maxCapacity: 15,
    isAvailable: true,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [staffRes, deptRes] = await Promise.all([
        api.get('/staff'),
        api.get('/departments'),
      ]);
      setStaffList(staffRes.data.staff || []);
      setDepartments(deptRes.data.departments || []);
    } catch {
      setStaffList([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditingStaff(null);
    setForm({
      name: '',
      email: '',
      password: '',
      phone: '',
      departmentId: departments[0]?._id || '',
      employeeId: '',
      designation: 'Field Officer',
      assignedZones: ['ALL'],
      maxCapacity: 15,
      isAvailable: true,
    });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (staff) => {
    setEditingStaff(staff);
    setForm({
      name: staff.userId?.name || '',
      email: staff.userId?.email || '',
      password: '',
      phone: staff.userId?.phone || '',
      departmentId: staff.departmentId?._id || staff.departmentId || '',
      employeeId: staff.employeeId,
      designation: staff.designation || '',
      assignedZones: staff.assignedZones?.length ? staff.assignedZones : ['ALL'],
      maxCapacity: staff.maxCapacity || 15,
      isAvailable: staff.isAvailable !== false,
    });
    setError('');
    setModalOpen(true);
  };

  const toggleZone = (zone) => {
    setForm((prev) => {
      if (zone === 'ALL') {
        return {
          ...prev,
          assignedZones: prev.assignedZones.includes('ALL') ? [] : ['ALL'],
        };
      }
      const cleaned = prev.assignedZones.filter((z) => z !== 'ALL');
      return {
        ...prev,
        assignedZones: cleaned.includes(zone)
          ? cleaned.filter((z) => z !== zone)
          : [...cleaned, zone],
      };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editingStaff) {
        await api.put(`/staff/${editingStaff._id}`, {
          name: form.name,
          phone: form.phone,
          departmentId: form.departmentId,
          designation: form.designation,
          assignedZones: form.assignedZones,
          maxCapacity: form.maxCapacity,
          isAvailable: form.isAvailable,
        });
      } else {
        await api.post('/staff', form);
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-lg bg-[#101719] border border-[#303A3D] text-sm text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]';

  return (
    <DashboardLayout
      title="Field Staff Dispatch"
      subtitle="Municipal field engineers, zone coverage, and active workload capacity"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-[#A5A8A9]">
            {isAdmin
              ? 'Manage field engineers and inspectors across all municipal departments.'
              : 'Field officers assigned to your department.'}
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-sm font-semibold shrink-0"
            >
              <UserPlus className="w-4 h-4" />
              Add Staff Member
            </button>
          )}
        </div>

        {loading ? (
          <LoadingSpinner label="Loading field staff..." />
        ) : staffList.length === 0 ? (
          <EmptyState title="No staff records found" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {staffList.map((s) => {
              const active = s.workload?.activeCount || 0;
              const pct = Math.min(100, Math.round((active / (s.maxCapacity || 15)) * 100));
              return (
                <div
                  key={s._id}
                  className="bg-[#172124] rounded-xl border border-[#303A3D] p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-[#193538] border border-[#23B4AC]/40 text-[#23B4AC] font-bold flex items-center justify-center shrink-0">
                        {s.userId?.name?.charAt(0) || 'S'}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-[#EDEEEF] truncate">
                          {s.userId?.name}
                        </h3>
                        <p className="text-xs text-[#A5A8A9] truncate">{s.designation}</p>
                        <p className="text-[11px] font-mono text-[#23B4AC] font-semibold">
                          {s.employeeId} • {s.departmentId?.code}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase font-semibold border ${
                        s.isAvailable
                          ? 'bg-[#122D2B] text-[#23B4AC] border-[#23B4AC]/40'
                          : 'bg-[#101719] text-[#A5A8A9] border-[#303A3D]'
                      }`}
                    >
                      {s.isAvailable ? 'Available' : 'Busy'}
                    </span>
                  </div>

                  <div className="text-xs text-[#A5A8A9] space-y-1">
                    <p>Division: {s.departmentId?.name}</p>
                    <p>Email: {s.userId?.email}</p>
                    <p>Zones: {(s.assignedZones || ['ALL']).join(', ')}</p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-mono">
                      <span className="text-[#A5A8A9]">ACTIVE LOAD</span>
                      <span className="text-[#EDEEEF] font-bold">
                        {active} / {s.maxCapacity} ({s.workload?.resolvedCount || 0} done)
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#101719] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          pct >= 85 ? 'bg-[#C9A146]' : 'bg-[#23B4AC]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {isAdmin && (
                    <div className="pt-2 border-t border-[#303A3D] flex justify-end">
                      <button
                        type="button"
                        onClick={() => openEdit(s)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#101719] border border-[#303A3D] hover:border-[#23B4AC] text-[#EDEEEF] text-xs font-semibold"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[#23B4AC]" />
                        Edit Staff
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingStaff ? 'Edit Staff Member' : 'Add Field Staff Member'}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-[#2E1A1E] border border-[#F87171]/40 text-[#F87171] text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
                Employee ID *
              </label>
              <input
                type="text"
                required
                disabled={Boolean(editingStaff)}
                value={form.employeeId}
                onChange={(e) =>
                  setForm((f) => ({ ...f, employeeId: e.target.value.toUpperCase() }))
                }
                placeholder="BMC-PWD-109"
                className={`${inputClass} font-mono disabled:opacity-50`}
              />
            </div>
          </div>

          {!editingStaff && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
                  Initial Password *
                </label>
                <input
                  type="password"
                  required
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  className={inputClass}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
                Department *
              </label>
              <select
                required
                value={form.departmentId}
                onChange={(e) => setForm((f) => ({ ...f, departmentId: e.target.value }))}
                className={inputClass}
              >
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
                Designation
              </label>
              <input
                type="text"
                value={form.designation}
                onChange={(e) => setForm((f) => ({ ...f, designation: e.target.value }))}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
                Max Active Load
              </label>
              <input
                type="number"
                min={1}
                value={form.maxCapacity}
                onChange={(e) => setForm((f) => ({ ...f, maxCapacity: Number(e.target.value) }))}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1.5">
              Assigned Bhopal Zones
            </label>
            <div className="flex flex-wrap gap-1.5">
              {['ALL', ...BHOPAL_AREAS].map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => toggleZone(z)}
                  className={`px-2.5 py-1 rounded text-xs font-medium border ${
                    form.assignedZones.includes(z)
                      ? 'bg-[#193538] text-[#23B4AC] border-[#23B4AC]'
                      : 'bg-[#101719] text-[#A5A8A9] border-[#303A3D]'
                  }`}
                >
                  {z}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm font-medium text-[#EDEEEF]">
            <input
              type="checkbox"
              checked={form.isAvailable}
              onChange={(e) => setForm((f) => ({ ...f, isAvailable: e.target.checked }))}
              className="rounded accent-[#23B4AC]"
            />
            Available for auto-assignment
          </label>

          <div className="pt-3 border-t border-[#303A3D] flex flex-col-reverse sm:flex-row justify-end gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="w-full sm:w-auto px-4 py-2 rounded-lg border border-[#303A3D] text-sm font-semibold text-[#A5A8A9]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-sm font-semibold"
            >
              <CheckCircle2 className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Staff'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
