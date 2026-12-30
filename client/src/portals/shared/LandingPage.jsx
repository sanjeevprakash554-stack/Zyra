import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  IndianRupee,
  ShieldCheck,
} from 'lucide-react';
import { LANDING_SEED } from '../../seed/landing.seed';
import { useAuth } from '../../context/AuthContext';
import BrandLogo from '../../components/ui/BrandLogo';
import Pill from '../../components/ui/Pill';

const FEATURE_ICONS = [Clock, IndianRupee, BarChart3, ShieldCheck];

export default function LandingPage() {
  const { pendingOrg, startOrganizationSetup } = useAuth();
  const navigate = useNavigate();

  const [orgName, setOrgName] = useState(pendingOrg?.orgName || '');
  const [teamSize, setTeamSize] = useState(pendingOrg?.teamSize || LANDING_SEED.orgSetup.teamSizes[0]);
  const [industry] = useState(pendingOrg?.industry || LANDING_SEED.orgSetup.industries[0]);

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
          <BrandLogo label={LANDING_SEED.brandName} />

          <nav className="landing-links" aria-label="Landing sections">
            {LANDING_SEED.navLinks.map((item) => (
              <a key={item.href} href={item.href}>
                {item.label}
              </a>
            ))}
          </nav>

          <div className="landing-nav-actions">
            <Link to="/login" className="btn secondary small">
              {LANDING_SEED.authLabels.signInLabel}
            </Link>
            <Link to="/signup" className="btn small">
              {LANDING_SEED.authLabels.signUpLabel}
            </Link>
          </div>
        </div>
      </header>

      <section className="landing-container hero">
        <div>
          <div className="hero-badge">
            <Building2 size={14} />
            <span>{LANDING_SEED.hero.badge}</span>
          </div>
          <h1>{LANDING_SEED.hero.headline}</h1>
          <p>{LANDING_SEED.hero.subheadline}</p>

          <div className="hero-actions">
            <a href="#create-org" className="btn">
              {LANDING_SEED.hero.primaryCta} <ArrowRight size={16} />
            </a>
            <a href="#portals" className="btn secondary">
              {LANDING_SEED.hero.secondaryCta}
            </a>
          </div>

          <div className="hero-metrics">
            {LANDING_SEED.hero.metrics.map((m) => (
              <div key={m.label} className="hero-metric-item">
                <b>{m.value}</b>
                <span>{m.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="section-head">
            <h2>Workspace Overview</h2>
            <Pill tone="green">Live Structure</Pill>
          </div>
          {LANDING_SEED.hero.previewItems.map((item) => (
            <div className="activity" key={item.title}>
              <span className={`dot ${item.tone}`} />
              <div className="activity-main">
                <b>{item.title}</b>
                <small>{item.detail}</small>
              </div>
              <Pill tone={item.tone}>{item.pill}</Pill>
            </div>
          ))}
        </div>
      </section>

      <section id="features" className="landing-section">
        <div className="landing-container">
          <div className="landing-section-head">
            <h2>Everything your organization needs</h2>
            <p className="muted">
              Built cleanly for daily operations across employees, HR teams, and leadership.
            </p>
          </div>

          <div className="grid four-cols">
            {LANDING_SEED.features.map((feat, idx) => {
              const Icon = FEATURE_ICONS[idx] || ShieldCheck;
              return (
                <div className="card" key={feat.title}>
                  <div className="stat-icon" style={{ marginBottom: 12 }}>
                    <Icon size={18} />
                  </div>
                  <h3 style={{ margin: '0 0 8px', fontSize: 16 }}>{feat.title}</h3>
                  <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                    {feat.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section id="portals" className="landing-container">
        <div className="landing-section-head">
          <h2>Three dedicated role portals</h2>
          <p className="muted">Each team role gets focused tools without unnecessary clutter.</p>
        </div>

        <div className="grid three">
          {LANDING_SEED.portals.map((portal) => (
            <div className="card" key={portal.id}>
              <div className="section-head">
                <h2>{portal.title}</h2>
                <Pill tone={portal.tone}>{portal.badge}</Pill>
              </div>
              <p className="muted" style={{ marginTop: 0 }}>
                {portal.subtitle}
              </p>
              {portal.features.map((feat) => (
                <div className="activity" key={feat}>
                  <CheckCircle2 size={16} color="var(--green)" style={{ flexShrink: 0 }} />
                  <span style={{ fontSize: 13 }}>{feat}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section id="workflow" className="landing-section">
        <div className="landing-container">
          <div className="landing-section-head">
            <h2>Simple 3-step launch</h2>
            <p className="muted">Start your workspace and onboard your HR and members fast.</p>
          </div>

          <div className="grid three">
            {LANDING_SEED.workflowSteps.map((item) => (
              <div className="card" key={item.step}>
                <Pill tone="blue">Step {item.step}</Pill>
                <h3 style={{ margin: '12px 0 6px', fontSize: 16 }}>{item.title}</h3>
                <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="create-org" className="landing-container org-create-wrap">
        <div className="org-intro">
          <div className="hero-badge">
            <Building2 size={14} />
            <span>{LANDING_SEED.orgSetup.badge}</span>
          </div>
          <h2>{LANDING_SEED.orgSetup.headline}</h2>
          <p>{LANDING_SEED.orgSetup.subheadline}</p>

          <ul className="org-points">
            {LANDING_SEED.orgSetup.points.map((point) => (
              <li key={point}>
                <Check size={16} color="var(--green)" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <form className="card org-form-card" onSubmit={handleSubmit}>
          <h3 style={{ margin: '0 0 6px', fontSize: 19 }}>Create organization</h3>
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
              {LANDING_SEED.orgSetup.industries.map((item) => (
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
              {LANDING_SEED.orgSetup.teamSizes.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>

          <button className="btn" type="submit" style={{ width: '100%', marginTop: 4 }}>
            {LANDING_SEED.orgSetup.submitLabel} <ArrowRight size={16} />
          </button>

          <p className="muted" style={{ textAlign: 'center', fontSize: 13, margin: '14px 0 0' }}>
            {LANDING_SEED.authLabels.signInPrompt}{' '}
            <Link to="/login" className="link-btn">
              {LANDING_SEED.authLabels.signInLabel}
            </Link>
          </p>
        </form>
      </section>

      <footer className="landing-footer">
        <div className="landing-container landing-footer-inner">
          <div>
            <BrandLogo label={LANDING_SEED.brandName} style={{ marginBottom: 8 }} />
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              {LANDING_SEED.footer.tagline}
            </p>
          </div>
          <div className="landing-footer-links">
            <a href="#features">Features</a>
            <a href="#portals">Portals</a>
            <a href="#workflow">How it works</a>
            <Link to="/login">{LANDING_SEED.authLabels.signInLabel}</Link>
            <Link to="/signup">{LANDING_SEED.authLabels.signUpLabel}</Link>
          </div>
        </div>
        <div className="landing-container" style={{ paddingTop: 0, paddingBottom: 24 }}>
          <p className="muted" style={{ margin: 0, fontSize: 12 }}>
            {LANDING_SEED.footer.copyright}
          </p>
        </div>
      </footer>
    </div>
  );
}
