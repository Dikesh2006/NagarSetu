import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  ClipboardList,
  Inbox,
  Wrench,
  CheckCircle2,
  RotateCcw,
  ArrowRight,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import StatusBadge from '../../components/common/StatusBadge';
import PriorityBadge from '../../components/common/PriorityBadge';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { ACCEPTANCE_META, formatDateTime } from '../../utils/constants';

export default function DepartmentDashboardPage() {
  const { user } = useAuth();
  const { socket } = useSocket();

  const [department, setDepartment] = useState(null);
  const [stats, setStats] = useState({
    totalAssigned: 0,
    newComplaints: 0,
    inProgress: 0,
    workCompleted: 0,
    resolved: 0,
    rejectedOrReturned: 0,
  });
  const [recentComplaints, setRecentComplaints] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    try {
      const { data } = await api.get('/complaints/department-dashboard');
      setDepartment(data.department || user?.departmentId || null);
      setStats(data.stats || {});
      setRecentComplaints(data.recentComplaints || []);
    } catch {
      setRecentComplaints([]);
    } finally {
      setLoading(false);
    }
  }, [user?.departmentId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!socket) return;
    const refresh = () => loadDashboard();
    socket.on('complaint:created', refresh);
    socket.on('complaint:updated', refresh);
    return () => {
      socket.off('complaint:created', refresh);
      socket.off('complaint:updated', refresh);
    };
  }, [socket, loadDashboard]);

  return (
    <DashboardLayout
      title={department?.name || user?.departmentId?.name || 'Department Operations'}
      subtitle="Division-isolated civic assignment queue, field progress tracking, and completion reporting"
    >
      {loading ? (
        <LoadingSpinner fullPage label="Loading department assignments..." />
      ) : (
        <div className="space-y-6">
          {/* Division Header Banner */}
          <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#193538] border border-[#23B4AC]/40 text-xs font-mono font-bold text-[#23B4AC]">
                  <Building2 className="w-3.5 h-3.5" />
                  {department?.code || 'DEPT'}
                </span>
                {department?.slaHours && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-[#101719] border border-[#303A3D] text-xs font-mono text-[#A5A8A9]">
                    <Clock className="w-3.5 h-3.5 text-[#C9A146]" />
                    SLA Target: {department.slaHours} hrs
                  </span>
                )}
                {department?.headName && (
                  <span className="text-xs text-[#A5A8A9]">
                    Division Head: <strong className="text-[#EDEEEF]">{department.headName}</strong>
                  </span>
                )}
              </div>
              <p className="text-sm text-[#A5A8A9] max-w-3xl">
                {department?.description ||
                  'Authorized department workspace. Only issues assigned to this division are visible.'}
              </p>
              {Array.isArray(department?.handledIssues) && department.handledIssues.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] font-mono uppercase text-[#A5A8A9] mr-1">
                    Handled Scope:
                  </span>
                  {department.handledIssues.map((issue) => (
                    <span
                      key={issue}
                      className="px-2 py-0.5 rounded bg-[#101719] border border-[#303A3D] text-[11px] text-[#EDEEEF]"
                    >
                      {issue}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <Link
              to="/department/complaints"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-sm font-semibold shrink-0"
            >
              Open Work Queue
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* 5 Core Department Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-5">
              <div className="flex items-center justify-between text-[#A5A8A9] mb-2">
                <span className="text-[11px] font-mono uppercase">Total Assigned</span>
                <ClipboardList className="w-4 h-4 text-[#23B4AC]" />
              </div>
              <p className="text-3xl font-bold text-[#EDEEEF]">{stats.totalAssigned ?? 0}</p>
              <p className="text-[11px] text-[#A5A8A9] mt-1">All complaints routed to division</p>
            </div>

            <div className="bg-[#172124] rounded-xl border border-[#C9A146]/45 p-5">
              <div className="flex items-center justify-between text-[#C9A146] mb-2">
                <span className="text-[11px] font-mono uppercase">New Complaints</span>
                <Inbox className="w-4 h-4" />
              </div>
              <p className="text-3xl font-bold text-[#C9A146]">{stats.newComplaints ?? 0}</p>
              <p className="text-[11px] text-[#A5A8A9] mt-1">Pending department acceptance</p>
            </div>

            <div className="bg-[#172124] rounded-xl border border-[#23B4AC]/45 p-5">
              <div className="flex items-center justify-between text-[#23B4AC] mb-2">
                <span className="text-[11px] font-mono uppercase">In Progress</span>
                <Wrench className="w-4 h-4" />
              </div>
              <p className="text-3xl font-bold text-[#23B4AC]">{stats.inProgress ?? 0}</p>
              <p className="text-[11px] text-[#A5A8A9] mt-1">
                {stats.workCompleted > 0
                  ? `${stats.workCompleted} awaiting admin verify`
                  : 'Accepted & active field work'}
              </p>
            </div>

            <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-5">
              <div className="flex items-center justify-between text-[#23B4AC] mb-2">
                <span className="text-[11px] font-mono uppercase">Resolved</span>
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <p className="text-3xl font-bold text-[#EDEEEF]">{stats.resolved ?? 0}</p>
              <p className="text-[11px] text-[#A5A8A9] mt-1">Verified & closed by Admin</p>
            </div>

            <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-5">
              <div className="flex items-center justify-between text-[#F87171] mb-2">
                <span className="text-[11px] font-mono uppercase">Rejected / Returned</span>
                <RotateCcw className="w-4 h-4" />
              </div>
              <p className="text-3xl font-bold text-[#F87171]">{stats.rejectedOrReturned ?? 0}</p>
              <p className="text-[11px] text-[#A5A8A9] mt-1">Returned or closed invalid</p>
            </div>
          </div>

          {/* Assigned Queue Table */}
          <div className="bg-[#172124] rounded-xl border border-[#303A3D] overflow-hidden">
            <div className="px-6 py-4 bg-[#101719] border-b border-[#303A3D] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#23B4AC]" />
                <h2 className="text-sm font-bold text-[#EDEEEF]">
                  Assigned Division Complaints
                </h2>
              </div>
              <Link
                to="/department/complaints"
                className="text-xs font-semibold text-[#23B4AC] hover:underline"
              >
                View All Assigned →
              </Link>
            </div>

            {recentComplaints.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  title="No complaints assigned yet"
                  description="Complaints assigned to your department by Municipal Admin or automated routing will appear here."
                />
              </div>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#303A3D] text-[10px] font-mono uppercase tracking-wider text-[#A5A8A9]">
                        <th className="py-3 px-4">ID</th>
                        <th className="py-3 px-4">Issue</th>
                        <th className="py-3 px-4">Location</th>
                        <th className="py-3 px-4">Priority</th>
                        <th className="py-3 px-4">Acceptance</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Assigned At</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#303A3D]/60 text-sm">
                      {recentComplaints.map((c) => {
                        const accKey = c.departmentAcceptance?.status || 'pending_acceptance';
                        const acc = ACCEPTANCE_META[accKey] || ACCEPTANCE_META.pending_acceptance;
                        return (
                          <tr key={c._id} className="hover:bg-[#101719]/60">
                            <td className="py-3 px-4 font-mono text-xs text-[#23B4AC] font-semibold whitespace-nowrap">
                              {c.complaintId}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-[#EDEEEF] line-clamp-1 max-w-xs">
                                {c.title}
                              </p>
                              <p className="text-[11px] text-[#A5A8A9]">{c.category}</p>
                            </td>
                            <td className="py-3 px-4 text-xs text-[#A5A8A9]">
                              {c.location?.area || 'Bhopal'}
                            </td>
                            <td className="py-3 px-4">
                              <PriorityBadge priority={c.priority} />
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-medium whitespace-nowrap ${acc.badgeClass}`}
                              >
                                {acc.label}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <StatusBadge status={c.status} />
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-[#A5A8A9] whitespace-nowrap">
                              {formatDateTime(c.assignedAt || c.createdAt)}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <Link
                                to={`/department/complaints/${c._id}`}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-xs font-semibold"
                              >
                                Open
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="md:hidden divide-y divide-[#303A3D]/60">
                  {recentComplaints.map((c) => {
                    const accKey = c.departmentAcceptance?.status || 'pending_acceptance';
                    const acc = ACCEPTANCE_META[accKey] || ACCEPTANCE_META.pending_acceptance;
                    return (
                      <Link
                        key={c._id}
                        to={`/department/complaints/${c._id}`}
                        className="block p-4 space-y-2.5 hover:bg-[#101719]/60"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-[#23B4AC]">
                            {c.complaintId}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <PriorityBadge priority={c.priority} />
                            <StatusBadge status={c.status} />
                          </div>
                        </div>
                        <p className="text-sm font-semibold text-[#EDEEEF] line-clamp-1">
                          {c.title}
                        </p>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#A5A8A9]">
                          <span>{c.location?.area || 'Bhopal'}</span>
                          <span className={`inline-flex px-2 py-0.5 rounded border text-[10px] font-medium ${acc.badgeClass}`}>
                            {acc.label}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
