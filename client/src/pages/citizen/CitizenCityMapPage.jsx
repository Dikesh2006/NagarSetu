import { useState, useEffect, useCallback } from 'react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import CityIssueMap from '../../components/map/CityIssueMap';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { CATEGORIES, COMPLAINT_STATUS_OPTIONS } from '../../utils/constants';

export default function CitizenCityMapPage({ adminMode = false }) {
  const { user } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [hotspots, setHotspots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    category: 'all',
    status: 'all',
    priority: 'all',
  });
  const [showHotspots, setShowHotspots] = useState(true);

  const loadMap = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/complaints/map', { params: filters });
      setComplaints(data.complaints || []);
      setHotspots(data.hotspots || []);
    } catch {
      setComplaints([]);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadMap();
  }, [loadMap]);

  const selectClass =
    'w-full lg:w-auto px-3 py-2 rounded-lg bg-[#101719] border border-[#303A3D] text-xs text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]';

  const detailBasePath =
    user?.role === 'staff'
      ? '/department/complaints'
      : adminMode
      ? '/admin/complaints'
      : '/citizen/complaints';

  return (
    <DashboardLayout
      title={adminMode ? 'City Operations Map' : 'Bhopal City Issue Map'}
      subtitle="OpenStreetMap street view with GPS location, priority markers, and spatial hotspots"
    >
      <div className="space-y-4">
        <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:flex lg:flex-wrap items-center gap-2.5 w-full lg:w-auto">
            <select
              value={filters.category}
              onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
              className={selectClass}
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
              className={selectClass}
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
              className={selectClass}
            >
              <option value="all">All Priorities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-mono text-[#C9A146] cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={showHotspots}
              onChange={(e) => setShowHotspots(e.target.checked)}
              className="rounded accent-[#C9A146]"
            />
            HOTSPOT ZONES ({hotspots.length})
          </label>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading city street map..." />
        ) : (
          <CityIssueMap
            complaints={complaints}
            hotspots={hotspots}
            showHotspots={showHotspots}
            showFloatingFilters={true}
            autoLocateUser={!adminMode}
            heightClass="h-[340px] sm:h-[520px] lg:h-[620px]"
            detailBasePath={detailBasePath}
          />
        )}

        {hotspots.length > 0 && (
          <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-5">
            <h3 className="text-xs font-mono uppercase tracking-wider text-[#A5A8A9] mb-3">
              Active Hotspot Clusters
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {hotspots.map((hs) => (
                <div
                  key={hs.id}
                  className="p-3.5 rounded-lg border border-[#303A3D] bg-[#101719] flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#EDEEEF]">{hs.area}</p>
                    <p className="text-xs text-[#A5A8A9]">
                      {hs.dominantCategory} • {hs.unresolvedCount} open
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded bg-[#2C2617] border border-[#C9A146]/40 text-[#C9A146] font-mono text-xs font-bold">
                    {hs.totalComplaints} reports
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
