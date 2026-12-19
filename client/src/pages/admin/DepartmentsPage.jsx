import { useState, useEffect, useCallback } from 'react';
import { Building2, Plus, Edit3, Clock, CheckCircle2, AlertCircle, KeyRound } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Modal from '../../components/common/Modal';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import api, { getErrorMessage } from '../../api/axios';
import { CATEGORIES, BHOPAL_AREAS } from '../../utils/constants';

export default function DepartmentsPage() {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [deptComplaintsModal, setDeptComplaintsModal] = useState(null);
  const [deptComplaints, setDeptComplaints] = useState([]);

  const [form, setForm] = useState({
    name: '',
    code: '',
    description: '',
    categories: [],
    handledIssuesText: '',
    coverageAreas: ['ALL'],
    headName: '',
    contactEmail: '',
    contactPhone: '',
    slaHours: 48,
    priorityBoost: 0,
    isActive: true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Admin-only Department Account Provisioning
  const [accountModalDept, setAccountModalDept] = useState(null);
  const [accountForm, setAccountForm] = useState({
    name: '',
    email: '',
    password: '',
    employeeId: '',
    designation: 'Division Officer',
  });
  const [accountSaving, setAccountSaving] = useState(false);
  const [accountMsg, setAccountMsg] = useState('');
  const [accountError, setAccountError] = useState('');

  const loadDepartments = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/departments');
      setDepartments(data.departments || []);
    } catch {
      setDepartments([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  const openCreate = () => {
    setEditingDept(null);
    setForm({
      name: '',
      code: '',
      description: '',
      categories: [CATEGORIES[0].name],
      handledIssuesText: '',
      coverageAreas: ['ALL'],
      headName: '',
      contactEmail: '',
      contactPhone: '',
      slaHours: 48,
      priorityBoost: 0,
      isActive: true,
    });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (dept) => {
    setEditingDept(dept);
    setForm({
      name: dept.name,
      code: dept.code,
      description: dept.description || '',
      categories: dept.categories || [],
      handledIssuesText: (dept.handledIssues || []).join(', '),
      coverageAreas: dept.coverageAreas?.length ? dept.coverageAreas : ['ALL'],
      headName: dept.headName || '',
      contactEmail: dept.contactEmail || '',
      contactPhone: dept.contactPhone || '',
      slaHours: dept.slaHours || 48,
      priorityBoost: dept.priorityBoost || 0,
      isActive: dept.isActive !== false,
    });
    setError('');
    setModalOpen(true);
  };

  const openAccountModal = (dept) => {
    setAccountModalDept(dept);
    setAccountForm({
      name: `${dept.code} Operations Officer`,
      email: '',
      password: '',
      employeeId: `BMC-${dept.code}-${Math.floor(100 + Math.random() * 899)}`,
      designation: `${dept.code} Division Officer`,
    });
    setAccountMsg('');
    setAccountError('');
  };

  const handleProvisionAccount = async (e) => {
    e.preventDefault();
    if (!accountModalDept) return;
    setAccountSaving(true);
    setAccountMsg('');
    setAccountError('');
    try {
      await api.post('/staff', {
        ...accountForm,
        departmentId: accountModalDept._id,
        assignedZones: ['ALL'],
      });
      setAccountMsg(
        `Department account provisioned for ${accountModalDept.name}. Officer can now log in at /department/login.`
      );
      loadDepartments();
    } catch (err) {
      setAccountError(getErrorMessage(err));
    } finally {
      setAccountSaving(false);
    }
  };

  const viewDeptComplaints = async (dept) => {
    setDeptComplaintsModal(dept);
    try {
      const { data } = await api.get('/complaints', {
        params: { departmentId: dept._id, limit: 20 },
      });
      setDeptComplaints(data.complaints || []);
    } catch {
      setDeptComplaints([]);
    }
  };

  const toggleSelection = (field, val) => {
    setForm((prev) => {
      const current = prev[field] || [];
      if (val === 'ALL' && field === 'coverageAreas') {
        return { ...prev, coverageAreas: current.includes('ALL') ? [] : ['ALL'] };
      }
      const cleaned =
        field === 'coverageAreas' ? current.filter((x) => x !== 'ALL') : current;
      const next = cleaned.includes(val)
        ? cleaned.filter((x) => x !== val)
        : [...cleaned, val];
      return { ...prev, [field]: next };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        handledIssues: form.handledIssuesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      delete payload.handledIssuesText;

      if (editingDept) {
        await api.put(`/departments/${editingDept._id}`, payload);
      } else {
        await api.post('/departments', payload);
      }
      setModalOpen(false);
      loadDepartments();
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
      title="Departments"
      subtitle="Municipal divisions, category routing rules, coverage sectors, and SLA targets"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-[#A5A8A9]">
            Active divisions automatically receive matching complaints via the routing engine.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-sm font-semibold shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Department
          </button>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading municipal divisions..." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {departments.map((dept) => (
              <div
                key={dept._id}
                className="bg-[#172124] rounded-xl border border-[#303A3D] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-[#101719] border border-[#303A3D] text-[#23B4AC] flex items-center justify-center shrink-0">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-[#EDEEEF]">{dept.name}</h3>
                        <span className="text-[11px] font-mono text-[#A5A8A9]">
                          {dept.code} • SLA {dept.slaHours}h
                        </span>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase font-semibold border ${
                        dept.isActive
                          ? 'bg-[#122D2B] text-[#23B4AC] border-[#23B4AC]/40'
                          : 'bg-[#101719] text-[#A5A8A9] border-[#303A3D]'
                      }`}
                    >
                      {dept.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  <p className="text-xs text-[#A5A8A9] line-clamp-2">{dept.description}</p>

                  <div className="flex flex-wrap gap-1.5">
                    {(dept.categories || []).map((cat) => (
                      <span
                        key={cat}
                        className="px-2 py-0.5 rounded bg-[#101719] border border-[#303A3D] text-[#EDEEEF] text-[11px]"
                      >
                        {cat}
                      </span>
                    ))}
                    {(dept.handledIssues || []).map((issue) => (
                      <span
                        key={issue}
                        className="px-2 py-0.5 rounded bg-[#193538]/50 border border-[#23B4AC]/30 text-[#23B4AC] text-[10px]"
                      >
                        {issue}
                      </span>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#303A3D] text-center">
                    <div className="p-2 rounded-lg bg-[#101719] border border-[#303A3D]/60">
                      <p className="text-[10px] font-mono text-[#A5A8A9]">TOTAL</p>
                      <p className="text-base font-bold text-[#EDEEEF]">
                        {dept.metrics?.total || 0}
                      </p>
                    </div>
                    <div className="p-2 rounded-lg bg-[#101719] border border-[#C9A146]/30">
                      <p className="text-[10px] font-mono text-[#C9A146]">PENDING ACC</p>
                      <p className="text-base font-bold text-[#C9A146]">
                        {dept.metrics?.pendingAcceptance || 0}
                      </p>
                    </div>
                    <div className="p-2 rounded-lg bg-[#101719] border border-[#23B4AC]/30">
                      <p className="text-[10px] font-mono text-[#23B4AC]">RESOLVED</p>
                      <p className="text-base font-bold text-[#23B4AC]">
                        {dept.metrics?.resolutionRate || 0}%
                      </p>
                    </div>
                  </div>
                  {(dept.metrics?.workCompleted > 0 || dept.metrics?.returned > 0) && (
                    <div className="flex flex-wrap gap-2 text-[10px] font-mono">
                      {dept.metrics?.workCompleted > 0 && (
                        <span className="px-2 py-0.5 rounded bg-[#163136] text-[#38BDF8] border border-[#38BDF8]/40">
                          {dept.metrics.workCompleted} Awaiting Admin Close
                        </span>
                      )}
                      {dept.metrics?.returned > 0 && (
                        <span className="px-2 py-0.5 rounded bg-[#2E1A1E] text-[#F87171] border border-[#F87171]/40">
                          {dept.metrics.returned} Returned
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[#303A3D] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#A5A8A9] font-mono inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#C9A146]" />
                    TAT: {dept.metrics?.avgResolutionHours || 0}h • {dept.staffCount || 0} Officers
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openAccountModal(dept)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#101719] border border-[#303A3D] hover:border-[#C9A146] font-semibold text-[#C9A146]"
                      title="Provision Department Login Account"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Login
                    </button>
                    <button
                      type="button"
                      onClick={() => viewDeptComplaints(dept)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#101719] border border-[#303A3D] hover:border-[#23B4AC] font-semibold text-[#EDEEEF]"
                    >
                      Queue
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(dept)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#23B4AC] text-[#060809] font-semibold hover:bg-[#1D9B94]"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingDept ? `Edit ${editingDept.name}` : 'Create Municipal Department'}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-[#2E1A1E] border border-[#F87171]/40 text-[#F87171] text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
                Department Name *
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
                Code *
              </label>
              <input
                type="text"
                required
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                placeholder="PWD"
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
              Description
            </label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1.5">
              Handled Issue Categories
            </label>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => {
                const selected = form.categories.includes(c.name);
                return (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => toggleSelection('categories', c.name)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      selected
                        ? 'bg-[#23B4AC] text-[#060809] border-[#23B4AC]'
                        : 'bg-[#101719] text-[#A5A8A9] border-[#303A3D]'
                    }`}
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
              Handled Sub-Issues (comma-separated)
            </label>
            <input
              type="text"
              value={form.handledIssuesText}
              onChange={(e) => setForm((f) => ({ ...f, handledIssuesText: e.target.value }))}
              placeholder="e.g. Potholes, Damaged Roads, Broken Footpaths"
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1.5">
              Coverage Areas (Bhopal)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {['ALL', ...BHOPAL_AREAS].map((area) => {
                const selected = form.coverageAreas.includes(area);
                return (
                  <button
                    key={area}
                    type="button"
                    onClick={() => toggleSelection('coverageAreas', area)}
                    className={`px-2.5 py-1 rounded text-xs font-medium border ${
                      selected
                        ? 'bg-[#193538] text-[#23B4AC] border-[#23B4AC]'
                        : 'bg-[#101719] text-[#A5A8A9] border-[#303A3D]'
                    }`}
                  >
                    {area === 'ALL' ? 'All Bhopal Wards' : area}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
                Department Head
              </label>
              <input
                type="text"
                value={form.headName}
                onChange={(e) => setForm((f) => ({ ...f, headName: e.target.value }))}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
                SLA Hours
              </label>
              <input
                type="number"
                value={form.slaHours}
                onChange={(e) => setForm((f) => ({ ...f, slaHours: Number(e.target.value) }))}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
                Priority Boost (-20 to +25)
              </label>
              <input
                type="number"
                min={-20}
                max={25}
                value={form.priorityBoost}
                onChange={(e) =>
                  setForm((f) => ({ ...f, priorityBoost: Number(e.target.value) }))
                }
                className={inputClass}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm font-medium text-[#EDEEEF]">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
              className="rounded accent-[#23B4AC]"
            />
            Department Active (eligible for automated routing)
          </label>

          <div className="pt-3 border-t border-[#303A3D] flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-[#303A3D] text-sm font-semibold text-[#A5A8A9]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-sm font-semibold"
            >
              <CheckCircle2 className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Department'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deptComplaintsModal)}
        onClose={() => setDeptComplaintsModal(null)}
        title={`${deptComplaintsModal?.name || ''} — Active Queue`}
        size="lg"
      >
        {deptComplaints.length === 0 ? (
          <p className="text-sm text-[#A5A8A9] py-6 text-center">
            No complaints currently assigned to this department.
          </p>
        ) : (
          <div className="divide-y divide-[#303A3D]">
            {deptComplaints.map((c) => (
              <div
                key={c._id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-mono font-bold text-[#23B4AC]">{c.complaintId}</p>
                  <p className="text-sm font-medium text-[#EDEEEF] truncate">{c.title}</p>
                  <p className="text-xs text-[#A5A8A9]">{c.location?.area}</p>
                </div>
                <span className="self-start sm:self-center px-2.5 py-1 rounded bg-[#101719] border border-[#303A3D] text-xs font-mono uppercase text-[#EDEEEF] shrink-0">
                  {c.status.replace(/_/g, ' ')}
                </span>
              </div>
            ))}
          </div>
        )}
      </Modal>
      <Modal
        open={Boolean(accountModalDept)}
        onClose={() => setAccountModalDept(null)}
        title={`Provision Login Account — ${accountModalDept?.name || ''}`}
      >
        <form onSubmit={handleProvisionAccount} className="space-y-4">
          {accountError && (
            <div className="p-3 rounded-lg bg-[#2E1A1E] border border-[#F87171]/40 text-[#F87171] text-xs">
              {accountError}
            </div>
          )}
          {accountMsg && (
            <div className="p-3 rounded-lg bg-[#193538] border border-[#23B4AC]/45 text-[#23B4AC] text-xs">
              {accountMsg}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
                Officer Name *
              </label>
              <input
                type="text"
                required
                value={accountForm.name}
                onChange={(e) => setAccountForm((a) => ({ ...a, name: e.target.value }))}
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
                value={accountForm.employeeId}
                onChange={(e) =>
                  setAccountForm((a) => ({ ...a, employeeId: e.target.value.toUpperCase() }))
                }
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
              Login Email *
            </label>
            <input
              type="email"
              required
              value={accountForm.email}
              onChange={(e) => setAccountForm((a) => ({ ...a, email: e.target.value }))}
              placeholder="officer@nagarsetu.gov.in"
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
              minLength={6}
              value={accountForm.password}
              onChange={(e) => setAccountForm((a) => ({ ...a, password: e.target.value }))}
              placeholder="Minimum 6 characters"
              className={inputClass}
            />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAccountModalDept(null)}
              className="px-4 py-2 rounded-lg border border-[#303A3D] text-xs text-[#A5A8A9]"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={accountSaving}
              className="px-4 py-2 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-xs font-semibold"
            >
              {accountSaving ? 'Provisioning...' : 'Create Department Login'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
