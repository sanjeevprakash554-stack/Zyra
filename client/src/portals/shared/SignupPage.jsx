import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Building2 } from 'lucide-react';
import { LANDING_SEED } from '../../seed/landing.seed';
import { useAuth } from '../../context/AuthContext';
import BrandLogo from '../../components/ui/BrandLogo';
import Pill from '../../components/ui/Pill';

export default function SignupPage() {
  const { pendingOrg, startOrganizationSetup, completeOrgSignup } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(pendingOrg?.orgName ? 2 : 1);
  const [orgName, setOrgName] = useState(pendingOrg?.orgName || '');
  const [teamSize, setTeamSize] = useState(
    pendingOrg?.teamSize || LANDING_SEED.orgSetup.teamSizes[0]
  );
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  function handleOrgNext(e) {
    e.preventDefault();
    const ok = startOrganizationSetup({
      orgName,
      teamSize,
      industry: LANDING_SEED.orgSetup.industries[0],
    });
    if (ok) {
      setStep(2);
    }
  }

  async function handleSignupSubmit(e) {
    e.preventDefault();
    const ok = await completeOrgSignup({ orgName, fullName, email, password });
    if (ok) {
      navigate('/app/dashboard');
    }
  }

  return (
    <section className="auth-screen">
      <div className="auth-card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            marginBottom: 18,
          }}
        >
          <BrandLogo label={LANDING_SEED.brandName} />
          <Pill tone="blue">Step {step} of 2</Pill>
        </div>

        {step === 1 ? (
          <form onSubmit={handleOrgNext}>
            <h2 style={{ margin: '0 0 4px', fontSize: 20 }}>{LANDING_SEED.orgSetup.title}</h2>
            <p className="muted" style={{ margin: '0 0 18px', fontSize: 13 }}>
              {LANDING_SEED.orgSetup.subtitle}
            </p>

            <div className="field">
              <label htmlFor="signupOrgName">Organization name *</label>
              <input
                id="signupOrgName"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="e.g. Zyra Technologies"
              />
            </div>

            <div className="field">
              <label htmlFor="signupTeamSize">Team size</label>
              <select
                id="signupTeamSize"
                value={teamSize}
                onChange={(e) => setTeamSize(e.target.value)}
              >
                {LANDING_SEED.orgSetup.teamSizes.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </div>

            <button className="btn" type="submit" style={{ width: '100%', marginTop: 4 }}>
              {LANDING_SEED.orgSetup.nextLabel} <ArrowRight size={16} />
            </button>
          </form>
        ) : (
          <form onSubmit={handleSignupSubmit}>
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
                  <b style={{ fontSize: 13, display: 'block' }}>{orgName}</b>
                  <small className="muted">{teamSize}</small>
                </div>
              </div>
              <button type="button" className="link-btn" onClick={() => setStep(1)}>
                <ArrowLeft size={12} style={{ verticalAlign: 'middle', marginRight: 3 }} />
                Edit
              </button>
            </div>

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
          </form>
        )}

        <p className="muted" style={{ textAlign: 'center', fontSize: 13, margin: '16px 0 0' }}>
          {LANDING_SEED.authLabels.signInPrompt}{' '}
          <Link to="/login" className="link-btn">
            {LANDING_SEED.authLabels.signInLabel}
          </Link>
        </p>

        <div style={{ textAlign: 'center', marginTop: 10 }}>
          <Link to="/" className="muted" style={{ fontSize: 12 }}>
            ← Back to home
          </Link>
        </div>
      </div>
    </section>
  );
}
