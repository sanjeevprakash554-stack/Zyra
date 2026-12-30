import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, Check } from 'lucide-react';
import { LANDING_SEED } from '../../seed/landing.seed';
import { useAuth } from '../../context/AuthContext';

export default function LandingPage() {
  const { createOrganization } = useAuth();
  const navigate = useNavigate();

  const [orgName, setOrgName] = useState('');
  const [adminName, setAdminName] = useState('');
  const [email, setEmail] = useState('');
  const [teamSize, setTeamSize] = useState(LANDING_SEED.teamSizes[0]);
  const [password, setPassword] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    const ok = await createOrganization({ orgName, adminName, email, teamSize, password });
    if (ok) {
      navigate('/app/dashboard');
    }
  }

  return (
    <div className="landing">
      <header className="landing-nav">
        <div className="landing-nav-inner">
          <div className="brand">
            <span className="logo">W</span>
            <span>{LANDING_SEED.brandName}</span>
          </div>
          <Link to="/login" className="btn secondary small">
            {LANDING_SEED.signInLinkLabel}
          </Link>
        </div>
      </header>

      <main className="landing-container org-create-wrap">
        <div className="org-intro">
          <div className="hero-badge">
            <Building2 size={14} />
            <span>New Organization Setup</span>
          </div>
          <h1>{LANDING_SEED.headline}</h1>
          <p>{LANDING_SEED.subheadline}</p>

          <ul className="org-points">
            {LANDING_SEED.points.map((point) => (
              <li key={point}>
                <Check size={16} color="var(--green)" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <form className="card org-form-card" onSubmit={handleSubmit}>
          <h2 style={{ margin: '0 0 6px', fontSize: 19 }}>Set up your organization</h2>
          <p className="muted" style={{ margin: '0 0 18px', fontSize: 13 }}>
            Enter your company details to launch your HR &amp; work portal.
          </p>

          <div className="field">
            <label htmlFor="orgName">Organization name *</label>
            <input
              id="orgName"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="e.g. Zyra Technologies"
            />
          </div>

          <div className="field">
            <label htmlFor="adminName">Your name (Admin / MD) *</label>
            <input
              id="adminName"
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              placeholder="e.g. Sanjeev Prakash"
            />
          </div>

          <div className="field">
            <label htmlFor="orgEmail">Work email *</label>
            <input
              id="orgEmail"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
            />
          </div>

          <div className="field">
            <label htmlFor="teamSize">Team size</label>
            <select
              id="teamSize"
              value={teamSize}
              onChange={(e) => setTeamSize(e.target.value)}
            >
              {LANDING_SEED.teamSizes.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="orgPassword">Create password *</label>
            <input
              id="orgPassword"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a password"
            />
          </div>

          <button className="btn" type="submit" style={{ width: '100%', marginTop: 4 }}>
            {LANDING_SEED.submitLabel} <ArrowRight size={16} />
          </button>

          <p className="muted" style={{ textAlign: 'center', fontSize: 13, margin: '14px 0 0' }}>
            {LANDING_SEED.signInPrompt}{' '}
            <Link to="/login" className="link-btn">
              {LANDING_SEED.signInLinkLabel}
            </Link>
          </p>
        </form>
      </main>
    </div>
  );
}
