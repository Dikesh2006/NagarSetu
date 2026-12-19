import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, MapPin, Filter, Map as MapIcon, LayoutGrid } from 'lucide-react';
import PublicNavbar from '../../components/layout/PublicNavbar';
import PublicFooter from '../../components/layout/PublicFooter';
import CityIssueMap from '../../components/map/CityIssueMap';
import StatusBadge from '../../components/common/StatusBadge';
import PriorityBadge from '../../components/common/PriorityBadge';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import api from '../../api/axios';
import { CATEGORIES, BHOPAL_AREAS, COMPLAINT_STATUS_OPTIONS, formatDate } from '../../utils/constants';

export default function ExploreIssuesPage({ embedded = false, detailBasePath = '/issues' }) {
  const [searchParams] = useSearchParams();
  const [complaints, setComplaints] = useState([]);
  const [hotspots, setHotspots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('split');

  const [filters, setFilters] = useState({
    category: searchParams.get('category') || 'all',
    status: 'all',
    priority: 'all',
    area: 'all',
    search: '',
  });

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [listRes, mapRes] = await Promise.all([
        api.get('/complaints', { params: { ...filters, limit: 60 } }),
        api.get('/complaints/map', {
          params: {
            category: filters.category,
            status: filters.status,
            priority: filters.priority,
          },
        }),
      ]);
      setComplaints(listRes.data.complaints || []);
      setHotspots(mapRes.data.hotspots || []);
    } catch {
      setComplaints([]);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const inputClass =
    'px-3 py-2 rounded-lg bg-[#101719] border border-[#303A3D] text-sm text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]';

  const content = (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#EDEEEF] tracking-tight">
            Explore City Issues
          </h1>
          <p className="text-sm text-[#A5A8A9] mt-1">
            Live civic issue markers, priority clusters, and dispatch status across Bhopal.
          </p>
        </div>

        <div className="w-full sm:w-auto grid grid-cols-3 sm:inline-flex items-center bg-[#101719] border border-[#303A3D] rounded-lg p-1 self-start">
          <button
            type="button"
            onClick={() => setViewMode('split')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold text-center transition-colors ${
              viewMode === 'split'
                ? 'bg-[#23B4AC] text-[#060809]'
                : 'text-[#A5A8A9] hover:text-[#EDEEEF]'
            }`}
          >
            Map + Feed
          </button>
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              viewMode === 'map'
                ? 'bg-[#23B4AC] text-[#060809]'
                : 'text-[#A5A8A9] hover:text-[#EDEEEF]'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
            Map
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              viewMode === 'grid'
                ? 'bg-[#23B4AC] text-[#060809]'
                : 'text-[#A5A8A9] hover:text-[#EDEEEF]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Cards
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#A5A8A9] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
            placeholder="Search ID, title, area..."
            className={`w-full pl-9 pr-3 ${inputClass}`}
          />
        </div>

        <select
          value={filters.category}
          onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
          className={inputClass}
        >
          <option value="all">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c.name} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={filters.status}
          onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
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
          value={filters.priority}
          onChange={(e) => setFilters((f) => ({ ...f, priority: e.target.value }))}
          className={inputClass}
        >
          <option value="all">All Priorities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        <select
          value={filters.area}
          onChange={(e) => setFilters((f) => ({ ...f, area: e.target.value }))}
          className={inputClass}
        >
          <option value="all">All Bhopal Localities</option>
          {BHOPAL_AREAS.map((area) => (
            <option key={area} value={area}>
              {area}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSpinner label="Querying Bhopal grid..." />
      ) : (
        <div className="space-y-6">
          {(viewMode === 'split' || viewMode === 'map') && (
            <CityIssueMap
              complaints={complaints}
              hotspots={hotspots}
              showHotspots={true}
              heightClass={viewMode === 'map' ? 'h-[580px]' : 'h-[420px]'}
              detailBasePath={detailBasePath}
            />
          )}

          {(viewMode === 'split' || viewMode === 'grid') && (
            <>
              <div className="flex items-center justify-between text-xs font-mono text-[#A5A8A9]">
                <span className="inline-flex items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5 text-[#23B4AC]" />
                  SHOWING {complaints.length} CIVIC ISSUE(S)
                </span>
                {hotspots.length > 0 && (
                  <span className="text-[#C9A146]">
                    {hotspots.length} ACTIVE HOTSPOT CLUSTER(S)
                  </span>
                )}
              </div>

              {complaints.length === 0 ? (
                <EmptyState
                  title="No matching civic issues"
                  description="Clear or adjust filters to inspect reported incidents across Bhopal."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {complaints.map((issue) => (
                    <Link
                      key={issue._id}
                      to={`${detailBasePath}/${issue.complaintId}`}
                      className="bg-[#172124] rounded-xl border border-[#303A3D] hover:border-[#23B4AC] p-5 transition-colors flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono font-semibold text-[#23B4AC]">
                            {issue.complaintId}
                          </span>
                          <PriorityBadge priority={issue.priority} />
                        </div>
                        <h3 className="text-sm font-semibold text-[#EDEEEF] line-clamp-2">
                          {issue.title}
                        </h3>
                        <p className="text-xs text-[#A5A8A9] line-clamp-2">{issue.description}</p>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#A5A8A9] pt-1">
                          <span className="px-2 py-0.5 rounded bg-[#101719] border border-[#303A3D] text-[#EDEEEF] text-[11px]">
                            {issue.category}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#23B4AC]" />
                            {issue.location?.area}
                          </span>
                        </div>
                      </div>
                      <div className="pt-3 border-t border-[#303A3D]/80 flex items-center justify-between">
                        <StatusBadge status={issue.status} />
                        <span className="text-[11px] font-mono text-[#A5A8A9]">
                          {formatDate(issue.createdAt)}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );

  if (embedded) return content;

  return (
    <div className="min-h-screen flex flex-col bg-[#060809]">
      <PublicNavbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {content}
      </main>
      <PublicFooter />
    </div>
  );
}
