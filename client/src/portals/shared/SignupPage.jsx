import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2 } from 'lucide-react';
import { LANDING_SEED } from '../../seed/landing.seed';
import { useAuth } from '../../context/AuthContext';
import BrandLogo from '../../components/ui/BrandLogo';
import Pill from '../../components/ui/Pill';

export default function SignupPage() {
  const { pendingOrg, completeOrgSignup } = useAuth();
  const navigate = useNavigate();

  const [orgName, setOrgName] = useState(pendingOrg?.orgName || '');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    const ok = await completeOrgSignup({ orgName, fullName, email, password });
    if (ok) {
      navigate('/app/dashboard');
    }
  }

  return (
    <section className="auth-screen">
      <form className="auth-card" onSubmit={handleSubmit}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            marginBottom: 14,
          }}
        >
          <BrandLogo label={LANDING_SEED.brandName} />
          <Pill tone="blue">{pendingOrg?.orgName ? 'Step 2 of 2' : 'Sign Up'}</Pill>
        </div>

        {pendingOrg?.orgName ? (
          <div
            className="card"
            style={{
              padding: '10px 12px',
              marginBottom: 16,
              boxShadow: 'none',
              background: 'var(--bg)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Building2 size={16} color="var(--brand)" />
              <div>
                <b style={{ fontSize: 13, display: 'block' }}>{pendingOrg.orgName}</b>
                <small className="muted">{pendingOrg.teamSize}</small>
              </div>
            </div>
            <Link to="/" className="link-btn">
              Change
            </Link>
          </div>
        ) : (
          <div className="field">
            <label htmlFor="signupOrgName">Organization name *</label>
            <input
              id="signupOrgName"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="e.g. Zyra Technologies"
            />
          </div>
        )}

        <h2 style={{ margin: '0 0 4px', fontSize: 20 }}>{LANDING_SEED.signup.title}</h2>
        <p className="muted" style={{ margin: '0 0 18px', fontSize: 13 }}>
          {LANDING_SEED.signup.subtitle}
        </p>

        <div className="field">
          <label htmlFor="signupName">Full name *</label>
          <input
            id="signupName"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g. Sanjeev Prakash"
          />
        </div>

        <div className="field">
          <label htmlFor="signupEmail">Work email *</label>
          <input
            id="signupEmail"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
          />
        </div>

        <div className="field">
          <label htmlFor="signupPassword">Create password *</label>
          <input
            id="signupPassword"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Create a password"
          />
        </div>

        <button className="btn" type="submit" style={{ width: '100%', marginTop: 4 }}>
          {LANDING_SEED.signup.buttonLabel} <ArrowRight size={16} />
        </button>

        <p className="muted" style={{ textAlign: 'center', fontSize: 13, margin: '14px 0 0' }}>
          {LANDING_SEED.authLabels.signInPrompt}{' '}
          <Link to="/login" className="link-btn">
            {LANDING_SEED.authLabels.signInLabel}
          </Link>
        </p>
      </form>
    </section>
  );
}
