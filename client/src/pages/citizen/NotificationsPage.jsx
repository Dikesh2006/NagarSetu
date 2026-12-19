import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, CircleDot } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import EmptyState from '../../components/common/EmptyState';
import { useSocket } from '../../context/SocketContext';
import { useAuth } from '../../context/AuthContext';
import { formatDateTime } from '../../utils/constants';

export default function NotificationsPage() {
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useSocket();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [filter, setFilter] = useState('all');

  const isCitizen = user?.role === 'citizen';
  const isDepartment = user?.role === 'staff';
  const displayed =
    filter === 'unread' ? notifications.filter((n) => !n.isRead) : notifications;

  return (
    <DashboardLayout
      title="Notifications"
      subtitle="Real-time alerts on submissions, routing, and resolution progress"
    >
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex bg-[#101719] p-1 rounded-lg border border-[#303A3D]">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold ${
                filter === 'all' ? 'bg-[#23B4AC] text-[#060809]' : 'text-[#A5A8A9]'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold ${
                filter === 'unread' ? 'bg-[#C9A146] text-[#060809]' : 'text-[#A5A8A9]'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllAsRead}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#172124] border border-[#23B4AC]/50 text-[#23B4AC] hover:bg-[#193538] text-xs font-semibold"
            >
              <CheckCheck className="w-4 h-4" />
              Mark All Read
            </button>
          )}
        </div>

        {displayed.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="No unread alerts"
            description="Notifications about complaint updates and department routing appear here in real time."
          />
        ) : (
          <div className="bg-[#172124] rounded-xl border border-[#303A3D] divide-y divide-[#303A3D]/70 overflow-hidden">
            {displayed.map((n) => (
              <div
                key={n._id}
                onClick={() => {
                  if (!n.isRead) markAsRead(n._id);
                  if (n.complaintCode) {
                    navigate(
                      isCitizen
                        ? `/citizen/complaints/${n.complaintCode}`
                        : isDepartment
                        ? `/department/complaints/${n.complaintCode}`
                        : `/admin/complaints/${n.complaintCode}`
                    );
                  }
                }}
                className={`p-4 sm:p-5 cursor-pointer hover:bg-[#101719] transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4 ${
                  !n.isRead ? 'bg-[#193538]/30' : ''
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                      !n.isRead
                        ? 'bg-[#193538] border-[#23B4AC]/40 text-[#23B4AC]'
                        : 'bg-[#101719] border-[#303A3D] text-[#A5A8A9]'
                    }`}
                  >
                    <Bell className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-[#EDEEEF]">{n.title}</p>
                      {!n.isRead && (
                        <CircleDot className="w-3.5 h-3.5 text-[#C9A146] shrink-0" />
                      )}
                    </div>
                    <p className="text-sm text-[#A5A8A9] mt-0.5">{n.message}</p>
                    <p className="text-[11px] font-mono text-[#A5A8A9]/80 mt-1.5">
                      {formatDateTime(n.createdAt)}
                    </p>
                  </div>
                </div>
                {n.complaintCode && (
                  <span className="px-2.5 py-1 rounded bg-[#101719] border border-[#303A3D] font-mono text-xs font-semibold text-[#23B4AC] shrink-0">
                    {n.complaintCode}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
