import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, Check } from 'lucide-react';
import { LANDING_SEED } from '../../seed/landing.seed';
import { useAuth } from '../../context/AuthContext';

export default function LandingPage() {
  const { pendingOrg, startOrganizationSetup } = useAuth();
  const navigate = useNavigate();

  const [orgName, setOrgName] = useState(pendingOrg?.orgName || '');
  const [teamSize, setTeamSize] = useState(pendingOrg?.teamSize || LANDING_SEED.teamSizes[0]);
  const [industry, setIndustry] = useState(pendingOrg?.industry || LANDING_SEED.industries[0]);

  function handleSubmit(e) {
    e.preventDefault();
    const ok = startOrganizationSetup({ orgName, teamSize, industry });
    if (ok) {
      navigate('/signup');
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
            <span>Step 1 of 2 · Organization</span>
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
          <h2 style={{ margin: '0 0 6px', fontSize: 19 }}>Create organization</h2>
          <p className="muted" style={{ margin: '0 0 18px', fontSize: 13 }}>
            Enter your company name to continue to sign up.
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

          {/*
          <div className="field">
            <label htmlFor="orgIndustry">Industry</label>
            <select
              id="orgIndustry"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
            >
              {LANDING_SEED.industries.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
          */}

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
