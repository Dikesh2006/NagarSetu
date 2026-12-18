import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  Construction,
  Lightbulb,
  Trash2,
  Droplets,
  Waves,
  Landmark,
  Send,
  SearchCheck,
  Wrench,
  Radio,
  Activity,
} from 'lucide-react';
import PublicNavbar from '../../components/layout/PublicNavbar';
import PublicFooter from '../../components/layout/PublicFooter';
import CityIssueMap from '../../components/map/CityIssueMap';
import StatusBadge from '../../components/common/StatusBadge';
import PriorityBadge from '../../components/common/PriorityBadge';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';
import { formatDate } from '../../utils/constants';

const CATEGORY_ICONS = {
  'Roads & Potholes': Construction,
  Streetlights: Lightbulb,
  'Garbage & Sanitation': Trash2,
  'Water Leakage': Droplets,
  Drainage: Waves,
  'Public Infrastructure': Landmark,
};

export default function LandingPage() {
  const { isAuthenticated, user } = useAuth();
  const [data, setData] = useState({
    stats: {
      totalReports: 0,
      resolvedIssues: 0,
      pendingIssues: 0,
      activeCitizens: 0,
      resolutionRate: 0,
    },
    categories: [],
    recentIssues: [],
    mapMarkers: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadPublic = async () => {
      try {
        const res = await api.get('/analytics/public');
        setData(res.data);
      } catch {
        // Keep defaults
      } finally {
        setLoading(false);
      }
    };
    loadPublic();
  }, []);

  const reportCta =
    isAuthenticated && user?.role === 'citizen'
      ? '/citizen/report'
      : isAuthenticated && user?.role === 'staff'
      ? '/department/dashboard'
      : isAuthenticated
      ? '/admin/dashboard'
      : '/login';

  const workflow = [
    {
      step: '01',
      title: 'Capture & Pin',
      description: 'Upload photos or voice context and drop an exact GPS pin on the dark city grid.',
      icon: Send,
    },
    {
      step: '02',
      title: 'Automated Triage',
      description: 'Rule-based engine checks duplicates, computes priority score, and assigns the division.',
      icon: SearchCheck,
    },
    {
      step: '03',
      title: 'Field Dispatch',
      description: 'Municipal engineers receive instant alerts and log live repair progress.',
      icon: Wrench,
    },
    {
      step: '04',
      title: 'Verified Closure',
      description: 'Resolution photos are published and citizens rate repair quality.',
      icon: CheckCircle2,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#060809] text-[#EDEEEF]">
      <PublicNavbar />

      {/* HERO + LARGE URBAN MAP VISUALIZATION */}
      <section className="pt-10 pb-14 sm:pt-14 sm:pb-20 border-b border-[#303A3D]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-[#172124] border border-[#303A3D] text-xs font-mono text-[#23B4AC]">
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                SIH25031 • BHOPAL CIVIC TELEMETRY GRID
              </div>

              <h1 className="text-[28px] sm:text-5xl lg:text-[54px] font-bold text-[#EDEEEF] tracking-tight leading-[1.12] sm:leading-[1.08]">
                Make Your City Better.{' '}
                <span className="text-[#23B4AC]">One Report at a Time.</span>
              </h1>

              <p className="text-base sm:text-lg text-[#A5A8A9] leading-relaxed max-w-2xl">
                Report urban infrastructure failures, monitor live municipal dispatch across Bhopal,
                and verify civic resolutions through a unified operations platform.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to={reportCta}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] font-semibold text-sm transition-colors"
                >
                  Report an Issue
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/explore"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#172124] hover:bg-[#2C4348]/40 text-[#EDEEEF] font-semibold text-sm border border-[#303A3D] transition-colors"
                >
                  <MapPin className="w-4 h-4 text-[#23B4AC]" />
                  Explore City Map
                </Link>
                {!isAuthenticated && (
                  <div className="flex items-center gap-2 sm:ml-2">
                    <Link
                      to="/login"
                      className="px-4 py-3 rounded-lg text-sm font-medium text-[#A5A8A9] hover:text-[#EDEEEF]"
                    >
                      Login
                    </Link>
                    <Link
                      to="/register"
                      className="px-4 py-3 rounded-lg text-sm font-medium text-[#C9A146] border border-[#C9A146]/40 bg-[#2C2617]/60 hover:bg-[#2C2617]"
                    >
                      Register
                    </Link>
                  </div>
                )}
              </div>
            </div>

            {/* Asymmetrical Live Telemetry Readout */}
            <div className="lg:col-span-5 bg-[#101719] rounded-xl border border-[#303A3D] p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#303A3D] pb-3">
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#A5A8A9]">
                  LIVE CITY TELEMETRY
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#23B4AC]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#23B4AC]" />
                  ACTIVE
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[11px] font-mono text-[#A5A8A9] uppercase">Total Reports</p>
                  <p className="text-3xl font-bold text-[#EDEEEF] mt-1">
                    {loading ? '—' : data.stats.totalReports}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-mono text-[#A5A8A9] uppercase">Resolution Rate</p>
                  <p className="text-3xl font-bold text-[#23B4AC] mt-1">
                    {loading ? '—' : `${data.stats.resolutionRate}%`}
                  </p>
                </div>
                <div className="pt-3 border-t border-[#303A3D]/70">
                  <p className="text-[11px] font-mono text-[#A5A8A9] uppercase">Resolved</p>
                  <p className="text-xl font-bold text-[#EDEEEF] mt-0.5">
                    {loading ? '—' : data.stats.resolvedIssues}
                  </p>
                </div>
                <div className="pt-3 border-t border-[#303A3D]/70">
                  <p className="text-[11px] font-mono text-[#C9A146] uppercase">Pending Queue</p>
                  <p className="text-xl font-bold text-[#C9A146] mt-0.5">
                    {loading ? '—' : data.stats.pendingIssues}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Large Urban Dark Map Visualization */}
          <div className="bg-[#101719] rounded-xl border border-[#303A3D] p-3 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#23B4AC]" />
                <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#EDEEEF]">
                  Bhopal Live Issue Surveillance Map
                </span>
              </div>
              <span className="text-xs font-mono text-[#A5A8A9]">
                Click any teal or gold marker to inspect report status
              </span>
            </div>
            <CityIssueMap
              complaints={data.mapMarkers}
              showHotspots={false}
              showFloatingFilters={true}
              heightClass="h-[300px] sm:h-[420px] lg:h-[480px]"
              detailBasePath="/issues"
            />
          </div>
        </div>
      </section>

      {/* REPORTING WORKFLOW */}
      <section id="how-it-works" className="py-16 bg-[#101719] border-b border-[#303A3D]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#23B4AC]">
                SYSTEM PIPELINE
              </span>
              <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold text-[#EDEEEF]">
                Reporting & Dispatch Workflow
              </h2>
            </div>
            <p className="text-sm text-[#A5A8A9] max-w-md">
              End-to-end municipal accountability from citizen submission to field verification.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {workflow.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="bg-[#172124] rounded-xl border border-[#303A3D] p-5 space-y-4 hover:border-[#23B4AC]/50 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-lg bg-[#101719] border border-[#303A3D] text-[#23B4AC] flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-mono font-bold text-[#C9A146]">
                      STEP {item.step}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-[#EDEEEF]">{item.title}</h3>
                    <p className="mt-1.5 text-xs text-[#A5A8A9] leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ISSUE CATEGORIES + RECENT REPORTS ASYMMETRICAL SECTION */}
      <section className="py-16 bg-[#060809] border-b border-[#303A3D]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Categories 7 cols */}
          <div className="lg:col-span-7 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-widest text-[#23B4AC]">
                  CLASSIFICATION
                </span>
                <h2 className="mt-1 text-2xl font-bold text-[#EDEEEF]">Civic Issue Categories</h2>
              </div>
              <Link
                to="/explore"
                className="text-xs font-mono text-[#23B4AC] hover:underline inline-flex items-center gap-1"
              >
                ALL SECTORS <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {data.categories.map((cat) => {
                const Icon = CATEGORY_ICONS[cat.name] || Landmark;
                return (
                  <Link
                    key={cat.name}
                    to={`/explore?category=${encodeURIComponent(cat.name)}`}
                    className="group bg-[#172124] rounded-xl border border-[#303A3D] hover:border-[#23B4AC] p-4 flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-[#101719] border border-[#303A3D] text-[#23B4AC] flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#EDEEEF] truncate group-hover:text-[#23B4AC] transition-colors">
                          {cat.name}
                        </p>
                        <p className="text-[11px] text-[#A5A8A9]">Auto-routed division</p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded bg-[#101719] border border-[#303A3D] font-mono text-xs font-bold text-[#EDEEEF]">
                      {cat.count}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Recent Live Feed 5 cols */}
          <div className="lg:col-span-5 space-y-5">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#C9A146]">
                DISPATCH LOG
              </span>
              <h2 className="mt-1 text-2xl font-bold text-[#EDEEEF]">Recent City Reports</h2>
            </div>

            <div className="bg-[#172124] rounded-xl border border-[#303A3D] divide-y divide-[#303A3D]/80 overflow-hidden">
              {data.recentIssues.slice(0, 5).map((issue) => (
                <Link
                  key={issue._id}
                  to={`/issues/${issue.complaintId}`}
                  className="block p-4 hover:bg-[#101719] transition-colors space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#23B4AC]">
                      {issue.complaintId}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <PriorityBadge priority={issue.priority} />
                      <StatusBadge status={issue.status} />
                    </div>
                  </div>
                  <p className="text-sm font-medium text-[#EDEEEF] line-clamp-1">{issue.title}</p>
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#A5A8A9]">
                    <span>{issue.location?.area}</span>
                    <span>{formatDate(issue.createdAt)}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* COMMUNITY IMPACT */}
      <section id="community-impact" className="py-16 bg-[#101719]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded bg-[#172124] border border-[#303A3D] text-[#C9A146] text-[11px] font-mono uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5" />
              COMMUNITY IMPACT
            </span>
            <h2 className="text-3xl font-bold text-[#EDEEEF] tracking-tight">
              Built for transparent urban governance and faster resolution.
            </h2>
            <p className="text-sm sm:text-base text-[#A5A8A9] leading-relaxed max-w-2xl">
              By combining spatial duplicate detection, deterministic priority scoring, and live
              department routing, NagarSetu transforms citizen feedback into actionable municipal
              operations.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                to="/register"
                className="px-5 py-2.5 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] font-semibold text-sm transition-colors"
              >
                Register as Citizen
              </Link>
              <Link
                to="/login"
                className="px-5 py-2.5 rounded-lg bg-[#172124] hover:bg-[#2C4348]/40 text-[#EDEEEF] border border-[#303A3D] font-semibold text-sm transition-colors"
              >
                Operations Portal Login
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-3.5">
            <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-5">
              <p className="text-2xl font-mono font-bold text-[#23B4AC]">
                {loading ? '—' : data.stats.activeCitizens}
              </p>
              <p className="text-xs font-semibold text-[#EDEEEF] mt-1">Active Citizens</p>
              <p className="text-[11px] text-[#A5A8A9] mt-0.5">Verified contributors</p>
            </div>
            <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-5">
              <p className="text-2xl font-mono font-bold text-[#C9A146]">6</p>
              <p className="text-xs font-semibold text-[#EDEEEF] mt-1">Municipal Divisions</p>
              <p className="text-[11px] text-[#A5A8A9] mt-0.5">Auto-routed SLA grid</p>
            </div>
            <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-5">
              <p className="text-2xl font-mono font-bold text-[#EDEEEF]">350m</p>
              <p className="text-xs font-semibold text-[#EDEEEF] mt-1">Duplicate Guard</p>
              <p className="text-[11px] text-[#A5A8A9] mt-0.5">Haversine proximity check</p>
            </div>
            <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-5">
              <p className="text-2xl font-mono font-bold text-[#23B4AC]">Live</p>
              <p className="text-xs font-semibold text-[#EDEEEF] mt-1">Socket.IO Alerts</p>
              <p className="text-[11px] text-[#A5A8A9] mt-0.5">Real-time status stream</p>
            </div>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
