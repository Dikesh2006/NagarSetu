import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  PlusCircle,
  ArrowRight,
  MapPin,
  CheckCircle2,
  Clock,
  Wrench,
  Bell,
} from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import CityIssueMap from '../../components/map/CityIssueMap';
import StatusBadge from '../../components/common/StatusBadge';
import PriorityBadge from '../../components/common/PriorityBadge';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { formatDate } from '../../utils/constants';

export default function CitizenOverviewPage() {
  const { user } = useAuth();
  const { unreadCount } = useSocket();
  const [complaints, setComplaints] = useState([]);
  const [mapMarkers, setMapMarkers] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    resolved: 0,
    in_progress: 0,
    pending: 0,
    acknowledged: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [myRes, mapRes] = await Promise.all([
          api.get('/complaints/my'),
          api.get('/complaints/map'),
        ]);
        setComplaints(myRes.data.complaints || []);
        setSummary(myRes.data.summary || {});
        setMapMarkers(mapRes.data.complaints || []);
      } catch {
        setComplaints([]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const pendingTotal =
    (summary.submitted || 0) +
    (summary.under_verification || 0) +
    (summary.approved || 0) +
    (summary.assigned || 0) +
    (summary.work_completed || 0) +
    (summary.pending || 0) +
    (summary.acknowledged || 0);

  return (
    <DashboardLayout
      title={`Welcome, ${user?.name?.split(' ')[0] || 'Citizen'}`}
      subtitle="Report neighborhood issues, follow resolution timelines, and inspect Bhopal's live map"
    >
      <div className="space-y-6">
        {/* Welcome & Report New Issue Hero Strip (Asymmetrical 8/4) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 min-w-0 bg-[#172124] rounded-xl border border-[#303A3D] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#193538] border border-[#23B4AC]/35 text-[11px] font-mono text-[#23B4AC]">
                CITIZEN TELEMETRY • {user?.ward || 'BHOPAL'}
              </span>
              <h2 className="text-xl font-bold text-[#EDEEEF]">
                Spot a civic issue? Dispatch it in under 60 seconds.
              </h2>
              <p className="text-xs text-[#A5A8A9] max-w-xl">
                Attach photos, voice notes, and pinpoint coordinates on the urban map for
                automated municipal department routing.
              </p>
            </div>
            <Link
              to="/citizen/report"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-sm font-semibold shrink-0 transition-colors"
            >
              <PlusCircle className="w-4 h-4" />
              Report New Issue
            </Link>
          </div>

          <div className="lg:col-span-4 min-w-0 bg-[#101719] rounded-xl border border-[#303A3D] p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#A5A8A9]">
                Your Impact Summary
              </span>
              <Link
                to="/citizen/notifications"
                className="inline-flex items-center gap-1 text-xs font-mono text-[#C9A146] hover:underline"
              >
                <Bell className="w-3.5 h-3.5" />
                {unreadCount} unread
              </Link>
            </div>
            <div className="grid grid-cols-3 gap-3 pt-3">
              <div>
                <p className="text-2xl font-bold text-[#EDEEEF]">
                  {loading ? '—' : summary.total || 0}
                </p>
                <p className="text-[11px] font-mono text-[#A5A8A9]">TOTAL</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-[#23B4AC]">
                  {loading ? '—' : summary.resolved || 0}
                </p>
                <p className="text-[11px] font-mono text-[#23B4AC]">RESOLVED</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-[#C9A146]">
                  {loading ? '—' : pendingTotal + (summary.in_progress || 0)}
                </p>
                <p className="text-[11px] font-mono text-[#C9A146]">ACTIVE</p>
              </div>
            </div>
          </div>
        </div>

        {/* Asymmetrical Main Grid: My Complaints Feed (5 cols) + Live City Issue Map (7 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 min-w-0 bg-[#172124] rounded-xl border border-[#303A3D] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-[#303A3D] bg-[#101719] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#EDEEEF]">My Complaints & Status</h3>
                <p className="text-[11px] text-[#A5A8A9]">Click any report to view its timeline</p>
              </div>
              <Link
                to="/citizen/complaints"
                className="inline-flex items-center gap-1 text-xs font-mono text-[#23B4AC] hover:underline"
              >
                ALL <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {loading ? (
              <LoadingSpinner label="Loading reports..." />
            ) : complaints.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="No complaints submitted yet"
                  description="Report a pothole, streetlight outage, or drainage issue to track it here."
                  action={
                    <Link
                      to="/citizen/report"
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#23B4AC] text-[#060809] text-xs font-semibold"
                    >
                      <PlusCircle className="w-4 h-4" />
                      Submit First Report
                    </Link>
                  }
                />
              </div>
            ) : (
              <div className="divide-y divide-[#303A3D]/70 flex-1">
                {complaints.slice(0, 5).map((c) => (
                  <Link
                    key={c._id}
                    to={`/citizen/complaints/${c.complaintId}`}
                    className="block px-5 py-3.5 hover:bg-[#101719] transition-colors space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#23B4AC]">
                        {c.complaintId}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <PriorityBadge priority={c.priority} />
                        <StatusBadge status={c.status} />
                      </div>
                    </div>
                    <p className="text-sm font-medium text-[#EDEEEF] line-clamp-1">{c.title}</p>
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#A5A8A9]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[#23B4AC]" />
                        {c.location?.area}
                      </span>
                      <span>{formatDate(c.createdAt)}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {/* Quick Status Footer */}
            <div className="px-5 py-3 bg-[#101719] border-t border-[#303A3D] grid grid-cols-3 gap-2 text-[11px] font-mono">
              <span className="inline-flex items-center gap-1.5 text-[#C9A146]">
                <Clock className="w-3.5 h-3.5" />
                {pendingTotal} Pending
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#23B4AC]">
                <Wrench className="w-3.5 h-3.5" />
                {summary.in_progress || 0} Active
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#EDEEEF]">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#23B4AC]" />
                {summary.resolved || 0} Done
              </span>
            </div>
          </div>

          {/* City Issue Map 7 cols */}
          <div className="lg:col-span-7 min-w-0 bg-[#172124] rounded-xl border border-[#303A3D] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#EDEEEF]">Bhopal City Issue Map</h3>
                <p className="text-xs text-[#A5A8A9]">
                  Live civic incidents reported across your city
                </p>
              </div>
              <Link
                to="/citizen/map"
                className="text-xs font-mono text-[#23B4AC] hover:underline inline-flex items-center gap-1 shrink-0"
              >
                FULL MAP <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <CityIssueMap
              complaints={mapMarkers}
              showHotspots={false}
              showFloatingFilters={true}
              heightClass="h-[300px] sm:h-[380px] lg:h-[430px]"
              detailBasePath="/citizen/complaints"
            />
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
