import { createContext, useContext, useState } from 'react';
import { ENV } from '../config/env';
import { ENDPOINTS } from '../config/endpoints';
import { ROLE_SHORT_LABELS } from '../config/roles';
import { DEMO_ACCOUNTS } from '../seed/shared.seed';
import { apiRequest } from '../services/apiClient';
import { useToast } from './ToastContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [organizationName, setOrganizationName] = useState('WorkTrack');
  const { showToast } = useToast();

  async function createOrganization({ orgName, adminName, email, teamSize, password }) {
    if (!orgName?.trim() || !adminName?.trim() || !email?.trim() || !password) {
      showToast('Please fill in all required organization fields');
      return false;
    }

    const cleanOrg = orgName.trim();
    const cleanAdmin = adminName.trim();

    if (ENV.DATA_MODE === 'api') {
      try {
        const res = await apiRequest(ENDPOINTS.AUTH.REGISTER_ORG, {
          method: 'POST',
          body: { orgName: cleanOrg, adminName: cleanAdmin, email, password },
        });
        setToken(res.token);
        setOrganizationName(res.organizationName || cleanOrg);
        setUser(res.user);
        showToast(`Organization "${cleanOrg}" created`);
        return true;
      } catch (err) {
        showToast(err.message);
        return false;
      }
    }

    setOrganizationName(cleanOrg);
    setUser({
      id: Date.now(),
      fullName: cleanAdmin,
      firstName: cleanAdmin.split(' ')[0],
      email: email.trim().toLowerCase(),
      role: 'admin',
      department: 'Management',
      jobTitle: 'Founder / Admin',
      teamSize,
    });
    showToast(`Organization "${cleanOrg}" created`);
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

  function logout() {
    setUser(null);
    setToken(null);
  }

  return (
    <AuthContext.Provider
      value={{ user, token, organizationName, role: user?.role || null, createOrganization, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
