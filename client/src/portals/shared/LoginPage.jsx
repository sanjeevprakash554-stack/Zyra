import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ENV } from '../../config/env';
import { ROLES, ROLE_LABELS } from '../../config/roles';
import { DEMO_ACCOUNTS } from '../../seed/shared.seed';
import { useAuth } from '../../context/AuthContext';
import BrandLogo from '../../components/ui/BrandLogo';
import '../../theme/zyra-scoped-theme.css';

export default function LoginPage() {
  const { login, lastRegisteredEmail, organizationName, finishQuestionnaire } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const finishedRef = useRef(false);

  useEffect(() => {
    if (location.state?.finishSetup && !finishedRef.current) {
      finishedRef.current = true;
      finishQuestionnaire();
      navigate('/login', { replace: true, state: null });
    }
  }, [location.state, finishQuestionnaire, navigate]);

  const isApi = ENV.DATA_MODE === 'api';
  const hasRegisteredEmail = Boolean(lastRegisteredEmail);

  const [role, setRole] = useState(hasRegisteredEmail ? ROLES.ADMIN : ROLES.USER);
  const [email, setEmail] = useState(
    lastRegisteredEmail || (isApi ? '' : DEMO_ACCOUNTS[ROLES.USER].email)
  );
  const [password, setPassword] = useState(
    hasRegisteredEmail || isApi ? '' : 'demo123'
  );
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (lastRegisteredEmail) {
      setRole(ROLES.ADMIN);
      setEmail(lastRegisteredEmail);
      setPassword('');
    }
  }, [lastRegisteredEmail]);

  function handleRoleChange(nextRole) {
    setRole(nextRole);
    setError('');
    if (!hasRegisteredEmail && !isApi) {
      setEmail(DEMO_ACCOUNTS[nextRole]?.email || '');
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Enter your email and password');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const res = await login({ role, email, password });
      if (res?.ok) {
        navigate('/app/dashboard', { replace: true });
      } else if (res?.error) {
        setError(res.error);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-screen zyra-lavender-theme">
      <form className="auth-card" onSubmit={handleSubmit} noValidate>
        <BrandLogo style={{ marginBottom: 8 }} />
        <p className="muted" style={{ margin: '0 0 18px' }}>
          {hasRegisteredEmail
            ? `Setup complete for ${organizationName}. Sign in with your registered administrator credentials.`
            : 'Sign in to your workspace'}
        </p>

        {!isApi && (
          <div className="field">
            <label htmlFor="loginRole">Login as</label>
            <select
              id="loginRole"
              value={role}
              onChange={(e) => handleRoleChange(e.target.value)}
            >
              {Object.entries(ROLE_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="field">
          <label htmlFor="loginEmail">Email</label>
          <input
            id="loginEmail"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError('');
            }}
            placeholder="Enter email"
          />
        </div>

        <div className="field">
          <label htmlFor="loginPassword">Password</label>
          <input
            id="loginPassword"
            type="password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (error) setError('');
            }}
            placeholder="Enter password"
          />
        </div>

        {error && (
          <div style={{ marginBottom: 12 }}>
            <span className="error-text">{error}</span>
          </div>
        )}

        <button
          className="btn"
          type="submit"
          disabled={submitting}
          style={{ width: '100%', marginTop: 4 }}
        >
          {submitting ? 'Signing in...' : 'Sign in'}
        </button>

        <p className="muted" style={{ textAlign: 'center', fontSize: 13, margin: '16px 0 0' }}>
          New organization?{' '}
          <Link to="/signup" className="link-btn">
            Create organization
          </Link>
        </p>

        <div style={{ marginTop: 10, textAlign: 'center' }}>
          <Link to="/" className="muted" style={{ fontSize: 12 }}>
            ← Back to Organization Landing Page
          </Link>
        </div>

        {!isApi && (
          <p className="footer-note">
            Demo mode: registered organization admins must sign in with their chosen password. Built-in
            sample accounts can be switched using the role dropdown; set{' '}
            <code>VITE_DATA_MODE=api</code> in <code>client/.env</code> to authenticate against
            PostgreSQL.
          </p>
        )}
      </form>
    </section>
  );
}
