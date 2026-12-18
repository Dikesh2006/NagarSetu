import { useState, useEffect, useCallback } from 'react';
import { Search, Users, ShieldCheck, Ban } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import api from '../../api/axios';
import { formatDate } from '../../utils/constants';

export default function CitizensPage() {
  const [citizens, setCitizens] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const loadCitizens = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/users/citizens', { params: { search } });
      setCitizens(data.citizens || []);
    } catch {
      setCitizens([]);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadCitizens();
  }, [loadCitizens]);

  const handleToggle = async (id) => {
    try {
      await api.patch(`/users/${id}/toggle-status`);
      loadCitizens();
    } catch {
      // ignore
    }
  };

  return (
    <DashboardLayout
      title="Citizens"
      subtitle="Registered community contributors and civic participation metrics"
    >
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative sm:w-80">
            <Search className="w-4 h-4 text-[#A5A8A9] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, ward..."
              className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#101719] border border-[#303A3D] text-sm text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]"
            />
          </div>
          <span className="text-xs font-mono text-[#A5A8A9]">
            {citizens.length} REGISTERED CITIZEN(S)
          </span>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading citizen directory..." />
        ) : citizens.length === 0 ? (
          <EmptyState icon={Users} title="No citizens found" />
        ) : (
          <>
            <div className="hidden md:block bg-[#172124] rounded-xl border border-[#303A3D] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#101719] border-b border-[#303A3D] text-[10px] font-mono uppercase tracking-wider text-[#A5A8A9]">
                      <th className="py-3.5 px-5">Citizen</th>
                      <th className="py-3.5 px-4">Phone</th>
                      <th className="py-3.5 px-4">Ward / Address</th>
                      <th className="py-3.5 px-4">Reports</th>
                      <th className="py-3.5 px-4">Resolved</th>
                      <th className="py-3.5 px-4">Joined</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#303A3D]/60 text-sm">
                    {citizens.map((c) => (
                      <tr key={c._id} className="hover:bg-[#101719]/60">
                        <td className="py-3.5 px-5">
                          <p className="font-semibold text-[#EDEEEF]">{c.name}</p>
                          <p className="text-xs text-[#A5A8A9]">{c.email}</p>
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono text-[#A5A8A9]">
                          {c.phone || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#A5A8A9] max-w-xs truncate">
                          {c.ward || c.address || 'Bhopal'}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-[#EDEEEF]">
                          {c.stats?.total || 0}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-[#23B4AC]">
                          {c.stats?.resolved || 0}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono text-[#A5A8A9]">
                          {formatDate(c.createdAt)}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase font-semibold border ${
                              c.isActive
                                ? 'bg-[#122D2B] text-[#23B4AC] border-[#23B4AC]/40'
                                : 'bg-[#2E1A1E] text-[#F87171] border-[#F87171]/40'
                            }`}
                          >
                            {c.isActive ? 'Active' : 'Suspended'}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <button
                            type="button"
                            onClick={() => handleToggle(c._id)}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                              c.isActive
                                ? 'border-[#F87171]/40 text-[#F87171] hover:bg-[#2E1A1E]'
                                : 'border-[#23B4AC]/40 text-[#23B4AC] hover:bg-[#193538]'
                            }`}
                          >
                            {c.isActive ? (
                              <>
                                <Ban className="w-3.5 h-3.5" />
                                Suspend
                              </>
                            ) : (
                              <>
                                <ShieldCheck className="w-3.5 h-3.5" />
                                Activate
                              </>
                            )}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="md:hidden space-y-3">
              {citizens.map((c) => (
                <div
                  key={c._id}
                  className="bg-[#172124] rounded-xl border border-[#303A3D] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#EDEEEF] truncate">{c.name}</p>
                      <p className="text-xs text-[#A5A8A9] truncate">{c.email}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase font-semibold border shrink-0 ${
                        c.isActive
                          ? 'bg-[#122D2B] text-[#23B4AC] border-[#23B4AC]/40'
                          : 'bg-[#2E1A1E] text-[#F87171] border-[#F87171]/40'
                      }`}
                    >
                      {c.isActive ? 'Active' : 'Suspended'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs font-mono bg-[#101719] rounded-lg p-2.5 border border-[#303A3D]/60">
                    <div>
                      <p className="text-[10px] text-[#A5A8A9]">REPORTS</p>
                      <p className="font-bold text-[#EDEEEF]">{c.stats?.total || 0}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[#A5A8A9]">RESOLVED</p>
                      <p className="font-bold text-[#23B4AC]">{c.stats?.resolved || 0}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[#A5A8A9]">WARD</p>
                      <p className="text-[#EDEEEF] truncate">{c.ward || 'Bhopal'}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] font-mono text-[#A5A8A9]">
                      Joined {formatDate(c.createdAt)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggle(c._id)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                        c.isActive
                          ? 'border-[#F87171]/40 text-[#F87171]'
                          : 'border-[#23B4AC]/40 text-[#23B4AC]'
                      }`}
                    >
                      {c.isActive ? (
                        <>
                          <Ban className="w-3.5 h-3.5" />
                          Suspend
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Activate
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
