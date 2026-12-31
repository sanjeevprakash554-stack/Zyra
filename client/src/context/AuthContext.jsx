import { createContext, useContext, useState } from 'react';
import { ENV } from '../config/env';
import { BRAND } from '../config/brand';
import { ENDPOINTS } from '../config/endpoints';
import { ROLE_SHORT_LABELS } from '../config/roles';
import { DEMO_ACCOUNTS } from '../seed/shared.seed';
import { apiRequest } from '../services/apiClient';
import { useToast } from './ToastContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [pendingOrg, setPendingOrg] = useState(null);
  const [organizationName, setOrganizationName] = useState(BRAND.NAME);
  const { showToast } = useToast();

  function startOrganizationSetup({ orgName, teamSize, industry }) {
    if (!orgName?.trim()) {
      showToast('Please enter your organization name');
      return false;
    }
    const cleanOrg = orgName.trim();
    setPendingOrg({ orgName: cleanOrg, teamSize, industry });
    setOrganizationName(cleanOrg);
    showToast(`Organization "${cleanOrg}" created. Complete sign up next.`);
    return true;
  }

  async function completeOrgSignup({ orgName, fullName, email, password }) {
    const cleanOrg = (orgName || pendingOrg?.orgName || '').trim();
    if (!cleanOrg || !fullName?.trim() || !email?.trim() || !password) {
      showToast('Please enter organization name, full name, email and password');
      return false;
    }

    const cleanName = fullName.trim();

    if (ENV.DATA_MODE === 'api') {
      try {
        const res = await apiRequest(ENDPOINTS.AUTH.REGISTER_ORG, {
          method: 'POST',
          body: { orgName: cleanOrg, adminName: cleanName, email, password },
        });
        setToken(res.token);
        setOrganizationName(res.organizationName || cleanOrg);
        setUser(res.user);
        setPendingOrg(null);
        showToast(`Welcome to ${cleanOrg}!`);
        return true;
      } catch (err) {
        showToast(err.message);
        return false;
      }
    }

    setOrganizationName(cleanOrg);
    setUser({
      id: Date.now(),
      fullName: cleanName,
      firstName: cleanName.split(' ')[0],
      email: email.trim().toLowerCase(),
      role: 'admin',
      department: 'Management',
      jobTitle: 'Founder / Admin',
      teamSize: pendingOrg?.teamSize || '',
      industry: pendingOrg?.industry || '',
    });
    setPendingOrg(null);
    showToast(`Welcome to ${cleanOrg}!`);
    return true;
  }

  async function login({ role, email, password }) {
    if (!email?.trim() || !password) {
      showToast('Enter email and password');
      return false;
    }

    if (ENV.DATA_MODE === 'api') {
      try {
        const res = await apiRequest(ENDPOINTS.AUTH.LOGIN, {
          method: 'POST',
          body: { email, password },
        });
        setToken(res.token);
        setUser(res.user);
        showToast(`Signed in as ${ROLE_SHORT_LABELS[res.user.role] || res.user.role}`);
        return true;
      } catch (err) {
        showToast(err.message);
        return false;
      }
    }

    const demoProfile = DEMO_ACCOUNTS[role];
    setUser({
      ...demoProfile,
      email: email.trim(),
    });
    showToast(`Signed in as ${ROLE_SHORT_LABELS[role]}`);
    return true;
  }

  async function logout() {
    const activeToken = token;
    setUser(null);
    setToken(null);
    if (ENV.DATA_MODE === 'api' && activeToken) {
      try {
        await apiRequest(ENDPOINTS.AUTH.LOGOUT, {
          method: 'POST',
          token: activeToken,
        });
      } catch {
        // Local state is already cleared; backend session will expire automatically if unreachable
      }
    }
  }

  async function requestPasswordResetEmail(email) {
    if (!email?.trim()) {
      throw new Error('Enter your work email address');
    }
    if (ENV.DATA_MODE !== 'api') {
      return {
        requested: true,
        demo: true,
        message: 'Demo mode: password reset emails are only sent in API mode with SMTP configured.',
      };
    }
    return apiRequest(ENDPOINTS.AUTH.RESET_REQUEST, {
      method: 'POST',
      body: { email: email.trim().toLowerCase() },
    });
  }

  async function validatePasswordResetToken(resetToken) {
    if (ENV.DATA_MODE !== 'api') {
      return { valid: false, error: 'Password reset links require API mode.' };
    }
    const qs = new URLSearchParams({ token: String(resetToken || '') });
    return apiRequest(`${ENDPOINTS.AUTH.RESET_VALIDATE}?${qs.toString()}`);
  }

  async function confirmPasswordReset({ token: resetToken, password }) {
    if (ENV.DATA_MODE !== 'api') {
      throw new Error('Password reset requires API mode.');
    }
    return apiRequest(ENDPOINTS.AUTH.RESET_CONFIRM, {
      method: 'POST',
      body: { token: resetToken, password },
    });
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        pendingOrg,
        organizationName,
        role: user?.role || null,
        startOrganizationSetup,
        completeOrgSignup,
        login,
        logout,
        requestPasswordResetEmail,
        validatePasswordResetToken,
        confirmPasswordReset,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
