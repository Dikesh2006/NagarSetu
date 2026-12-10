import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, PlusCircle, MapPin, ArrowRight } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import StatusBadge from '../../components/common/StatusBadge';
import PriorityBadge from '../../components/common/PriorityBadge';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import api from '../../api/axios';
import { formatDate } from '../../utils/constants';

const STATUS_TABS = [
  { key: 'all', label: 'All' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'under_verification', label: 'Under Verification' },
  { key: 'approved', label: 'Approved' },
  { key: 'assigned', label: 'Assigned' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'work_completed', label: 'Work Completed' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'rejected', label: 'Rejected' },
];

export default function MyComplaintsPage() {
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [complaints, setComplaints] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);

  const loadComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/complaints/my', {
        params: { status, search },
      });
      setComplaints(data.complaints || []);
      setSummary(data.summary || {});
    } catch {
      setComplaints([]);
    } finally {
      setLoading(false);
    }
  }, [status, search]);

  useEffect(() => {
    loadComplaints();
  }, [loadComplaints]);

  return (
    <DashboardLayout
      title="My Complaints"
      subtitle="Track every report submitted by your account"
    >
      <div className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-1.5 bg-[#101719] p-1.5 rounded-xl border border-[#303A3D]">
            {STATUS_TABS.map((tab) => {
              const count = tab.key === 'all' ? summary.total : summary[tab.key];
              const active = status === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatus(tab.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#23B4AC] text-[#060809]'
                      : 'text-[#A5A8A9] hover:text-[#EDEEEF] hover:bg-[#172124]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {count !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 rounded font-mono text-[10px] ${
                        active ? 'bg-[#060809]/20 text-[#060809]' : 'bg-[#172124] text-[#A5A8A9]'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#A5A8A9] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, title, area..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#101719] border border-[#303A3D] text-sm text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]"
              />
            </div>
            <Link
              to="/citizen/report"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-sm font-semibold shrink-0"
            >
              <PlusCircle className="w-4 h-4" />
              <span className="hidden sm:inline">Report Issue</span>
            </Link>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading your complaints..." />
        ) : complaints.length === 0 ? (
          <EmptyState
            title="No complaints found"
            description="No reports match this status or search filter."
            action={
              <Link
                to="/citizen/report"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#23B4AC] text-[#060809] text-sm font-semibold"
              >
                <PlusCircle className="w-4 h-4" />
                Submit New Report
              </Link>
            }
          />
        ) : (
          <>
            <div className="hidden md:block bg-[#172124] rounded-xl border border-[#303A3D] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#101719] border-b border-[#303A3D] text-[10px] font-mono uppercase tracking-wider text-[#A5A8A9]">
                      <th className="py-3.5 px-5">Complaint ID</th>
                      <th className="py-3.5 px-4">Issue Title</th>
                      <th className="py-3.5 px-4">Category</th>
                      <th className="py-3.5 px-4">Location</th>
                      <th className="py-3.5 px-4">Submitted</th>
                      <th className="py-3.5 px-4">Priority</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-5 text-right">Timeline</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#303A3D]/60 text-sm">
                    {complaints.map((c) => (
                      <tr key={c._id} className="hover:bg-[#101719]/60 transition-colors">
                        <td className="py-3.5 px-5 font-mono text-xs font-bold text-[#23B4AC]">
                          {c.complaintId}
                        </td>
                        <td className="py-3.5 px-4 font-medium text-[#EDEEEF] max-w-xs truncate">
                          {c.title}
                        </td>
                        <td className="py-3.5 px-4 text-[#A5A8A9] text-xs">{c.category}</td>
                        <td className="py-3.5 px-4 text-[#A5A8A9] text-xs">{c.location?.area}</td>
                        <td className="py-3.5 px-4 text-[#A5A8A9] font-mono text-xs">
                          {formatDate(c.createdAt)}
                        </td>
                        <td className="py-3.5 px-4">
                          <PriorityBadge priority={c.priority} />
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={c.status} />
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <Link
                            to={`/citizen/complaints/${c.complaintId}`}
                            className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-[#23B4AC] hover:underline"
                          >
                            VIEW
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="md:hidden space-y-3">
              {complaints.map((c) => (
                <Link
                  key={c._id}
                  to={`/citizen/complaints/${c.complaintId}`}
                  className="block bg-[#172124] rounded-xl border border-[#303A3D] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#23B4AC]">
                      {c.complaintId}
                    </span>
                    <PriorityBadge priority={c.priority} />
                  </div>
                  <p className="text-sm font-semibold text-[#EDEEEF]">{c.title}</p>
                  <div className="flex items-center justify-between text-xs text-[#A5A8A9]">
                    <span>{c.category}</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#23B4AC]" />
                      {c.location?.area}
                    </span>
                  </div>
                  <div className="pt-2.5 border-t border-[#303A3D] flex items-center justify-between">
                    <StatusBadge status={c.status} />
                    <span className="text-[11px] font-mono text-[#A5A8A9]">
                      {formatDate(c.createdAt)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
