import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import ProtectedRoute from './components/common/ProtectedRoute';
import ToastContainer from './components/common/ToastContainer';

// Public & Auth Pages
import LandingPage from './pages/public/LandingPage';
import ExploreIssuesPage from './pages/public/ExploreIssuesPage';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';

// Citizen Pages
import CitizenOverviewPage from './pages/citizen/CitizenOverviewPage';
import ReportIssuePage from './pages/citizen/ReportIssuePage';
import MyComplaintsPage from './pages/citizen/MyComplaintsPage';
import ComplaintDetailsPage from './pages/citizen/ComplaintDetailsPage';
import CitizenExplorePage from './pages/citizen/CitizenExplorePage';
import CitizenCityMapPage from './pages/citizen/CitizenCityMapPage';
import NotificationsPage from './pages/citizen/NotificationsPage';
import ProfilePage from './pages/citizen/ProfilePage';

// Admin & Department Portals
import AdminLoginPage from './pages/admin/AdminLoginPage';
import AdminOverviewPage from './pages/admin/AdminOverviewPage';
import AdminComplaintsPage from './pages/admin/AdminComplaintsPage';
import DepartmentsPage from './pages/admin/DepartmentsPage';
import StaffManagementPage from './pages/admin/StaffManagementPage';
import CitizensPage from './pages/admin/CitizensPage';
import PriorityIssuesPage from './pages/admin/PriorityIssuesPage';
import AiVerificationPage from './pages/admin/AiVerificationPage';
import AnalyticsPage from './pages/admin/AnalyticsPage';
import SettingsPage from './pages/admin/SettingsPage';

import DepartmentLoginPage from './pages/department/DepartmentLoginPage';
import DepartmentDashboardPage from './pages/department/DepartmentDashboardPage';
import DepartmentComplaintsPage from './pages/department/DepartmentComplaintsPage';
import DepartmentComplaintDetailsPage from './pages/department/DepartmentComplaintDetailsPage';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SocketProvider>
          <ToastContainer />
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/explore" element={<ExploreIssuesPage />} />
            <Route path="/issues/:id" element={<ComplaintDetailsPage inDashboard={false} />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route path="/department/login" element={<DepartmentLoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Citizen Routes */}
            <Route
              path="/citizen"
              element={
                <ProtectedRoute allowedRoles={['citizen']}>
                  <CitizenOverviewPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/citizen/report"
              element={
                <ProtectedRoute allowedRoles={['citizen']}>
                  <ReportIssuePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/citizen/complaints"
              element={
                <ProtectedRoute allowedRoles={['citizen']}>
                  <MyComplaintsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/citizen/complaints/:id"
              element={
                <ProtectedRoute allowedRoles={['citizen']}>
                  <ComplaintDetailsPage inDashboard={true} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/citizen/explore"
              element={
                <ProtectedRoute allowedRoles={['citizen']}>
                  <CitizenExplorePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/citizen/map"
              element={
                <ProtectedRoute allowedRoles={['citizen']}>
                  <CitizenCityMapPage adminMode={false} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/citizen/notifications"
              element={
                <ProtectedRoute allowedRoles={['citizen']}>
                  <NotificationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/citizen/profile"
              element={
                <ProtectedRoute allowedRoles={['citizen']}>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />

            {/* Department Portal Routes (Strictly isolated per department) */}
            <Route path="/department" element={<Navigate to="/department/dashboard" replace />} />
            <Route
              path="/department/dashboard"
              element={
                <ProtectedRoute allowedRoles={['staff']}>
                  <DepartmentDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/department/complaints"
              element={
                <ProtectedRoute allowedRoles={['staff']}>
                  <DepartmentComplaintsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/department/complaints/:id"
              element={
                <ProtectedRoute allowedRoles={['staff']}>
                  <DepartmentComplaintDetailsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/department/map"
              element={
                <ProtectedRoute allowedRoles={['staff']}>
                  <CitizenCityMapPage adminMode={true} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/department/notifications"
              element={
                <ProtectedRoute allowedRoles={['staff']}>
                  <NotificationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/department/profile"
              element={
                <ProtectedRoute allowedRoles={['staff']}>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />

            {/* Admin Portal Routes */}
            <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminOverviewPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/complaints"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminComplaintsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/complaints/:id"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <ComplaintDetailsPage inDashboard={true} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/map"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <CitizenCityMapPage adminMode={true} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/departments"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <DepartmentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/staff"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <StaffManagementPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/citizens"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <CitizensPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/priority"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <PriorityIssuesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/ai-verification"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AiVerificationPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AnalyticsPage />
                </ProtectedRoute>
              }
            />
            <Route path="/admin/analytics" element={<Navigate to="/admin/reports" replace />} />
            <Route
              path="/admin/profile"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/notifications"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <NotificationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <SettingsPage />
                </ProtectedRoute>
              }
            />

            {/* Catch-all */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
