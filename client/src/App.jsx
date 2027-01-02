import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { WorkspaceProvider } from './context/WorkspaceContext';
import AppLayout from './layouts/AppLayout';
import LandingPage from './portals/shared/LandingPage';
import SignupPage from './portals/shared/SignupPage';
import LoginPage from './portals/shared/LoginPage';
import ResetPasswordPage from './portals/shared/ResetPasswordPage';
import InviteRegisterPage from './portals/shared/InviteRegisterPage';
import { sharedEndNavItems, sharedNavItems, sharedRoutes } from './portals/shared/shared.routes';
import { userNavItems, userRoutes } from './portals/user/user.routes';
import { hrNavItems, hrRoutes } from './portals/hr/hr.routes';
import { adminNavItems, adminRoutes } from './portals/admin/admin.routes';

const allNavItems = [...sharedNavItems, ...userNavItems, ...hrNavItems, ...adminNavItems, ...sharedEndNavItems];
const allRoutes = [...sharedRoutes, ...userRoutes, ...hrRoutes, ...adminRoutes];

function RoleGuard({ allowedRoles, children }) {
  const { role } = useAuth();
  if (!role) return <Navigate to="/login" replace />;
  if (!allowedRoles.includes(role)) return <Navigate to="/app/dashboard" replace />;
  return children;
}

function ProtectedShell() {
  const { role } = useAuth();
  if (!role) return <Navigate to="/login" replace />;
  return <AppLayout navItems={allNavItems} />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <WorkspaceProvider>
          <BrowserRouter basename={import.meta.env.BASE_URL}>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/questionnaire" element={<Navigate to="/signup" replace />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/invite" element={<InviteRegisterPage />} />

              <Route path="/app" element={<ProtectedShell />}>
                <Route index element={<Navigate to="dashboard" replace />} />
                {allRoutes.map((r) => (
                  <Route
                    key={r.path}
                    path={r.path}
                    element={<RoleGuard allowedRoles={r.roles}>{r.element}</RoleGuard>}
                  />
                ))}
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </WorkspaceProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
