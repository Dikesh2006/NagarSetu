import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, SlidersHorizontal, Eye, Inbox } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import StatusBadge from '../../components/common/StatusBadge';
import PriorityBadge from '../../components/common/PriorityBadge';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import ComplaintActionModal from '../../components/common/ComplaintActionModal';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../utils/constants';

export default function PriorityIssuesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [complaints, setComplaints] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [tab, setTab] = useState('urgent');
  const [loading, setLoading] = useState(true);
  const [selectedComplaint, setSelectedComplaint] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [compRes, deptRes, staffRes] = await Promise.all([
        api.get('/complaints', {
          params: {
            sortBy: 'priorityScore',
            sortOrder: 'desc',
            limit: 60,
            unassignedOnly: tab === 'unassigned' ? 'true' : undefined,
          },
        }),
        api.get('/departments'),
        api.get('/staff'),
      ]);

      const all = compRes.data.complaints || [];
      const filtered =
        tab === 'urgent'
          ? all.filter(
              (c) =>
                ['critical', 'high'].includes(c.priority) &&
                !['resolved', 'rejected'].includes(c.status)
            )
          : all;
      setComplaints(filtered);
      setDepartments(deptRes.data.departments || []);
      setStaffList(staffRes.data.staff || []);
    } catch {
      setComplaints([]);
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <DashboardLayout
      title="Priority Escalation Queue"
      subtitle="High-urgency incidents ranked by deterministic score and unassigned triage items"
    >
      <div className="space-y-5">
        <div className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex bg-[#101719] p-1 rounded-lg border border-[#303A3D] gap-1">
          <button
            type="button"
            onClick={() => setTab('urgent')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-md text-xs font-semibold ${
              tab === 'urgent' ? 'bg-[#C9A146] text-[#060809]' : 'text-[#A5A8A9]'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Critical & High Priority</span>
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setTab('unassigned')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-md text-xs font-semibold ${
                tab === 'unassigned' ? 'bg-[#23B4AC] text-[#060809]' : 'text-[#A5A8A9]'
              }`}
            >
              <Inbox className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Unassigned Queue</span>
            </button>
          )}
        </div>

        {loading ? (
          <LoadingSpinner label="Evaluating priority queue..." />
        ) : complaints.length === 0 ? (
          <EmptyState
            title="No escalated issues in this queue"
            description="All critical/high priority or unassigned issues have been triaged."
          />
        ) : (
          <div className="space-y-3">
            {complaints.map((c) => (
              <div
                key={c._id}
                className="bg-[#172124] rounded-xl border border-[#303A3D] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#23B4AC]">
                      {c.complaintId}
                    </span>
                    <PriorityBadge priority={c.priority} />
                    <span className="px-2 py-0.5 rounded bg-[#101719] border border-[#303A3D] text-[#EDEEEF] font-mono text-[11px] font-bold">
                      SCORE: {c.priorityScore}/100
                    </span>
                    <StatusBadge status={c.status} />
                  </div>
                  <h3 className="text-base font-semibold text-[#EDEEEF]">{c.title}</h3>
                  <p className="text-xs text-[#A5A8A9]">
                    {c.category} • {c.location?.area} • {c.departmentId?.name || 'Unassigned Queue'} •{' '}
                    {formatDate(c.createdAt)}
                  </p>
                  {c.isPotentialDuplicate && (
                    <p className="text-xs font-mono text-[#C9A146]">
                      Flagged with {c.potentialDuplicates?.length || 1} nearby duplicate report(s)
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedComplaint(c)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-xs font-semibold"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    Triage / Assign
                  </button>
                  <Link
                    to={`/admin/complaints/${c.complaintId}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#101719] border border-[#303A3D] text-xs font-semibold text-[#EDEEEF] hover:border-[#23B4AC]"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Inspect
                  </Link>
                </div>
              </div>
            ))}
          </div>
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
