import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, ShieldCheck, Lock, AlertCircle, ArrowLeft } from 'lucide-react';
import Logo from '../../components/common/Logo';
import { useAuth } from '../../context/AuthContext';
import { getErrorMessage } from '../../api/axios';

export default function AdminLoginPage() {
  const { adminLogin, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
      } else if (user.role === 'staff') {
        navigate('/department/dashboard', { replace: true });
      }
    }
  }, [isAuthenticated, user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await adminLogin(email, password);
      const fromPath = location.state?.from?.pathname;
      if (fromPath && fromPath.startsWith('/admin') && fromPath !== '/admin/login') {
        navigate(fromPath, { replace: true });
      } else {
        navigate('/admin/dashboard', { replace: true });
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid administrator credentials.'));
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
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-[#101719] border border-[#303A3D] text-[11px] font-mono text-[#C9A146]">
          <ShieldCheck className="w-3.5 h-3.5" />
          MUNICIPAL COMMAND PORTAL
        </div>
        <h1 className="text-2xl font-bold text-[#EDEEEF] tracking-tight">
          Administrator Sign In
        </h1>
        <p className="text-sm text-[#A5A8A9]">
          Restricted access for authorized NagarSetu municipal administrators &amp; staff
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
                Admin Email
              </label>
              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@nagarsetu.gov.in"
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
                  placeholder="Enter administrator password"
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
              {submitting ? 'Verifying Credentials...' : 'Login to Command Center'}
            </button>
          </form>

          <div className="pt-4 border-t border-[#303A3D] flex flex-wrap items-center justify-between gap-2 text-xs text-[#A5A8A9]">
            <Link to="/" className="inline-flex items-center gap-1 hover:text-[#EDEEEF]">
              <ArrowLeft className="w-3.5 h-3.5" />
              Public Site
            </Link>
            <div className="flex items-center gap-3">
              <Link to="/department/login" className="text-[#C9A146] hover:underline font-medium">
                Department Login →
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
