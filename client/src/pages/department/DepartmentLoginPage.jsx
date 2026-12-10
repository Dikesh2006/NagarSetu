import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, Building2, Lock, AlertCircle, ArrowLeft } from 'lucide-react';
import Logo from '../../components/common/Logo';
import { useAuth } from '../../context/AuthContext';
import { getErrorMessage } from '../../api/axios';

export default function DepartmentLoginPage() {
  const { departmentLogin, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.role === 'staff') {
        navigate('/department/dashboard', { replace: true });
      } else if (user.role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
      } else {
        navigate('/citizen', { replace: true });
      }
    }
  }, [isAuthenticated, user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await departmentLogin(email, password);
      const fromPath = location.state?.from?.pathname;
      if (fromPath && fromPath.startsWith('/department') && fromPath !== '/department/login') {
        navigate(fromPath, { replace: true });
      } else {
        navigate('/department/dashboard', { replace: true });
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid department credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#060809] flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-3">
        <div className="flex justify-center">
          <Logo to="/" />
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-[#101719] border border-[#303A3D] text-[11px] font-mono text-[#23B4AC]">
          <Building2 className="w-3.5 h-3.5" />
          DEPARTMENT OPERATIONS PORTAL
        </div>
        <h1 className="text-2xl font-bold text-[#EDEEEF] tracking-tight">
          Department Sign In
        </h1>
        <p className="text-sm text-[#A5A8A9]">
          Authorized access for NagarSetu municipal division officers &amp; field teams
        </p>
      </div>

      <div className="mt-7 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-6 sm:p-8 space-y-6">
          {error && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#2E1A1E] border border-[#F87171]/40 text-[#F87171] text-sm">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A5A8A9] mb-1.5">
                Department Email
              </label>
              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="department@nagarsetu.gov.in"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#101719] border border-[#303A3D] text-sm text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A5A8A9] mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter department password"
                  className="w-full px-3.5 py-2.5 pr-10 rounded-lg bg-[#101719] border border-[#303A3D] text-sm text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A5A8A9] hover:text-[#EDEEEF]"
                  aria-label="Toggle password visibility"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] disabled:opacity-60 text-[#060809] font-semibold text-sm transition-colors"
            >
              <Lock className="w-4 h-4" />
              {submitting ? 'Verifying Division...' : 'Login to Department Portal'}
            </button>
          </form>

          <p className="text-[11px] text-[#A5A8A9] bg-[#101719] border border-[#303A3D] rounded-lg px-3.5 py-2.5">
            Department accounts are provisioned and managed strictly by Municipal Administrators.
          </p>

          <div className="pt-4 border-t border-[#303A3D] flex flex-wrap items-center justify-between gap-2 text-xs text-[#A5A8A9]">
            <Link to="/" className="inline-flex items-center gap-1 hover:text-[#EDEEEF]">
              <ArrowLeft className="w-3.5 h-3.5" />
              Public Site
            </Link>
            <div className="flex items-center gap-3">
              <Link to="/admin/login" className="text-[#C9A146] hover:underline font-medium">
                Admin Login →
              </Link>
              <Link to="/login" className="text-[#23B4AC] hover:underline font-medium">
                Citizen Login →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
