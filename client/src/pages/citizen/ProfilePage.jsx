import { useState } from 'react';
import { Save, KeyRound, CheckCircle2, AlertCircle } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import api, { getErrorMessage } from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { BHOPAL_AREAS } from '../../utils/constants';

export default function ProfilePage() {
  const { user, updateUser } = useAuth();

  const [profile, setProfile] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    ward: user?.ward || '',
    address: user?.address || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });

  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
  });
  const [savingPass, setSavingPass] = useState(false);
  const [passMsg, setPassMsg] = useState({ type: '', text: '' });

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg({ type: '', text: '' });
    try {
      const { data } = await api.put('/auth/profile', profile);
      updateUser(data.user);
      setProfileMsg({ type: 'success', text: 'Profile updated successfully.' });
    } catch (err) {
      setProfileMsg({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setSavingPass(true);
    setPassMsg({ type: '', text: '' });
    try {
      await api.put('/auth/password', passwords);
      setPasswords({ currentPassword: '', newPassword: '' });
      setPassMsg({ type: 'success', text: 'Password updated successfully.' });
    } catch (err) {
      setPassMsg({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setSavingPass(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-lg bg-[#101719] border border-[#303A3D] text-sm text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]';

  return (
    <DashboardLayout
      title="My Profile"
      subtitle="Manage contact details, locality, and credentials"
    >
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-4 sm:p-6 space-y-5">
          <div className="flex items-center gap-3.5 sm:gap-4 pb-4 border-b border-[#303A3D]">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-[#193538] border border-[#23B4AC]/40 text-[#23B4AC] font-bold text-lg sm:text-xl flex items-center justify-center uppercase shrink-0">
              {user?.name?.charAt(0)}
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#EDEEEF] truncate">{user?.name}</h2>
              <p className="text-xs font-mono text-[#A5A8A9] truncate">
                {user?.email} • <span className="uppercase text-[#23B4AC]">{user?.role}</span>
              </p>
            </div>
          </div>

          {profileMsg.text && (
            <div
              className={`p-3 rounded-lg text-sm flex items-center gap-2 border ${
                profileMsg.type === 'success'
                  ? 'bg-[#122D2B] text-[#23B4AC] border-[#23B4AC]/40'
                  : 'bg-[#2E1A1E] text-[#F87171] border-[#F87171]/40'
              }`}
            >
              {profileMsg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <AlertCircle className="w-4 h-4" />
              )}
              {profileMsg.text}
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={profile.name}
                  onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1.5">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={profile.phone}
                  onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1.5">
                  Locality / Ward
                </label>
                <select
                  value={profile.ward}
                  onChange={(e) => setProfile((p) => ({ ...p, ward: e.target.value }))}
                  className={inputClass}
                >
                  <option value="">Select Bhopal Locality</option>
                  {BHOPAL_AREAS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-mono uppercase text-[#A5A8A9] mb-1.5">
                  Address
                </label>
                <input
                  type="text"
                  value={profile.address}
                  onChange={(e) => setProfile((p) => ({ ...p, address: e.target.value }))}
                  className={inputClass}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-sm font-semibold"
            >
              <Save className="w-4 h-4" />
              {savingProfile ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </div>

        <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-6 space-y-4">
          <h3 className="text-sm font-bold text-[#EDEEEF] flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#23B4AC]" />
            Update Password
          </h3>

          {passMsg.text && (
            <div
              className={`p-3 rounded-lg text-sm border ${
                passMsg.type === 'success'
                  ? 'bg-[#122D2B] text-[#23B4AC] border-[#23B4AC]/40'
                  : 'bg-[#2E1A1E] text-[#F87171] border-[#F87171]/40'
              }`}
            >
              {passMsg.text}
            </div>
          )}

          <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="password"
              required
              placeholder="Current Password"
              value={passwords.currentPassword}
              onChange={(e) => setPasswords((p) => ({ ...p, currentPassword: e.target.value }))}
              className={inputClass}
            />
            <input
              type="password"
              required
              placeholder="New Password (min 6 chars)"
              value={passwords.newPassword}
              onChange={(e) => setPasswords((p) => ({ ...p, newPassword: e.target.value }))}
              className={inputClass}
            />
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={savingPass}
                className="px-5 py-2.5 rounded-lg bg-[#101719] border border-[#303A3D] hover:border-[#23B4AC] text-[#EDEEEF] text-sm font-semibold"
              >
                {savingPass ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
}
