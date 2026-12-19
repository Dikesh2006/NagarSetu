import { useEffect, useState } from 'react';
import { Save, CheckCircle2, Sliders } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import api, { getErrorMessage } from '../../api/axios';

export default function SettingsPage() {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await api.get('/analytics/settings');
        setSettings(data.settings);
      } catch {
        setSettings(null);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');
    try {
      const { data } = await api.put('/analytics/settings', settings);
      setSettings(data.settings);
      setStatusMsg('Routing & priority configuration saved successfully.');
    } catch (err) {
      setStatusMsg(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-lg bg-[#101719] border border-[#303A3D] text-sm font-mono text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]';

  return (
    <DashboardLayout
      title="Settings"
      subtitle="Configure automated routing, duplicate detection radii, and priority weights"
    >
      {loading || !settings ? (
        <LoadingSpinner label="Loading control parameters..." />
      ) : (
        <form onSubmit={handleSave} className="max-w-3xl space-y-6">
          {statusMsg && (
            <div className="p-3.5 rounded-lg bg-[#122D2B] border border-[#23B4AC]/40 text-[#23B4AC] text-sm flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              {statusMsg}
            </div>
          )}

          <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-4 sm:p-6 space-y-5">
            <div className="flex items-center gap-2 text-[#EDEEEF]">
              <Sliders className="w-5 h-5 text-[#23B4AC] shrink-0" />
              <h2 className="text-base font-bold">Smart Routing & Deduplication Rules</h2>
            </div>

            <label className="flex items-center justify-between gap-4 p-4 rounded-xl bg-[#101719] border border-[#303A3D] cursor-pointer">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#EDEEEF]">
                  Enable Automated Complaint Routing Engine
                </p>
                <p className="text-xs text-[#A5A8A9] mt-0.5">
                  Automatically dispatch incoming complaints by category, ward coverage, and staff
                  capacity.
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.autoRoutingEnabled}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, autoRoutingEnabled: e.target.checked }))
                }
                className="w-5 h-5 rounded accent-[#23B4AC] shrink-0"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
                  Duplicate Radius (meters)
                </label>
                <input
                  type="number"
                  min={50}
                  max={5000}
                  value={settings.duplicateRadiusMeters}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      duplicateRadiusMeters: Number(e.target.value),
                    }))
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
                  Duplicate Window (days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={settings.duplicateWindowDays}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      duplicateWindowDays: Number(e.target.value),
                    }))
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
                  Hotspot Cluster Radius (meters)
                </label>
                <input
                  type="number"
                  min={200}
                  max={5000}
                  value={settings.hotspotRadiusMeters}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      hotspotRadiusMeters: Number(e.target.value),
                    }))
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1">
                  Min Reports for Hotspot
                </label>
                <input
                  type="number"
                  min={2}
                  max={50}
                  value={settings.hotspotMinComplaints}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      hotspotMinComplaints: Number(e.target.value),
                    }))
                  }
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-6 space-y-4">
            <h2 className="text-base font-bold text-[#EDEEEF]">
              Priority Calculation Weights
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {Object.entries(settings.priorityWeights || {}).map(([key, val]) => (
                <div key={key}>
                  <label className="block text-[11px] font-mono text-[#A5A8A9] mb-1 capitalize">
                    {key.replace(/([A-Z])/g, ' $1')}
                  </label>
                  <input
                    type="number"
                    value={val}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        priorityWeights: {
                          ...s.priorityWeights,
                          [key]: Number(e.target.value),
                        },
                      }))
                    }
                    className={inputClass}
                  />
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-sm font-semibold"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Control Settings'}
          </button>
        </form>
      )}
    </DashboardLayout>
  );
}
