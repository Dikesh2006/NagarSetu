import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, SlidersHorizontal, Eye, Download, Image as ImageIcon, MapPin } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import StatusBadge from '../../components/common/StatusBadge';
import PriorityBadge from '../../components/common/PriorityBadge';
import AiStatusBadge from '../../components/common/AiStatusBadge';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import ComplaintActionModal from '../../components/common/ComplaintActionModal';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import {
  CATEGORIES,
  BHOPAL_AREAS,
  COMPLAINT_STATUS_OPTIONS,
  ACCEPTANCE_META,
  formatDate,
  formatDateTime,
  getMediaUrl,
} from '../../utils/constants';

export default function AdminComplaintsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [complaints, setComplaints] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [selectedComplaint, setSelectedComplaint] = useState(null);

  const [filters, setFilters] = useState({
    search: '',
    category: 'all',
    departmentId: '',
    area: 'all',
    priority: 'all',
    status: 'all',
    aiStatus: 'all',
    startDate: '',
    endDate: '',
    unassignedOnly: false,
    page: 1,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [compRes, deptRes, staffRes] = await Promise.all([
        api.get('/complaints', {
          params: {
            ...filters,
            unassignedOnly: filters.unassignedOnly ? 'true' : undefined,
            limit: 15,
          },
        }),
        api.get('/departments'),
        api.get('/staff'),
      ]);
      setComplaints(compRes.data.complaints || []);
      setPagination(compRes.data.pagination || { page: 1, pages: 1, total: 0 });
      setDepartments(deptRes.data.departments || []);
      setStaffList(staffRes.data.staff || []);
    } catch {
      setComplaints([]);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleExportCSV = async () => {
    try {
      const res = await api.get('/analytics/export', {
        params: {
          status: filters.status,
          category: filters.category,
          startDate: filters.startDate,
          endDate: filters.endDate,
        },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'nagarsetu-complaints.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  };

  const inputClass =
    'px-3 py-2 rounded-lg bg-[#101719] border border-[#303A3D] text-xs text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]';

  return (
    <DashboardLayout
      title="All Complaints"
      subtitle="Search, filter, verify AI results, assign departments, and manage complaint statuses"
    >
      <div className="space-y-5">
        <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#A5A8A9] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={filters.search}
                onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
                placeholder="Search Complaint ID or Citizen Name..."
                className={`w-full pl-9 pr-3 ${inputClass}`}
              />
            </div>

            <select
              value={filters.category}
              onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value, page: 1 }))}
              className={inputClass}
            >
              <option value="all">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>

            {isAdmin && (
              <select
                value={filters.departmentId}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, departmentId: e.target.value, page: 1 }))
                }
                className={inputClass}
              >
                <option value="">All Departments</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name}
                  </option>
                ))}
              </select>
            )}

            <select
              value={filters.area}
              onChange={(e) => setFilters((f) => ({ ...f, area: e.target.value, page: 1 }))}
              className={inputClass}
            >
              <option value="all">All Locations</option>
              {BHOPAL_AREAS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-center">
            <select
              value={filters.priority}
              onChange={(e) => setFilters((f) => ({ ...f, priority: e.target.value, page: 1 }))}
              className={inputClass}
            >
              <option value="all">All Priorities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>

            <select
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}
              className={inputClass}
            >
              <option value="all">All Statuses</option>
              {COMPLAINT_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              value={filters.aiStatus}
              onChange={(e) => setFilters((f) => ({ ...f, aiStatus: e.target.value, page: 1 }))}
              className={inputClass}
            >
              <option value="all">All AI Statuses</option>
              <option value="ai_verified">AI Verified</option>
              <option value="needs_manual_review">Manual Review</option>
              <option value="rejected">AI Rejected</option>
              <option value="duplicates">Potential Duplicates</option>
            </select>

            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value, page: 1 }))}
              className={inputClass}
              title="From Date"
            />

            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value, page: 1 }))}
              className={inputClass}
              title="To Date"
            />

            <div className="flex items-center justify-between gap-2">
              {isAdmin && (
                <label className="inline-flex items-center gap-1.5 text-xs font-mono text-[#C9A146] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={filters.unassignedOnly}
                    onChange={(e) =>
                      setFilters((f) => ({ ...f, unassignedOnly: e.target.checked, page: 1 }))
                    }
                    className="rounded accent-[#C9A146]"
                  />
                  Unassigned
                </label>
              )}
              <button
                type="button"
                onClick={handleExportCSV}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#101719] border border-[#303A3D] hover:border-[#23B4AC] text-[#EDEEEF] text-xs font-mono ml-auto"
              >
                <Download className="w-3.5 h-3.5 text-[#23B4AC]" />
                CSV
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading citizen complaints..." />
        ) : complaints.length === 0 ? (
          <EmptyState
            title="No complaints match these filters"
            description="Adjust date range, AI status, category, or search terms to view records."
          />
        ) : (
          <>
            <div className="hidden xl:block bg-[#172124] rounded-xl border border-[#303A3D] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#101719] border-b border-[#303A3D] text-[10px] font-mono uppercase tracking-wider text-[#A5A8A9]">
                      <th className="py-3.5 px-3.5">ID</th>
                      <th className="py-3.5 px-3">Citizen</th>
                      <th className="py-3.5 px-3">Category</th>
                      <th className="py-3.5 px-3">Description</th>
                      <th className="py-3.5 px-3">Photo</th>
                      <th className="py-3.5 px-3">GPS Location</th>
                      <th className="py-3.5 px-3">Date</th>
                      <th className="py-3.5 px-3">AI Status</th>
                      <th className="py-3.5 px-3">Priority</th>
                      <th className="py-3.5 px-3">Department</th>
                      <th className="py-3.5 px-3">Status</th>
                      <th className="py-3.5 px-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#303A3D]/60 text-xs">
                    {complaints.map((c) => {
                      const coords = c.location?.coordinates || [];
                      const photo = c.images?.[0];
                      return (
                        <tr key={c._id} className="hover:bg-[#101719]/60">
                          <td className="py-3 px-3.5 font-mono font-bold text-[#23B4AC] whitespace-nowrap">
                            <Link to={`/admin/complaints/${c.complaintId}`} className="hover:underline">
                              {c.complaintId}
                            </Link>
                          </td>
                          <td className="py-3 px-3 text-[#EDEEEF] whitespace-nowrap">
                            {c.citizenId?.name || 'Citizen'}
                          </td>
                          <td className="py-3 px-3 text-[#A5A8A9] whitespace-nowrap">
                            {c.category}
                          </td>
                          <td className="py-3 px-3 text-[#EDEEEF] max-w-[200px]">
                            <p className="font-semibold truncate">{c.title}</p>
                            <p className="text-[11px] text-[#A5A8A9] truncate">{c.description}</p>
                          </td>
                          <td className="py-3 px-3">
                            {photo?.url ? (
                              <a
                                href={getMediaUrl(photo.url)}
                                target="_blank"
                                rel="noreferrer"
                                className="block w-12 h-9 rounded overflow-hidden border border-[#303A3D] bg-[#101719]"
                              >
                                <img
                                  src={getMediaUrl(photo.url)}
                                  alt={c.complaintId}
                                  className="w-full h-full object-cover"
                                />
                              </a>
                            ) : (
                              <span className="inline-flex w-12 h-9 rounded border border-[#303A3D] bg-[#101719] items-center justify-center text-[#A5A8A9]">
                                <ImageIcon className="w-3.5 h-3.5" />
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-[#A5A8A9] whitespace-nowrap">
                            <p className="text-[#EDEEEF] font-medium">{c.location?.area}</p>
                            {coords.length === 2 && (
                              <p className="font-mono text-[10px] text-[#23B4AC]">
                                {Number(coords[1]).toFixed(4)}, {Number(coords[0]).toFixed(4)}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-3 font-mono text-[#A5A8A9] whitespace-nowrap">
                            {formatDate(c.submittedAt || c.createdAt)}
                          </td>
                          <td className="py-3 px-3">
                            <AiStatusBadge status={c.aiVerification?.status} />
                          </td>
                          <td className="py-3 px-3">
                            <PriorityBadge priority={c.priority} />
                          </td>
                          <td className="py-3 px-3 text-[#EDEEEF] whitespace-nowrap">
                            {c.departmentId?.name ? (
                              <div className="space-y-0.5">
                                <p className="font-medium">{c.departmentId.name}</p>
                                {(() => {
                                  const accKey = c.departmentAcceptance?.status || 'pending_acceptance';
                                  const acc = ACCEPTANCE_META[accKey] || ACCEPTANCE_META.pending_acceptance;
                                  return (
                                    <span className={`inline-flex px-1.5 py-0.5 rounded border text-[9px] font-semibold ${acc.badgeClass}`}>
                                      {acc.label}
                                    </span>
                                  );
                                })()}
                                {c.assignedAt && (
                                  <p className="text-[10px] font-mono text-[#A5A8A9]">
                                    {formatDateTime(c.assignedAt)}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <span className="text-[#C9A146] font-mono font-semibold">
                                UNASSIGNED
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <StatusBadge status={c.status} />
                          </td>
                          <td className="py-3 px-3.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedComplaint(c)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-[11px] font-semibold"
                              >
                                <SlidersHorizontal className="w-3 h-3" />
                                Manage
                              </button>
                              <Link
                                to={`/admin/complaints/${c.complaintId}`}
                                className="p-1.5 rounded bg-[#101719] border border-[#303A3D] text-[#A5A8A9] hover:text-[#EDEEEF]"
                                title="Open Complaint Details"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Responsive Cards for Laptop/Tablet/Mobile */}
            <div className="xl:hidden grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {complaints.map((c) => {
                const coords = c.location?.coordinates || [];
                const photo = c.images?.[0];
                return (
                  <div
                    key={c._id}
                    className="bg-[#172124] rounded-xl border border-[#303A3D] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#23B4AC]">
                        {c.complaintId}
                      </span>
                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        <AiStatusBadge status={c.aiVerification?.status} />
                        <PriorityBadge priority={c.priority} />
                        <StatusBadge status={c.status} />
                      </div>
                    </div>

                    <div className="flex gap-3">
                      {photo?.url && (
                        <img
                          src={getMediaUrl(photo.url)}
                          alt={c.complaintId}
                          className="w-20 h-16 rounded-lg object-cover border border-[#303A3D] shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#EDEEEF] line-clamp-1">
                          {c.title}
                        </p>
                        <p className="text-xs text-[#A5A8A9] line-clamp-2 mt-0.5">
                          {c.description}
                        </p>
                      </div>
                    </div>

                    <div className="text-xs text-[#A5A8A9] flex flex-wrap items-center justify-between gap-2">
                      <span>
                        {c.citizenId?.name} • {c.category}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#23B4AC]">
                        <MapPin className="w-3 h-3" />
                        {c.location?.area}
                        {coords.length === 2
                          ? ` (${Number(coords[1]).toFixed(3)}, ${Number(coords[0]).toFixed(3)})`
                          : ''}
                      </span>
                    </div>

                    <div className="pt-2 border-t border-[#303A3D] flex items-center justify-between gap-2">
                      <span className="text-xs font-mono text-[#A5A8A9] truncate">
                        {c.departmentId?.name || 'Unassigned'} • {formatDate(c.createdAt)}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedComplaint(c)}
                          className="px-3 py-1.5 rounded-lg bg-[#23B4AC] text-[#060809] text-xs font-semibold"
                        >
                          Manage
                        </button>
                        <Link
                          to={`/admin/complaints/${c.complaintId}`}
                          className="px-3 py-1.5 rounded-lg bg-[#101719] border border-[#303A3D] text-xs font-semibold text-[#EDEEEF]"
                        >
                          Details
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {pagination.pages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#A5A8A9] pt-2">
                <span>
                  PAGE {pagination.page} OF {pagination.pages} ({pagination.total} TOTAL)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
                    className="px-3 py-1.5 rounded-lg bg-[#172124] border border-[#303A3D] text-[#EDEEEF] disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.pages}
                    onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
                    className="px-3 py-1.5 rounded-lg bg-[#172124] border border-[#303A3D] text-[#EDEEEF] disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <ComplaintActionModal
        open={Boolean(selectedComplaint)}
        onClose={() => setSelectedComplaint(null)}
        complaint={selectedComplaint}
        departments={departments}
        staffList={staffList}
        onUpdated={() => loadData()}
      />
    </DashboardLayout>
  );
}
