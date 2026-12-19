import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, X, ArrowRight, LayoutDashboard, PlusCircle } from 'lucide-react';
import Logo from '../common/Logo';
import { useAuth } from '../../context/AuthContext';

export default function PublicNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const dashboardPath =
    user?.role === 'citizen'
      ? '/citizen'
      : user?.role === 'staff'
      ? '/department/dashboard'
      : '/admin/dashboard';
  const reportPath = isAuthenticated && user?.role === 'citizen' ? '/citizen/report' : '/login';

  const navItems = [
    { label: 'Home', to: '/' },
    { label: 'Workflow', to: '/#how-it-works', isHash: true },
    { label: 'Explore Issues', to: '/explore' },
    { label: 'Impact', to: '/#community-impact', isHash: true },
  ];

  const handleNavClick = (item) => {
    setMobileOpen(false);
    if (item.isHash) {
      const [, hash] = item.to.split('#');
      if (window.location.pathname !== '/') {
        navigate('/');
        setTimeout(() => {
          document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' });
        }, 150);
      } else {
        document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#101719]/95 border-b border-[#303A3D]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-16 flex items-center justify-between gap-4">
          <Logo to="/" />

          <nav className="hidden lg:flex items-center gap-7">
            {navItems.map((item) =>
              item.isHash ? (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleNavClick(item)}
                  className="text-sm font-medium text-[#A5A8A9] hover:text-[#EDEEEF] transition-colors"
                >
                  {item.label}
                </button>
              ) : (
                <NavLink
                  key={item.label}
                  to={item.to}
                  className={({ isActive }) =>
                    `text-sm font-medium transition-colors ${
                      isActive ? 'text-[#23B4AC]' : 'text-[#A5A8A9] hover:text-[#EDEEEF]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              )
            )}
          </nav>

          <div className="hidden lg:flex items-center gap-3">
            {isAuthenticated ? (
              <>
                <Link
                  to={dashboardPath}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-[#EDEEEF] bg-[#172124] border border-[#303A3D] hover:border-[#23B4AC] transition-colors"
                >
                  <LayoutDashboard className="w-4 h-4 text-[#23B4AC]" />
                  Control Panel
                </Link>
                {user?.role === 'citizen' && (
                  <Link
                    to="/citizen/report"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-[#060809] bg-[#23B4AC] hover:bg-[#1D9B94] transition-colors"
                  >
                    <PlusCircle className="w-4 h-4" />
                    Report Issue
                  </Link>
                )}
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-lg text-sm font-medium text-[#A5A8A9] hover:text-[#EDEEEF] transition-colors"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-lg text-sm font-medium text-[#EDEEEF] bg-[#172124] border border-[#303A3D] hover:border-[#2C4348] transition-colors"
                >
                  Register
                </Link>
                <Link
                  to={reportPath}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-[#060809] bg-[#23B4AC] hover:bg-[#1D9B94] transition-colors"
                >
                  Report Issue
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="lg:hidden p-2 rounded-lg text-[#EDEEEF] bg-[#172124] border border-[#303A3D]"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-[#303A3D] bg-[#101719] px-4 py-4 space-y-3 max-h-[calc(100vh-4rem)] overflow-y-auto">
          <div className="flex flex-col gap-1">
            {navItems.map((item) =>
              item.isHash ? (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleNavClick(item)}
                  className="text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#A5A8A9] hover:bg-[#172124] hover:text-[#EDEEEF]"
                >
                  {item.label}
                </button>
              ) : (
                <NavLink
                  key={item.label}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="px-3 py-2.5 rounded-lg text-sm font-medium text-[#A5A8A9] hover:bg-[#172124] hover:text-[#EDEEEF]"
                >
                  {item.label}
                </NavLink>
              )
            )}
          </div>
          <div className="pt-3 border-t border-[#303A3D] flex flex-col gap-2">
            {isAuthenticated ? (
              <Link
                to={dashboardPath}
                onClick={() => setMobileOpen(false)}
                className="w-full text-center px-4 py-2.5 rounded-lg text-sm font-semibold text-[#060809] bg-[#23B4AC]"
              >
                Open Dashboard
              </Link>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="text-center px-4 py-2.5 rounded-lg text-sm font-medium text-[#EDEEEF] bg-[#172124] border border-[#303A3D]"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="text-center px-4 py-2.5 rounded-lg text-sm font-medium text-[#EDEEEF] bg-[#172124] border border-[#303A3D]"
                >
                  Register
                </Link>
                <Link
                  to="/department/login"
                  onClick={() => setMobileOpen(false)}
                  className="text-center px-3 py-2 rounded-lg text-xs font-medium text-[#23B4AC] bg-[#172124] border border-[#303A3D]"
                >
                  Department Portal
                </Link>
                <Link
                  to="/admin/login"
                  onClick={() => setMobileOpen(false)}
                  className="text-center px-3 py-2 rounded-lg text-xs font-medium text-[#C9A146] bg-[#172124] border border-[#303A3D]"
                >
                  Admin Portal
                </Link>
              </div>
            )}
            <Link
              to={reportPath}
              onClick={() => setMobileOpen(false)}
              className="w-full text-center px-4 py-2.5 rounded-lg text-sm font-semibold text-[#060809] bg-[#23B4AC]"
            >
              Report an Issue
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
