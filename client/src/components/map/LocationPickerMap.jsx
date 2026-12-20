import { useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Circle, Popup, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import { BHOPAL_CENTER } from '../../utils/constants';

// Blue marker for user's live detected GPS location (Google Maps style)
const userGpsIcon = L.divIcon({
  className: 'nagarsetu-user-gps-pin',
  html: `<div style="position:relative;width:22px;height:22px;display:flex;align-items:center;justify-content:center;"><div style="position:absolute;inset:0;border-radius:9999px;background:rgba(37,99,235,0.28);"></div><div style="width:14px;height:14px;border-radius:9999px;background:#2563EB;border:2.5px solid #FFFFFF;box-shadow:0 2px 6px rgba(15,23,42,0.45);"></div></div>`,
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

// Separate high-contrast marker for the selected complaint location
const complaintPinIcon = L.divIcon({
  className: 'nagarsetu-complaint-pin',
  html: `<div style="display:flex;flex-direction:column;align-items:center;"><div style="width:28px;height:28px;border-radius:9999px 9999px 9999px 0;transform:rotate(-45deg);background:#0D9488;border:2.5px solid #FFFFFF;box-shadow:0 3px 10px rgba(15,23,42,0.45);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#FFFFFF;"></div></div></div>`,
  iconSize: [28, 32],
  iconAnchor: [14, 30],
  popupAnchor: [0, -28],
});

function MapClickHandler({ onSelect, readOnly }) {
  useMapEvents({
    click(e) {
      if (!readOnly && onSelect) {
        onSelect(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
      }
    },
  });
  return null;
}

function AutoCenterOnGps({ lat, lng }) {
  const map = useMap();
  const lastCenteredRef = useRef('');

  useEffect(() => {
    if (lat !== null && lat !== undefined && lng !== null && lng !== undefined) {
      const key = `${lat},${lng}`;
      if (lastCenteredRef.current !== key) {
        lastCenteredRef.current = key;
        map.setView([Number(lat), Number(lng)], 16, { animate: true });
      }
    }
  }, [lat, lng, map]);

  return null;
}

function InvalidateMapSize({ containerRef }) {
  const map = useMap();

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 120);

    let observer;
    if (containerRef.current && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        map.invalidateSize();
      });
      observer.observe(containerRef.current);
    }

    return () => {
      clearTimeout(timer);
      if (observer) observer.disconnect();
    };
  }, [map, containerRef]);

  return null;
}

export default function LocationPickerMap({
  lat,
  lng,
  gpsLat = null,
  gpsLng = null,
  accuracy = null,
  onChange,
  readOnly = false,
  heightClass = 'min-h-[280px] h-[280px] md:min-h-[360px] md:h-[380px]',
}) {
  const wrapperRef = useRef(null);

  const hasComplaintCoords =
    lat !== null &&
    lat !== undefined &&
    lng !== null &&
    lng !== undefined &&
    !Number.isNaN(Number(lat)) &&
    !Number.isNaN(Number(lng));

  const hasGpsCoords =
    gpsLat !== null &&
    gpsLat !== undefined &&
    gpsLng !== null &&
    gpsLng !== undefined &&
    !Number.isNaN(Number(gpsLat)) &&
    !Number.isNaN(Number(gpsLng));

  const center = hasGpsCoords
    ? [Number(gpsLat), Number(gpsLng)]
    : hasComplaintCoords
    ? [Number(lat), Number(lng)]
    : BHOPAL_CENTER;

  return (
    <div
      ref={wrapperRef}
      className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-[#303A3D] bg-slate-200`}
    >
      <MapContainer
        center={center}
        zoom={hasGpsCoords || hasComplaintCoords ? 16 : 12}
        zoomControl={true}
        scrollWheelZoom={true}
        className="w-full h-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <InvalidateMapSize containerRef={wrapperRef} />

        {!readOnly && <MapClickHandler onSelect={onChange} readOnly={readOnly} />}

        {/* Auto-center on detected GPS coordinates */}
        {hasGpsCoords && <AutoCenterOnGps lat={gpsLat} lng={gpsLng} />}

        {/* GPS accuracy circle */}
        {hasGpsCoords && accuracy && Number(accuracy) > 0 && (
          <Circle
            center={[Number(gpsLat), Number(gpsLng)]}
            radius={Math.min(Math.max(Number(accuracy), 12), 500)}
            pathOptions={{
              color: '#2563EB',
              fillColor: '#3B82F6',
              fillOpacity: 0.14,
              weight: 1.5,
            }}
          />
        )}

        {/* Blue Marker: User Current GPS Location */}
        {hasGpsCoords && (
          <Marker
            position={[Number(gpsLat), Number(gpsLng)]}
            icon={userGpsIcon}
            zIndexOffset={100}
          >
            <Popup>
              <div className="text-xs space-y-1">
                <p className="font-semibold text-[#60A5FA]">Your Current GPS Location</p>
                <p className="font-mono text-[#EDEEEF]">
                  {gpsLat}, {gpsLng}
                </p>
                {accuracy && (
                  <p className="text-[#A5A8A9]">Accuracy: ±{Math.round(accuracy)}m</p>
                )}
              </div>
            </Popup>
          </Marker>
        )}

        {/* Separate Marker: Selected Complaint Location */}
        {hasComplaintCoords && (
          <Marker
            position={[Number(lat), Number(lng)]}
            icon={complaintPinIcon}
            zIndexOffset={200}
            draggable={!readOnly}
            eventHandlers={
              !readOnly && onChange
                ? {
                    dragend: (e) => {
                      const pos = e.target.getLatLng();
                      onChange(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
                    },
                  }
                : undefined
            }
          >
            <Popup>
              <div className="text-xs space-y-1">
                <p className="font-semibold text-[#23B4AC]">Complaint Location</p>
                <p className="font-mono text-[#EDEEEF]">
                  {lat}, {lng}
                </p>
                {!readOnly && (
                  <p className="text-[#A5A8A9]">Tap map or drag pin to adjust spot</p>
                )}
              </div>
            </Popup>
          </Marker>
        )}
      </MapContainer>

      {/* Compact Light Map Legend */}
      <div className="absolute bottom-6 sm:bottom-3 left-2 sm:left-3 z-[30] max-w-[calc(100%-1rem)] bg-white/95 border border-slate-300 rounded-lg px-2.5 py-1 sm:px-3 sm:py-1.5 shadow-sm flex flex-wrap items-center gap-x-2.5 gap-y-1 sm:gap-3 text-[10px] sm:text-[11px] font-medium text-slate-800">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-blue-600 border-2 border-white shadow-xs" />
          Current GPS
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-teal-600 border-2 border-white shadow-xs" />
          Complaint Pin
        </span>
      </div>
    </div>
  );
}
