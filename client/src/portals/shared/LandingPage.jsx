import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Check,
  Clock,
  Layers,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { LANDING_SEED } from '../../seed/landing.seed';
import { useAuth } from '../../context/AuthContext';
import BrandLogo from '../../components/ui/BrandLogo';
import Pill from '../../components/ui/Pill';

const BENEFIT_ICONS = [Clock, Sparkles, Layers, Smartphone];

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

      <section id="create-org" className="keka-hero-band">
        <div className="landing-container keka-hero">
          <div>
            <div className="hero-badge">
              <Building2 size={14} />
              <span>{LANDING_SEED.hero.badge}</span>
            </div>
            <h1>{LANDING_SEED.hero.headline}</h1>
            <p className="keka-hero-sub">{LANDING_SEED.hero.subheadline}</p>

            <ul className="org-points" style={{ marginBottom: 24 }}>
              {LANDING_SEED.hero.highlights.map((item) => (
                <li key={item}>
                  <Check size={16} color="var(--green)" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="keka-trust-grid">
              {LANDING_SEED.hero.trustBadges.map((badge) => (
                <div className="keka-trust-item" key={badge.label}>
                  <b>{badge.value}</b>
                  <span>{badge.label}</span>
                </div>
              ))}
            </div>
          </div>

          <form className="card keka-hero-form" onSubmit={handleSubmit}>
            <div className="section-head" style={{ marginBottom: 6 }}>
              <h2 style={{ fontSize: 19 }}>{LANDING_SEED.orgSetup.title}</h2>
              <Pill tone="blue">Step 1 of 2</Pill>
            </div>
            <p className="muted" style={{ margin: '0 0 18px', fontSize: 13 }}>
              {LANDING_SEED.orgSetup.subtitle}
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
        </div>
      </section>

      <section id="benefits" className="landing-container">
        <div className="landing-section-head centered">
          <div className="hero-badge">
            <Sparkles size={14} />
            <span>{LANDING_SEED.benefitsHeader.badge}</span>
          </div>
          <h2>{LANDING_SEED.benefitsHeader.title}</h2>
          <p className="muted">{LANDING_SEED.benefitsHeader.subtitle}</p>
        </div>

        <div className="grid four-cols">
          {LANDING_SEED.benefits.map((item, idx) => {
            const Icon = BENEFIT_ICONS[idx] || ShieldCheck;
            return (
              <div className="card" key={item.title}>
                <div className="stat-icon" style={{ marginBottom: 12 }}>
                  <Icon size={18} />
                </div>
                <h3 style={{ margin: '0 0 8px', fontSize: 16 }}>{item.title}</h3>
                <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section id="highlights" className="keka-dark-band">
        <div className="landing-container">
          <div className="landing-section-head centered">
            <h2 style={{ color: 'var(--white)' }}>{LANDING_SEED.highlightsSection.title}</h2>
            <p style={{ color: 'var(--sidebar-link)', margin: 0 }}>
              {LANDING_SEED.highlightsSection.subtitle}
            </p>
          </div>

          <div className="grid three">
            {LANDING_SEED.highlightsSection.cards.map((card) => (
              <div className="keka-dark-card" key={card.title}>
                <div className="section-head">
                  <h3 style={{ margin: 0, fontSize: 18, color: 'var(--white)' }}>{card.title}</h3>
                  <Pill tone={card.tone}>{card.badge}</Pill>
                </div>
                <p style={{ color: 'var(--sidebar-link)', margin: 0, fontSize: 13, lineHeight: 1.6 }}>
                  {card.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="workflow" className="landing-section">
        <div className="landing-container">
          <div className="landing-section-head centered">
            <h2>{LANDING_SEED.workflowHeader.title}</h2>
            <p className="muted">{LANDING_SEED.workflowHeader.subtitle}</p>
          </div>

          <div className="grid three">
            {LANDING_SEED.workflowSteps.map((item) => (
              <div className="card" key={item.step}>
                <Pill tone="blue">Step {item.step}</Pill>
                <h3 style={{ margin: '12px 0 6px', fontSize: 17 }}>{item.title}</h3>
                <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                  {item.description}
                </p>
              </div>
            ))}
          </div>

          <div className="card keka-bottom-cta">
            <div>
              <h2 style={{ margin: '0 0 6px', fontSize: 22 }}>{LANDING_SEED.bottomCta.headline}</h2>
              <p className="muted" style={{ margin: 0 }}>
                {LANDING_SEED.bottomCta.subheadline}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <a href="#create-org" className="btn">
                {LANDING_SEED.bottomCta.primaryLabel} <ArrowRight size={16} />
              </a>
              <Link to="/signup" className="btn secondary">
                {LANDING_SEED.bottomCta.secondaryLabel}
              </Link>
            </div>
          </div>
        </div>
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
            <a href="#benefits">Why Us</a>
            <a href="#highlights">Highlights</a>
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
