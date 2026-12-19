import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, MapPin, Image as ImageIcon, ExternalLink } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import StatusBadge from '../../components/common/StatusBadge';
import PriorityBadge from '../../components/common/PriorityBadge';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import {
  ACCEPTANCE_META,
  PRIORITY_OPTIONS,
  formatDateTime,
  getMediaUrl,
} from '../../utils/constants';

const DEPT_TABS = [
  { key: 'all', label: 'All Assigned' },
  { key: 'pending_acceptance', label: 'New / Pending Accept' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'work_completed', label: 'Work Completed' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'returned', label: 'Returned / Rejected' },
];

export default function DepartmentComplaintsPage() {
  const { user } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('all');
  const [priority, setPriority] = useState('all');
  const [search, setSearch] = useState('');

  const loadComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const params = { limit: 60 };
      if (priority !== 'all') params.priority = priority;
      if (search.trim()) params.search = search.trim();

      if (tab === 'pending_acceptance') {
        params.acceptanceStatus = 'pending_acceptance';
      } else if (tab === 'returned') {
        params.acceptanceStatus = 'returned';
      } else if (tab !== 'all') {
        params.status = tab;
      }

      const { data } = await api.get('/complaints', { params });
      setComplaints(data.complaints || []);
    } catch {
      setComplaints([]);
    } finally {
      setLoading(false);
    }
  }, [tab, priority, search]);

  useEffect(() => {
    loadComplaints();
  }, [loadComplaints]);

  return (
    <DashboardLayout
      title={`${user?.departmentId?.name || 'Department'} — Assigned Queue`}
      subtitle="Inspect assigned incidents, accept work, update progress, and upload camera evidence"
    >
      <div className="space-y-5">
        {/* Filter Tabs + Search */}
        <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            {DEPT_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
                  tab === t.key
                    ? 'bg-[#23B4AC] text-[#060809] border-[#23B4AC]'
                    : 'bg-[#101719] text-[#A5A8A9] border-[#303A3D] hover:text-[#EDEEEF]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="md:col-span-3 relative">
              <Search className="w-4 h-4 text-[#A5A8A9] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by Complaint ID, issue title, or Bhopal locality..."
                className="w-full pl-9 pr-3.5 py-2 rounded-lg bg-[#101719] border border-[#303A3D] text-sm text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]"
              />
            </div>

            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#101719] border border-[#303A3D] text-sm text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]"
            >
              <option value="all">All Priorities</option>
              {PRIORITY_OPTIONS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="bg-[#172124] rounded-xl border border-[#303A3D] overflow-hidden">
          {loading ? (
            <LoadingSpinner label="Fetching assigned department complaints..." />
          ) : complaints.length === 0 ? (
            <div className="p-8">
              <EmptyState
                title="No matching complaints"
                description="No complaints assigned to your department matched the active filters."
              />
            </div>
          ) : (
            <>
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#101719] border-b border-[#303A3D] text-[10px] font-mono uppercase tracking-wider text-[#A5A8A9]">
                      <th className="py-3.5 px-4">Complaint ID</th>
                      <th className="py-3.5 px-4">Photo</th>
                      <th className="py-3.5 px-4">Issue &amp; Instructions</th>
                      <th className="py-3.5 px-4">Location &amp; GPS</th>
                      <th className="py-3.5 px-4">Priority</th>
                      <th className="py-3.5 px-4">Acceptance</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4">Assigned</th>
                      <th className="py-3.5 px-4 text-right">Manage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#303A3D]/60 text-sm">
                    {complaints.map((c) => {
                      const accKey = c.departmentAcceptance?.status || 'pending_acceptance';
                      const acc = ACCEPTANCE_META[accKey] || ACCEPTANCE_META.pending_acceptance;
                      const thumb = c.images?.[0]?.url;
                      const lat = c.location?.coordinates?.[1];
                      const lng = c.location?.coordinates?.[0];

                      return (
                        <tr key={c._id} className="hover:bg-[#101719]/60 align-top">
                          <td className="py-3.5 px-4 font-mono text-xs font-bold text-[#23B4AC] whitespace-nowrap">
                            {c.complaintId}
                          </td>
                          <td className="py-3.5 px-4">
                            {thumb ? (
                              <img
                                src={getMediaUrl(thumb)}
                                alt={c.title}
                                className="w-12 h-9 object-cover rounded border border-[#303A3D]"
                              />
                            ) : (
                              <div className="w-12 h-9 rounded border border-[#303A3D] bg-[#101719] flex items-center justify-center text-[#A5A8A9]">
                                <ImageIcon className="w-4 h-4" />
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 max-w-xs">
                            <p className="font-semibold text-[#EDEEEF] line-clamp-1">{c.title}</p>
                            <p className="text-xs text-[#A5A8A9] line-clamp-1">
                              {c.category} • {c.subcategory}
                            </p>
                            {c.assignmentInstructions && (
                              <p className="text-[11px] text-[#C9A146] mt-1 line-clamp-1">
                                Note: {c.assignmentInstructions}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-xs">
                            <p className="text-[#EDEEEF] inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-[#23B4AC]" />
                              {c.location?.area || 'Bhopal'}
                            </p>
                            {lat !== undefined && lng !== undefined && (
                              <p className="font-mono text-[10px] text-[#A5A8A9]">
                                {Number(lat).toFixed(4)}, {Number(lng).toFixed(4)}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <PriorityBadge priority={c.priority} />
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-medium whitespace-nowrap ${acc.badgeClass}`}
                            >
                              {acc.label}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusBadge status={c.status} />
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-[#A5A8A9] whitespace-nowrap">
                            {formatDateTime(c.assignedAt || c.createdAt)}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <Link
                              to={`/department/complaints/${c._id}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-xs font-semibold"
                            >
                              Details
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="lg:hidden divide-y divide-[#303A3D]/60">
                {complaints.map((c) => {
                  const accKey = c.departmentAcceptance?.status || 'pending_acceptance';
                  const acc = ACCEPTANCE_META[accKey] || ACCEPTANCE_META.pending_acceptance;
                  const thumb = c.images?.[0]?.url;
                  return (
                    <div key={c._id} className="p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#23B4AC]">
                          {c.complaintId}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <PriorityBadge priority={c.priority} />
                          <StatusBadge status={c.status} />
                        </div>
                      </div>
                      <div className="flex gap-3">
                        {thumb && (
                          <img
                            src={getMediaUrl(thumb)}
                            alt={c.title}
                            className="w-16 h-14 object-cover rounded-lg border border-[#303A3D] shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#EDEEEF] line-clamp-1">
                            {c.title}
                          </p>
                          <p className="text-xs text-[#A5A8A9]">
                            {c.category} • {c.location?.area || 'Bhopal'}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className={`inline-flex px-2 py-0.5 rounded border text-[10px] font-medium ${acc.badgeClass}`}>
                          {acc.label}
                        </span>
                        <Link
                          to={`/department/complaints/${c._id}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#23B4AC] text-[#060809] text-xs font-semibold"
                        >
                          Details
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
