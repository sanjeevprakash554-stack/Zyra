import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ROLES, ROLE_LABELS } from '../../config/roles';
import { DEMO_ACCOUNTS } from '../../seed/shared.seed';
import { useAuth } from '../../context/AuthContext';
import BrandLogo from '../../components/ui/BrandLogo';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState(ROLES.USER);
  const [email, setEmail] = useState(DEMO_ACCOUNTS[ROLES.USER].email);
  const [password, setPassword] = useState('demo123');

  function handleRoleChange(nextRole) {
    setRole(nextRole);
    setEmail(DEMO_ACCOUNTS[nextRole]?.email || '');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const ok = await login({ role, email, password });
    if (ok) {
      navigate('/app/dashboard');
    }
  }

  return (
    <section className="auth-screen">
      <form className="auth-card" onSubmit={handleSubmit}>
        <BrandLogo style={{ marginBottom: 8 }} />
        <p className="muted" style={{ margin: '0 0 22px' }}>
          Sign in to your workspace
        </p>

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

        <div className="field">
          <label htmlFor="loginEmail">Email</label>
          <input
            id="loginEmail"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter email"
          />
        </div>

        <div className="field">
          <label htmlFor="loginPassword">Password</label>
          <input
            id="loginPassword"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password"
          />
        </div>

        <button className="btn" type="submit" style={{ width: '100%', marginTop: 4 }}>
          Sign in
        </button>

        <div style={{ marginTop: 12, textAlign: 'center' }}>
          <Link to="/reset-password" className="link-btn">
            Forgot password?
          </Link>
        </div>

        <div style={{ marginTop: 8, textAlign: 'center' }}>
          <Link to="/" className="link-btn">
            ← Back to Organization Landing Page
          </Link>
        </div>

        <p className="footer-note">
          Demo access: choose User, HR or Admin. Sample credentials are prefilled; switch{' '}
          <code>VITE_DATA_MODE=api</code> in <code>client/.env</code> to authenticate against PostgreSQL.
        </p>
      </form>
    </section>
  );
}
