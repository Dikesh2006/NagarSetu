import { useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  PlusCircle,
  FileText,
  Compass,
  Map as MapIcon,
  Bell,
  User as UserIcon,
  LogOut,
  Menu,
  X,
  Building2,
  Users,
  UserCheck,
  AlertTriangle,
  BarChart3,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  CheckCheck,
  Radio,
  Bot,
} from 'lucide-react';
import Logo from '../common/Logo';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { formatRelativeTime } from '../../utils/constants';

export default function DashboardLayout({ children, title, subtitle }) {
  const { user, logout } = useAuth();
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useSocket();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [tabletCollapsed, setTabletCollapsed] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const isCitizen = user?.role === 'citizen';
  const isDepartment = user?.role === 'staff';
  const isAdmin = user?.role === 'admin';

  const citizenNav = [
    { label: 'Overview', to: '/citizen', icon: LayoutDashboard, end: true },
    { label: 'Report an Issue', to: '/citizen/report', icon: PlusCircle },
    { label: 'My Complaints', to: '/citizen/complaints', icon: FileText },
    { label: 'City Map', to: '/citizen/map', icon: MapIcon },
    { label: 'Explore Issues', to: '/citizen/explore', icon: Compass },
    { label: 'Notifications', to: '/citizen/notifications', icon: Bell, badge: unreadCount },
    { label: 'My Profile', to: '/citizen/profile', icon: UserIcon },
  ];

  const departmentNav = [
    { label: 'Dashboard', to: '/department/dashboard', icon: LayoutDashboard },
    { label: 'Assigned Complaints', to: '/department/complaints', icon: FileText },
    { label: 'Department Map', to: '/department/map', icon: MapIcon },
    { label: 'Notifications', to: '/department/notifications', icon: Bell, badge: unreadCount },
    { label: 'Department Profile', to: '/department/profile', icon: UserIcon },
  ];

  const adminNav = [
    { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'All Complaints', to: '/admin/complaints', icon: FileText },
    { label: 'AI Verification', to: '/admin/ai-verification', icon: Bot },
    ...(isAdmin ? [{ label: 'Departments', to: '/admin/departments', icon: Building2 }] : []),
    { label: 'Reports & Analytics', to: '/admin/reports', icon: BarChart3 },
    { label: 'Admin Profile', to: '/admin/profile', icon: UserIcon },
    // Additional City & Dispatch Operations
    { label: 'City Map', to: '/admin/map', icon: MapIcon, section: 'Ops Tools' },
    ...(isAdmin ? [{ label: 'Citizens', to: '/admin/citizens', icon: Users, section: 'Ops Tools' }] : []),
    { label: 'Priority Queue', to: '/admin/priority', icon: AlertTriangle, section: 'Ops Tools' },
    { label: 'Field Staff', to: '/admin/staff', icon: UserCheck, section: 'Ops Tools' },
    { label: 'Notifications', to: '/admin/notifications', icon: Bell, badge: unreadCount, section: 'Ops Tools' },
    ...(isAdmin ? [{ label: 'Settings', to: '/admin/settings', icon: Settings, section: 'Ops Tools' }] : []),
  ];

  const navItems = isCitizen ? citizenNav : isDepartment ? departmentNav : adminNav;

  const citizenBottomNav = [
    { label: 'Overview', to: '/citizen', icon: LayoutDashboard, end: true },
    { label: 'Report', to: '/citizen/report', icon: PlusCircle },
    { label: 'My Issues', to: '/citizen/complaints', icon: FileText },
    { label: 'City Map', to: '/citizen/map', icon: MapIcon },
    { label: 'Alerts', to: '/citizen/notifications', icon: Bell, badge: unreadCount },
  ];

  const handleLogout = () => {
    const redirectTarget = isCitizen
      ? '/login'
      : isDepartment
      ? '/department/login'
      : '/admin/login';
    logout();
    navigate(redirectTarget);
  };

  const renderNavLinks = (collapsed = false, onNavigate) => {
    const primary = navItems.filter((i) => !i.section);
    const secondary = navItems.filter((i) => i.section);

    const renderLink = (item) => {
      const Icon = item.icon;
      return (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onNavigate}
          title={collapsed ? item.label : undefined}
          className={({ isActive }) =>
            `flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors border ${
              isActive
                ? 'bg-[#172124] text-[#EDEEEF] border-[#23B4AC]/50'
                : 'text-[#A5A8A9] border-transparent hover:bg-[#172124]/60 hover:text-[#EDEEEF]'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-[#23B4AC]' : 'text-[#A5A8A9]'
                  }`}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </span>
              {!collapsed && item.badge > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold rounded bg-[#C9A146] text-[#060809]">
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              )}
            </>
          )}
        </NavLink>
      );
    };

    return (
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {primary.map(renderLink)}
        {secondary.length > 0 && (
          <div className="pt-4 mt-4 border-t border-[#303A3D] space-y-1">
            {!collapsed && (
              <p className="px-3 pb-1 text-[10px] font-mono uppercase tracking-widest text-[#A5A8A9]/70">
                Field Dispatch
              </p>
            )}
            {secondary.map(renderLink)}
          </div>
        )}
      </nav>
    );
  };

  return (
    <div className="min-h-screen bg-[#060809] text-[#EDEEEF] flex overflow-x-clip">
      {/* Desktop & Tablet Sidebar */}
      <aside
        className={`hidden md:flex flex-col bg-[#101719] border-r border-[#303A3D] sticky top-0 h-screen transition-all duration-200 ${
          tabletCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="h-16 px-4 border-b border-[#303A3D] flex items-center justify-between">
          {!tabletCollapsed ? (
            <Logo to="/" size="sm" />
          ) : (
            <Link
              to="/"
              className="mx-auto w-9 h-9 rounded-lg bg-[#172124] border border-[#303A3D] text-[#23B4AC] font-bold flex items-center justify-center"
            >
              N
            </Link>
          )}
          <button
            type="button"
            onClick={() => setTabletCollapsed((c) => !c)}
            className="hidden md:inline-flex lg:hidden p-1.5 rounded-lg text-[#A5A8A9] hover:text-[#EDEEEF] hover:bg-[#172124]"
            title="Toggle sidebar"
          >
            {tabletCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        {renderNavLinks(tabletCollapsed)}

        <div className="p-3 border-t border-[#303A3D]">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-[#A5A8A9] hover:text-[#F87171] hover:bg-[#2E1A1E]/50 transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!tabletCollapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-[#060809]/80"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#101719] border-r border-[#303A3D] h-full flex flex-col">
            <div className="h-16 px-4 border-b border-[#303A3D] flex items-center justify-between">
              <Logo to="/" size="sm" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg text-[#A5A8A9] hover:text-[#EDEEEF] hover:bg-[#172124]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavLinks(false, () => setMobileOpen(false))}
            <div className="p-3 border-t border-[#303A3D]">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-[#F87171] hover:bg-[#2E1A1E]"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-[#101719]/95 border-b border-[#303A3D] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="md:hidden p-2 -ml-2 rounded-lg text-[#EDEEEF] hover:bg-[#172124]"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-[#EDEEEF] truncate">
                {title || 'City Operations'}
              </h1>
              {subtitle && (
                <p className="text-xs text-[#A5A8A9] truncate hidden sm:block">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Live City Telemetry Badge */}
            <div className="hidden xl:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#172124] border border-[#303A3D] text-[11px] font-mono text-[#EDEEEF]">
              <Radio className="w-3.5 h-3.5 text-[#23B4AC]" />
              <span>BHOPAL GRID</span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#23B4AC] animate-pulse" />
            </div>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-lg bg-[#172124] border border-[#303A3D] text-[#A5A8A9] hover:text-[#EDEEEF] hover:border-[#23B4AC] transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#C9A146] ring-2 ring-[#101719]" />
                )}
              </button>

              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-1.5rem)] sm:w-96 bg-[#172124] rounded-xl border border-[#303A3D] z-30 overflow-hidden shadow-2xl">
                    <div className="px-4 py-3 border-b border-[#303A3D] bg-[#101719] flex items-center justify-between">
                      <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#EDEEEF]">
                        Alerts ({unreadCount} unread)
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllAsRead}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#23B4AC] hover:underline"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-[#303A3D]/60">
                      {notifications.length === 0 ? (
                        <p className="py-8 text-center text-xs text-[#A5A8A9]">
                          No alerts logged yet.
                        </p>
                      ) : (
                        notifications.slice(0, 8).map((n) => (
                          <button
                            key={n._id}
                            type="button"
                            onClick={() => {
                              markAsRead(n._id);
                              setNotifOpen(false);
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
                            className={`w-full text-left px-4 py-3 hover:bg-[#101719] transition-colors ${
                              !n.isRead ? 'bg-[#193538]/40' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-semibold text-[#EDEEEF]">{n.title}</p>
                              <span className="text-[10px] font-mono text-[#A5A8A9] shrink-0">
                                {formatRelativeTime(n.createdAt)}
                              </span>
                            </div>
                            <p className="text-xs text-[#A5A8A9] mt-0.5 line-clamp-2">{n.message}</p>
                          </button>
                        ))
                      )}
                    </div>
                    <Link
                      to={
                        isCitizen
                          ? '/citizen/notifications'
                          : isDepartment
                          ? '/department/notifications'
                          : '/admin/notifications'
                      }
                      onClick={() => setNotifOpen(false)}
                      className="block text-center py-2.5 text-xs font-semibold text-[#23B4AC] bg-[#101719] hover:bg-[#172124] border-t border-[#303A3D]"
                    >
                      Open Notification Center
                    </Link>
                  </div>
                </>
              )}
            </div>

            {/* User Pill */}
            <div className="flex items-center gap-2.5 pl-2.5 border-l border-[#303A3D]">
              <div className="w-8 h-8 rounded-lg bg-[#193538] border border-[#23B4AC]/40 text-[#23B4AC] font-bold text-xs flex items-center justify-center uppercase">
                {user?.name?.charAt(0) || 'U'}
              </div>
              <div className="hidden sm:block text-left leading-tight">
                <p className="text-xs font-semibold text-[#EDEEEF] max-w-[140px] truncate">
                  {user?.name}
                </p>
                <p className="text-[10px] font-mono uppercase text-[#A5A8A9]">
                  {user?.role === 'staff' && user?.departmentId?.code
                    ? `${user.departmentId.code} STAFF`
                    : user?.role}
                </p>
              </div>
            </div>
          </div>
        </header>

        <main className={`flex-1 p-4 sm:p-6 lg:p-7 ${isCitizen ? 'pb-24 md:pb-8' : ''}`}>
          <div className="max-w-[1440px] mx-auto">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Navigation for Citizen Dashboard */}
      {isCitizen && (
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#101719]/95 backdrop-blur-sm border-t border-[#303A3D] px-1 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] grid grid-cols-5 gap-0.5">
          {citizenBottomNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center gap-0.5 px-1 py-1 rounded-lg text-[10px] font-medium min-w-0 ${
                    isActive ? 'text-[#23B4AC]' : 'text-[#A5A8A9]'
                  }`
                }
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="truncate max-w-full">{item.label}</span>
                {item.badge > 0 && (
                  <span className="absolute top-0.5 right-2.5 w-2 h-2 rounded-full bg-[#C9A146]" />
                )}
              </NavLink>
            );
          })}
        </nav>
      )}
    </div>
  );
}
