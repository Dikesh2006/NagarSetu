import { useMemo, useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, CircleMarker, Circle, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Link } from 'react-router-dom';
import { Compass, Layers, LocateFixed } from 'lucide-react';
import { BHOPAL_CENTER, CATEGORIES, PRIORITY_META, formatDate } from '../../utils/constants';
import StatusBadge from '../common/StatusBadge';
import PriorityBadge from '../common/PriorityBadge';

const userGpsIcon = L.divIcon({
  className: 'nagarsetu-user-gps-pin',
  html: `<div style="position:relative;width:22px;height:22px;display:flex;align-items:center;justify-content:center;"><div style="position:absolute;inset:0;border-radius:9999px;background:rgba(37,99,235,0.28);"></div><div style="width:14px;height:14px;border-radius:9999px;background:#2563EB;border:2.5px solid #FFFFFF;box-shadow:0 2px 6px rgba(15,23,42,0.45);"></div></div>`,
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

function MapControls({ center, zoom, onUserLocate, locating }) {
  const map = useMap();
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <button
        type="button"
        onClick={() => onUserLocate(map)}
        disabled={locating}
        title="Center on my GPS location"
        className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-800 hover:border-blue-600 hover:text-blue-600 text-xs font-medium inline-flex items-center gap-1.5 shadow-sm transition-colors"
      >
        <LocateFixed className={`w-3.5 h-3.5 text-blue-600 ${locating ? 'animate-spin' : ''}`} />
        <span className="hidden sm:inline">{locating ? 'Locating...' : 'My GPS'}</span>
      </button>
      <button
        type="button"
        onClick={() => map.setView(center, zoom, { animate: true })}
        title="Recenter on Bhopal"
        className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-800 hover:border-teal-600 hover:text-teal-700 text-xs font-medium inline-flex items-center gap-1.5 shadow-sm transition-colors"
      >
        <Compass className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Center Bhopal</span>
      </button>
    </div>
  );
}

function InvalidateCityMapSize({ containerRef }) {
  const map = useMap();
  useEffect(() => {
    const timer = setTimeout(() => map.invalidateSize(), 120);
    let observer;
    if (containerRef.current && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => map.invalidateSize());
      observer.observe(containerRef.current);
    }
    return () => {
      clearTimeout(timer);
      if (observer) observer.disconnect();
    };
  }, [map, containerRef]);
  return null;
}

function AutoCenterOnUser({ userGps }) {
  const map = useMap();
  useEffect(() => {
    if (userGps?.lat && userGps?.lng) {
      map.setView([userGps.lat, userGps.lng], 14, { animate: true });
    }
  }, [userGps, map]);
  return null;
}

export default function CityIssueMap({
  complaints = [],
  hotspots = [],
  showHotspots = true,
  heightClass = 'h-[480px]',
  detailBasePath = '/issues',
  center = BHOPAL_CENTER,
  zoom = 12,
  showFloatingFilters = false,
  autoLocateUser = false,
}) {
  const [quickCategory, setQuickCategory] = useState('all');
  const [hotspotsVisible, setHotspotsVisible] = useState(showHotspots);
  const [userGps, setUserGps] = useState(null);
  const [locating, setLocating] = useState(false);
  const wrapperRef = useRef(null);

  const requestUserGps = (mapInstance = null) => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracy: pos.coords.accuracy ? Math.round(pos.coords.accuracy) : null,
        };
        setUserGps(coords);
        setLocating(false);
        if (mapInstance) {
          mapInstance.setView([coords.lat, coords.lng], 15, { animate: true });
        }
      },
      () => {
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  useEffect(() => {
    if (autoLocateUser) {
      requestUserGps();
    }
  }, [autoLocateUser]);

  const validComplaints = useMemo(
    () =>
      complaints.filter((c) => {
        const hasCoords =
          Array.isArray(c.location?.coordinates) &&
          c.location.coordinates.length === 2 &&
          !Number.isNaN(c.location.coordinates[0]) &&
          !Number.isNaN(c.location.coordinates[1]);
        if (!hasCoords) return false;
        if (quickCategory !== 'all' && c.category !== quickCategory) return false;
        return true;
      }),
    [complaints, quickCategory]
  );

  return (
    <div
      ref={wrapperRef}
      className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-[#303A3D] bg-slate-200`}
    >
      <MapContainer
        center={center}
        zoom={zoom}
        zoomControl={true}
        scrollWheelZoom={true}
        className="w-full h-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <InvalidateCityMapSize containerRef={wrapperRef} />

        {autoLocateUser && userGps && <AutoCenterOnUser userGps={userGps} />}

        {/* Floating Top-Right Map Controls (keeps left zoom controls clear on 320px screens) */}
        <div className="leaflet-top leaflet-right p-2 sm:p-3 pointer-events-none max-w-[calc(100%-52px)]">
          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
            {showFloatingFilters && (
              <select
                value={quickCategory}
                onChange={(e) => setQuickCategory(e.target.value)}
                className="max-w-[130px] sm:max-w-none truncate px-2 sm:px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-[11px] sm:text-xs text-slate-800 shadow-sm focus:outline-none focus:border-teal-600"
              >
                <option value="all">All Categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
            {hotspots.length > 0 && (
              <button
                type="button"
                onClick={() => setHotspotsVisible((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 shadow-sm transition-colors ${
                  hotspotsVisible
                    ? 'bg-amber-50 border-amber-400 text-amber-800'
                    : 'bg-white border-slate-300 text-slate-700'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Hotspots ({hotspots.length})
              </button>
            )}
            <MapControls
              center={center}
              zoom={zoom}
              onUserLocate={requestUserGps}
              locating={locating}
            />
          </div>
        </div>

        {/* User Current GPS Blue Marker */}
        {userGps && (
          <>
            {userGps.accuracy && (
              <Circle
                center={[userGps.lat, userGps.lng]}
                radius={Math.min(Math.max(userGps.accuracy, 15), 400)}
                pathOptions={{
                  color: '#2563EB',
                  fillColor: '#3B82F6',
                  fillOpacity: 0.14,
                  weight: 1.5,
                }}
              />
            )}
            <Marker position={[userGps.lat, userGps.lng]} icon={userGpsIcon}>
              <Popup>
                <div className="text-xs space-y-1">
                  <p className="font-semibold text-[#60A5FA]">Your Current GPS Location</p>
                  <p className="font-mono text-[#EDEEEF]">
                    {userGps.lat}, {userGps.lng}
                  </p>
                  {userGps.accuracy && (
                    <p className="text-[#A5A8A9]">Accuracy: ±{userGps.accuracy}m</p>
                  )}
                </div>
              </Popup>
            </Marker>
          </>
        )}

        {hotspotsVisible &&
          hotspots.map((hs) => (
            <Circle
              key={hs.id}
              center={[hs.lat, hs.lng]}
              radius={hs.radiusMeters || 800}
              pathOptions={{
                color: '#D97706',
                fillColor: '#F59E0B',
                fillOpacity: hs.severity === 'high' ? 0.2 : 0.12,
                weight: 2,
                dashArray: '5 5',
              }}
            >
              <Popup>
                <div className="min-w-[190px] space-y-1.5">
                  <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#C9A146]">
                    Hotspot Zone • {hs.severity}
                  </p>
                  <p className="text-sm font-semibold text-[#EDEEEF]">{hs.area}</p>
                  <p className="text-xs text-[#A5A8A9]">
                    {hs.totalComplaints} reports ({hs.unresolvedCount} open)
                  </p>
                  <p className="text-xs text-[#23B4AC]">Primary: {hs.dominantCategory}</p>
                </div>
              </Popup>
            </Circle>
          ))}

        {validComplaints.map((c) => {
          const [lng, lat] = c.location.coordinates;
          const meta = PRIORITY_META[c.priority] || PRIORITY_META.medium;
          return (
            <CircleMarker
              key={c._id || c.complaintId}
              center={[lat, lng]}
              radius={c.priority === 'critical' ? 10 : c.priority === 'high' ? 8.5 : 7}
              pathOptions={{
                color: '#FFFFFF',
                weight: 2.5,
                fillColor: meta.hex,
                fillOpacity: 0.95,
              }}
            >
              <Popup>
                <div className="min-w-[220px] max-w-[260px] space-y-2 py-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-semibold text-[#23B4AC]">
                      {c.complaintId}
                    </span>
                    <PriorityBadge priority={c.priority} />
                  </div>
                  <p className="text-sm font-semibold text-[#EDEEEF] leading-snug">{c.title}</p>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[#A5A8A9]">{c.category}</span>
                    <StatusBadge status={c.status} />
                  </div>
                  <p className="text-xs text-[#A5A8A9]">
                    {c.location?.area} • {formatDate(c.createdAt)}
                  </p>
                  <Link
                    to={`${detailBasePath}/${c.complaintId || c._id}`}
                    className="inline-block w-full text-center mt-1 px-3 py-1.5 rounded-lg bg-[#23B4AC] text-[#060809] text-xs font-semibold hover:bg-[#1D9B94] transition-colors"
                  >
                    Inspect Issue
                  </Link>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>

      {/* Bottom-Left Compact Light Legend */}
      <div className="absolute bottom-6 sm:bottom-3 left-2 sm:left-3 z-[30] max-w-[calc(100%-1rem)] bg-white/95 border border-slate-300 rounded-lg px-2.5 py-1 sm:px-3 sm:py-1.5 shadow-sm flex flex-wrap items-center gap-x-2.5 gap-y-1 sm:gap-3 text-[10px] sm:text-[11px] font-medium text-slate-800">
        {Object.entries(PRIORITY_META).map(([key, meta]) => (
          <span key={key} className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-full border border-white shadow-xs"
              style={{ backgroundColor: meta.hex }}
            />
            <span>{meta.label}</span>
          </span>
        ))}
        {userGps && (
          <span className="inline-flex items-center gap-1.5 pl-2 border-l border-slate-300 text-blue-700">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600 border border-white" />
            My GPS
          </span>
        )}
        {hotspotsVisible && hotspots.length > 0 && (
          <span className="inline-flex items-center gap-1.5 pl-2 border-l border-slate-300 text-amber-700">
            <span className="w-2.5 h-2.5 rounded-full border border-dashed border-amber-600 bg-amber-300/40" />
            Hotspot
          </span>
        )}
      </div>
    </div>
  );
}
