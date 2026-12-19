import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  SlidersHorizontal,
  Radio,
  AlertTriangle,
  CheckCircle2,
  Activity,
  Bot,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
  Legend,
} from 'recharts';
import DashboardLayout from '../../components/layout/DashboardLayout';
import CityIssueMap from '../../components/map/CityIssueMap';
import StatusBadge from '../../components/common/StatusBadge';
import PriorityBadge from '../../components/common/PriorityBadge';
import AiStatusBadge from '../../components/common/AiStatusBadge';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ComplaintActionModal from '../../components/common/ComplaintActionModal';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';

const DARK_TOOLTIP_STYLE = {
  backgroundColor: '#101719',
  border: '1px solid #303A3D',
  borderRadius: '8px',
  color: '#EDEEEF',
  fontSize: '12px',
};

export default function AdminOverviewPage() {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState(null);
  const [recentComplaints, setRecentComplaints] = useState([]);
  const [mapData, setMapData] = useState({ complaints: [], hotspots: [] });
  const [departments, setDepartments] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedComplaint, setSelectedComplaint] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const [anaRes, compRes, mapRes, deptRes, staffRes] = await Promise.all([
        api.get('/analytics/admin'),
        api.get('/complaints', { params: { limit: 7 } }),
        api.get('/complaints/map'),
        api.get('/departments'),
        api.get('/staff'),
      ]);
      setAnalytics(anaRes.data);
      setRecentComplaints(compRes.data.complaints || []);
      setMapData({
        complaints: mapRes.data.complaints || [],
        hotspots: mapRes.data.hotspots || [],
      });
      setDepartments(deptRes.data.departments || []);
      setStaffList(staffRes.data.staff || []);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const ov = analytics?.overview || {};

  return (
    <DashboardLayout
      title={
        user?.role === 'staff'
          ? `${user?.departmentId?.name || 'Department'} Operations`
          : 'City Operations'
      }
      subtitle="Urban command panel • Live Bhopal civic telemetry & dispatch"
    >
      {loading ? (
        <LoadingSpinner fullPage label="Initializing City Operations..." />
      ) : (
        <div className="space-y-6">
          {/* Command Header Strip */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-2 border-b border-[#303A3D]">
            <div>
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-[#101719] border border-[#303A3D] text-[11px] font-mono text-[#23B4AC] mb-2">
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                LIVE CITY STATUS: OPERATIONAL • {mapData.hotspots.length} HOTSPOT(S)
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold text-[#EDEEEF] tracking-tight">
                City Operations
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/admin/ai-verification"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#2C2617] border border-[#C9A146]/45 text-[#C9A146] text-xs font-mono font-semibold hover:bg-[#3A311D] transition-colors"
              >
                <Bot className="w-3.5 h-3.5" />
                {ov.manualVerificationReports ?? 0} MANUAL VERIFICATION
              </Link>
              <Link
                to="/admin/complaints"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-xs font-semibold transition-colors"
              >
                All Complaints
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Real MongoDB Operations Telemetry Strip (All 7 Required Stats) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-4">
              <p className="text-[10px] font-mono uppercase text-[#A5A8A9]">Total Complaints</p>
              <p className="text-2xl font-bold text-[#EDEEEF] mt-1">{ov.totalReports ?? 0}</p>
            </div>
            <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-4">
              <p className="text-[10px] font-mono uppercase text-[#C9A146]">Pending</p>
              <p className="text-2xl font-bold text-[#C9A146] mt-1">{ov.pendingReports ?? 0}</p>
            </div>
            <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-4">
              <p className="text-[10px] font-mono uppercase text-[#23B4AC]">AI Verified</p>
              <p className="text-2xl font-bold text-[#23B4AC] mt-1">
                {ov.aiVerifiedReports ?? 0}
              </p>
            </div>
            <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-4">
              <p className="text-[10px] font-mono uppercase text-[#23B4AC]">In Progress</p>
              <p className="text-2xl font-bold text-[#EDEEEF] mt-1">
                {ov.inProgressReports ?? 0}
              </p>
            </div>
            <div className="bg-[#172124] rounded-xl border border-[#23B4AC]/40 p-4">
              <p className="text-[10px] font-mono uppercase text-[#23B4AC]">Resolved</p>
              <p className="text-2xl font-bold text-[#23B4AC] mt-1">{ov.resolvedReports ?? 0}</p>
            </div>
            <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-4">
              <p className="text-[10px] font-mono uppercase text-[#F87171]">Rejected</p>
              <p className="text-2xl font-bold text-[#F87171] mt-1">{ov.rejectedReports ?? 0}</p>
            </div>
            <div className="bg-[#101719] rounded-xl border border-[#C9A146]/45 p-4 col-span-2 sm:col-span-1">
              <p className="text-[10px] font-mono uppercase text-[#C9A146]">Manual Verify</p>
              <p className="text-2xl font-bold text-[#C9A146] mt-1">
                {ov.manualVerificationReports ?? 0}
              </p>
            </div>
          </div>

          {/* ASYMMETRICAL HERO GRID: Varied Telemetry Modules (4 cols) + Central Map (8 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-4 min-w-0 flex flex-col gap-4">
              <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-5 space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[#A5A8A9]">
                      Resolution Efficiency
                    </p>
                    <p className="text-4xl font-bold text-[#23B4AC] mt-1">
                      {ov.resolutionRate ?? 0}%
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] font-mono uppercase text-[#A5A8A9]">Avg TAT</p>
                    <p className="text-2xl font-mono font-bold text-[#EDEEEF] mt-1">
                      {ov.avgResolutionHours ?? 0}h
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="w-full h-2 rounded-full bg-[#101719] overflow-hidden border border-[#303A3D]">
                    <div
                      className="h-full bg-[#23B4AC] rounded-full transition-all"
                      style={{ width: `${ov.resolutionRate ?? 0}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] font-mono text-[#A5A8A9]">
                    <span className="inline-flex items-center gap-1 text-[#23B4AC]">
                      <CheckCircle2 className="w-3 h-3" />
                      {ov.resolvedReports ?? 0} Resolved
                    </span>
                    <span className="text-[#C9A146]">
                      {ov.highPriorityIssues ?? 0} High Priority
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-[#172124] rounded-xl border border-[#303A3D] flex-1 flex flex-col overflow-hidden">
                <div className="px-4 py-3 bg-[#101719] border-b border-[#303A3D] flex items-center justify-between">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[#EDEEEF] inline-flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-[#C9A146]" />
                    Priority Watchlist
                  </span>
                  <Link
                    to="/admin/priority"
                    className="text-[11px] font-mono text-[#C9A146] hover:underline"
                  >
                    TRIAGE →
                  </Link>
                </div>
                <div className="divide-y divide-[#303A3D]/60 flex-1">
                  {recentComplaints
                    .filter((c) => c.status !== 'resolved' && c.status !== 'rejected')
                    .slice(0, 4)
                    .map((c) => (
                      <div
                        key={c._id}
                        className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-[#101719]/70"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-mono font-bold text-[#23B4AC]">
                              {c.complaintId}
                            </span>
                            <PriorityBadge priority={c.priority} />
                          </div>
                          <p className="text-xs font-medium text-[#EDEEEF] truncate mt-1">
                            {c.title}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedComplaint(c)}
                          className="px-2.5 py-1 rounded bg-[#101719] border border-[#303A3D] hover:border-[#23B4AC] text-[11px] font-mono text-[#EDEEEF] shrink-0"
                        >
                          Manage
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            </div>

            {/* Right Central Interactive City Map */}
            <div className="lg:col-span-8 min-w-0 bg-[#101719] rounded-xl border border-[#303A3D] p-3.5 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#23B4AC]" />
                  <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#EDEEEF]">
                    Interactive City Operations Map — Bhopal
                  </span>
                </div>
                <Link
                  to="/admin/map"
                  className="text-xs font-mono text-[#23B4AC] hover:underline"
                >
                  EXPAND FULLSCREEN →
                </Link>
              </div>
              <CityIssueMap
                complaints={mapData.complaints}
                hotspots={mapData.hotspots}
                showHotspots={true}
                showFloatingFilters={true}
                heightClass="h-[320px] sm:h-[420px] lg:h-[490px]"
                detailBasePath="/admin/complaints"
              />
            </div>
          </div>

          {/* ASYMMETRICAL CHARTS ROW */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 min-w-0 bg-[#172124] rounded-xl border border-[#303A3D] p-4 sm:p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold text-[#EDEEEF]">Issue Trends</h3>
                  <p className="text-xs text-[#A5A8A9]">Monthly reported vs resolved trajectory</p>
                </div>
                <span className="text-[11px] font-mono text-[#23B4AC]">TELEMETRY</span>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics?.monthlyTrends || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#303A3D" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#A5A8A9' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#A5A8A9' }} allowDecimals={false} />
                    <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: 12, color: '#A5A8A9' }} />
                    <Area
                      type="monotone"
                      dataKey="reported"
                      name="Reported"
                      stroke="#C9A146"
                      fill="#C9A146"
                      fillOpacity={0.18}
                    />
                    <Area
                      type="monotone"
                      dataKey="resolved"
                      name="Resolved"
                      stroke="#23B4AC"
                      fill="#23B4AC"
                      fillOpacity={0.22}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 min-w-0 bg-[#172124] rounded-xl border border-[#303A3D] p-4 sm:p-5">
              <div className="mb-4">
                <h3 className="text-sm font-bold text-[#EDEEEF]">Category Distribution</h3>
                <p className="text-xs text-[#A5A8A9]">Total vs resolved across municipal sectors</p>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics?.byCategory || []} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#303A3D" />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#A5A8A9' }} allowDecimals={false} />
                    <YAxis
                      type="category"
                      dataKey="category"
                      width={115}
                      tick={{ fontSize: 10, fill: '#EDEEEF' }}
                    />
                    <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
                    <Bar dataKey="total" name="Total" fill="#2C4348" radius={[0, 4, 4, 0]} />
                    <Bar dataKey="resolved" name="Resolved" fill="#23B4AC" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* DEPARTMENT PERFORMANCE + RECENT ISSUE ACTIVITY */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 min-w-0 bg-[#172124] rounded-xl border border-[#303A3D] p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#EDEEEF]">Department Performance</h3>
                  <p className="text-xs text-[#A5A8A9]">Division resolution rate &amp; SLA</p>
                </div>
                <Link
                  to="/admin/departments"
                  className="text-xs font-mono text-[#23B4AC] hover:underline"
                >
                  MANAGE →
                </Link>
              </div>

              <div className="space-y-3.5">
                {(analytics?.departmentPerformance || []).map((dept) => (
                  <div key={dept._id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#EDEEEF] truncate pr-2">
                        <span className="font-mono text-[#23B4AC] mr-1.5">{dept.code}</span>
                        {dept.name}
                      </span>
                      <span className="font-mono text-[#A5A8A9] shrink-0">
                        {dept.resolved}/{dept.total} ({dept.resolutionRate}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#101719] overflow-hidden">
                      <div
                        className="h-full bg-[#23B4AC] rounded-full"
                        style={{ width: `${dept.resolutionRate}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 min-w-0 bg-[#172124] rounded-xl border border-[#303A3D] overflow-hidden flex flex-col">
              <div className="px-4 sm:px-5 py-4 bg-[#101719] border-b border-[#303A3D] flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#EDEEEF]">Recent Issue Activity</h3>
                  <p className="text-xs text-[#A5A8A9]">Latest reports dispatched into the grid</p>
                </div>
                <Link
                  to="/admin/complaints"
                  className="text-xs font-mono text-[#23B4AC] hover:underline shrink-0"
                >
                  VIEW ALL →
                </Link>
              </div>

              <div className="hidden md:block overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#303A3D] text-[10px] font-mono uppercase tracking-wider text-[#A5A8A9]">
                      <th className="py-3 px-4">ID</th>
                      <th className="py-3 px-4">Issue</th>
                      <th className="py-3 px-4">AI Status</th>
                      <th className="py-3 px-4">Priority</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Control</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#303A3D]/60 text-xs">
                    {recentComplaints.map((c) => (
                      <tr key={c._id} className="hover:bg-[#101719]/60">
                        <td className="py-3 px-4 font-mono font-bold text-[#23B4AC] whitespace-nowrap">
                          <Link to={`/admin/complaints/${c.complaintId}`} className="hover:underline">
                            {c.complaintId}
                          </Link>
                        </td>
                        <td className="py-3 px-4 font-medium text-[#EDEEEF] max-w-[180px] truncate">
                          {c.title}
                        </td>
                        <td className="py-3 px-4">
                          <AiStatusBadge status={c.aiVerification?.status} />
                        </td>
                        <td className="py-3 px-4">
                          <PriorityBadge priority={c.priority} />
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge status={c.status} />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedComplaint(c)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#101719] border border-[#303A3D] hover:border-[#23B4AC] text-[#EDEEEF] text-[11px] font-mono"
                          >
                            <SlidersHorizontal className="w-3 h-3 text-[#23B4AC]" />
                            Manage
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden divide-y divide-[#303A3D]/60">
                {recentComplaints.map((c) => (
                  <div key={c._id} className="p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        to={`/admin/complaints/${c.complaintId}`}
                        className="font-mono text-xs font-bold text-[#23B4AC]"
                      >
                        {c.complaintId}
                      </Link>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <AiStatusBadge status={c.aiVerification?.status} />
                        <PriorityBadge priority={c.priority} />
                      </div>
                    </div>
                    <p className="text-xs font-semibold text-[#EDEEEF] line-clamp-1">{c.title}</p>
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge status={c.status} />
                      <button
                        type="button"
                        onClick={() => setSelectedComplaint(c)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#101719] border border-[#303A3D] text-[#EDEEEF] text-[11px] font-mono"
                      >
                        <SlidersHorizontal className="w-3 h-3 text-[#23B4AC]" />
                        Manage
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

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
