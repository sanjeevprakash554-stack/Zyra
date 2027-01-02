import { createContext, useContext, useState } from 'react';
import { ENV } from '../config/env';
import { BRAND } from '../config/brand';
import { ENDPOINTS } from '../config/endpoints';
import { ROLE_SHORT_LABELS } from '../config/roles';
import { DEMO_ACCOUNTS } from '../seed/shared.seed';
import { apiRequest } from '../services/apiClient';
import { useToast } from './ToastContext';

const AuthContext = createContext(null);

const SESSION_KEYS = {
  TOKEN: 'zyra_auth_token',
  USER: 'zyra_auth_user',
  ORG: 'zyra_org_name',
  PENDING_ORG: 'zyra_pending_org',
  SETUP_SESSION: 'zyra_setup_session',
  WIZARD_STEP: 'zyra_signup_wizard_step',
  DEMO_ADMINS: 'zyra_registered_demo_admins',
  LAST_EMAIL: 'zyra_last_registered_email',
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readJson(key, fallback = null) {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    if (value === null || value === undefined) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore storage errors */
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => readJson(SESSION_KEYS.USER, null));
  const [token, setToken] = useState(() => sessionStorage.getItem(SESSION_KEYS.TOKEN) || null);
  const [pendingOrg, setPendingOrg] = useState(() => readJson(SESSION_KEYS.PENDING_ORG, null));
  const [setupSession, setSetupSession] = useState(() => readJson(SESSION_KEYS.SETUP_SESSION, null));
  const [lastRegisteredEmail, setLastRegisteredEmail] = useState(
    () => sessionStorage.getItem(SESSION_KEYS.LAST_EMAIL) || ''
  );
  const [organizationName, setOrganizationName] = useState(
    () => sessionStorage.getItem(SESSION_KEYS.ORG) || BRAND.NAME
  );
  const { showToast } = useToast();

  function persistSession(nextToken, nextUser, nextOrg) {
    setToken(nextToken);
    setUser(nextUser);
    if (nextOrg) setOrganizationName(nextOrg);

    if (nextToken) sessionStorage.setItem(SESSION_KEYS.TOKEN, nextToken);
    else sessionStorage.removeItem(SESSION_KEYS.TOKEN);

    if (nextUser) writeJson(SESSION_KEYS.USER, nextUser);
    else sessionStorage.removeItem(SESSION_KEYS.USER);

    if (nextOrg) sessionStorage.setItem(SESSION_KEYS.ORG, nextOrg);
  }

  function persistSetupSession(nextSetup) {
    setSetupSession(nextSetup);
    writeJson(SESSION_KEYS.SETUP_SESSION, nextSetup);
  }

  function startOrganizationSetup({ orgName, teamSize, industry, fullName, email }) {
    if (!orgName?.trim()) {
      showToast('Please enter your organization name');
      return false;
    }
    const cleanOrg = orgName.trim();
    const nextPending = {
      orgName: cleanOrg,
      teamSize: teamSize || '',
      industry: industry || '',
      fullName: fullName || '',
      email: email || '',
    };
    setPendingOrg(nextPending);
    writeJson(SESSION_KEYS.PENDING_ORG, nextPending);
    setOrganizationName(cleanOrg);
    sessionStorage.setItem(SESSION_KEYS.ORG, cleanOrg);
    return true;
  }

  async function completeOrgSignup({ orgName, fullName, email, password }) {
    const cleanOrg = (orgName || pendingOrg?.orgName || '').trim();
    const cleanName = String(fullName || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();

    if (!cleanOrg || !cleanName || !cleanEmail || !password) {
      showToast('Please enter organization name, full name, email and password');
      return { ok: false, error: 'All fields are required' };
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      showToast('Enter a valid work email address');
      return { ok: false, error: 'Enter a valid work email address' };
    }
    if (String(password).length < 8) {
      showToast('Password must be at least 8 characters');
      return { ok: false, error: 'Password must be at least 8 characters' };
    }

    /* Do NOT auto-login after company registration: store setup-only session for /questionnaire */
    if (ENV.DATA_MODE === 'api') {
      try {
        const res = await apiRequest(ENDPOINTS.AUTH.REGISTER_ORG, {
          method: 'POST',
          body: { orgName: cleanOrg, adminName: cleanName, email: cleanEmail, password },
        });
        const resolvedOrg = res.organizationName || cleanOrg;
        persistSetupSession({
          token: res.token,
          organizationName: resolvedOrg,
          teamSize: pendingOrg?.teamSize || '',
          email: cleanEmail,
          fullName: cleanName,
        });
        setOrganizationName(resolvedOrg);
        sessionStorage.setItem(SESSION_KEYS.ORG, resolvedOrg);
        setLastRegisteredEmail(cleanEmail);
        sessionStorage.setItem(SESSION_KEYS.LAST_EMAIL, cleanEmail);
        setPendingOrg(null);
        writeJson(SESSION_KEYS.PENDING_ORG, null);
        showToast(`Organization "${resolvedOrg}" registered. Complete the setup questions next.`);
        return { ok: true };
      } catch (err) {
        showToast(err.message);
        return { ok: false, error: err.message };
      }
    }

    /* Demo mode: persist registered admin credentials so /login validates them */
    const demoAdmins = readJson(SESSION_KEYS.DEMO_ADMINS, []);
    const builtInEmails = Object.values(DEMO_ACCOUNTS).map((a) => a.email.toLowerCase());
    if (
      builtInEmails.includes(cleanEmail) ||
      demoAdmins.some((a) => a.email.toLowerCase() === cleanEmail)
    ) {
      const msg = 'An account with this email already exists';
      showToast(msg);
      return { ok: false, error: msg };
    }

    const newDemoAdmin = {
      id: Date.now(),
      fullName: cleanName,
      firstName: cleanName.split(' ')[0],
      email: cleanEmail,
      password: String(password),
      role: 'admin',
      organizationName: cleanOrg,
      department: 'Management',
      jobTitle: 'Founder / Admin',
      teamSize: pendingOrg?.teamSize || '',
      industry: pendingOrg?.industry || '',
    };
    writeJson(SESSION_KEYS.DEMO_ADMINS, [...demoAdmins, newDemoAdmin]);

    persistSetupSession({
      token: null,
      organizationName: cleanOrg,
      teamSize: pendingOrg?.teamSize || '',
      email: cleanEmail,
      fullName: cleanName,
    });
    setOrganizationName(cleanOrg);
    sessionStorage.setItem(SESSION_KEYS.ORG, cleanOrg);
    setLastRegisteredEmail(cleanEmail);
    sessionStorage.setItem(SESSION_KEYS.LAST_EMAIL, cleanEmail);
    setPendingOrg(null);
    writeJson(SESSION_KEYS.PENDING_ORG, null);
    showToast(`Organization "${cleanOrg}" registered. Complete the setup questions next.`);
    return { ok: true };
  }

  function finishQuestionnaire() {
    persistSetupSession(null);
    sessionStorage.removeItem(SESSION_KEYS.WIZARD_STEP);
    sessionStorage.removeItem('zyra_org_substep');
    sessionStorage.removeItem('zyra_org_selection');
    sessionStorage.removeItem('zyra_questionnaire_step');
    sessionStorage.removeItem(SESSION_KEYS.PENDING_ORG);
    setPendingOrg(null);
    showToast('Organization setup saved. Please sign in to access your dashboard.');
  }

  async function login({ role, email, password }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !password) {
      showToast('Enter email and password');
      return { ok: false, error: 'Enter email and password' };
    }

    if (ENV.DATA_MODE === 'api') {
      try {
        const res = await apiRequest(ENDPOINTS.AUTH.LOGIN, {
          method: 'POST',
          body: { email: cleanEmail, password },
        });
        const nextUser = { ...res.user, firstName: res.user.fullName?.split(' ')[0] };
        persistSetupSession(null);
        sessionStorage.removeItem(SESSION_KEYS.LAST_EMAIL);
        setLastRegisteredEmail('');
        persistSession(res.token, nextUser, res.user.organizationName || organizationName);
        showToast(`Signed in as ${ROLE_SHORT_LABELS[res.user.role] || res.user.role}`);
        return { ok: true, role: res.user.role };
      } catch (err) {
        showToast(err.message);
        return { ok: false, error: err.message };
      }
    }

    /* Demo mode: strictly validate credentials for newly registered org admins */
    const demoAdmins = readJson(SESSION_KEYS.DEMO_ADMINS, []);
    const matchedRegistered = demoAdmins.find((a) => a.email.toLowerCase() === cleanEmail);
    if (matchedRegistered) {
      if (matchedRegistered.password !== String(password)) {
        showToast('Invalid credentials');
        return { ok: false, error: 'Invalid credentials' };
      }
      const { password: _removed, ...safeUser } = matchedRegistered;
      persistSetupSession(null);
      sessionStorage.removeItem(SESSION_KEYS.LAST_EMAIL);
      setLastRegisteredEmail('');
      persistSession(null, safeUser, safeUser.organizationName || organizationName);
      showToast(`Signed in as ${ROLE_SHORT_LABELS.admin}`);
      return { ok: true, role: 'admin' };
    }

    /* Built-in demo accounts fallback */
    const demoProfile = DEMO_ACCOUNTS[role];
    if (!demoProfile) {
      showToast('Invalid credentials');
      return { ok: false, error: 'Invalid credentials' };
    }
    persistSetupSession(null);
    sessionStorage.removeItem(SESSION_KEYS.LAST_EMAIL);
    setLastRegisteredEmail('');
    persistSession(null, { ...demoProfile, email: cleanEmail }, organizationName);
    showToast(`Signed in as ${ROLE_SHORT_LABELS[role]}`);
    return { ok: true, role };
  }

  async function logout() {
    const activeToken = token;
    persistSession(null, null, BRAND.NAME);
    sessionStorage.removeItem(SESSION_KEYS.ORG);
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
        setupSession,
        lastRegisteredEmail,
        organizationName,
        role: user?.role || null,
        startOrganizationSetup,
        completeOrgSignup,
        finishQuestionnaire,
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
