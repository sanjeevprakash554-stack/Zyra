import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, Check, CheckCircle2, Layers } from 'lucide-react';
import { LANDING_SEED } from '../../seed/landing.seed';
import { useAuth } from '../../context/AuthContext';
import BrandLogo from '../../components/ui/BrandLogo';
import Pill from '../../components/ui/Pill';

export default function LandingPage() {
  const { pendingOrg, startOrganizationSetup } = useAuth();
  const navigate = useNavigate();

  const [activeTabId, setActiveTabId] = useState(LANDING_SEED.moduleTabs[0].id);
  const [orgName, setOrgName] = useState(pendingOrg?.orgName || '');
  const [teamSize, setTeamSize] = useState(pendingOrg?.teamSize || LANDING_SEED.orgSetup.teamSizes[0]);
  const [industry] = useState(pendingOrg?.industry || LANDING_SEED.orgSetup.industries[0]);

  const activeTab =
    LANDING_SEED.moduleTabs.find((tab) => tab.id === activeTabId) || LANDING_SEED.moduleTabs[0];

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

      <section id="modules" className="landing-container">
        <div className="landing-section-head centered">
          <div className="hero-badge">
            <Layers size={14} />
            <span>Core Modules</span>
          </div>
          <h2>One unified HRMS across every department</h2>
          <p className="muted">
            Switch between modules below to see how {LANDING_SEED.brandName} connects your team.
          </p>
        </div>

        <div className="keka-tabs" role="tablist" aria-label="HRMS module categories">
          {LANDING_SEED.moduleTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={tab.id === activeTab.id}
              className={`keka-tab-btn ${tab.id === activeTab.id ? 'active' : ''}`}
              onClick={() => setActiveTabId(tab.id)}
            >
              {tab.tabLabel}
            </button>
          ))}
        </div>

        <div className="card keka-tab-panel" role="tabpanel">
          <div>
            <h3 style={{ margin: '0 0 10px', fontSize: 22 }}>{activeTab.title}</h3>
            <p className="muted" style={{ margin: '0 0 18px', fontSize: 14 }}>
              {activeTab.description}
            </p>
            <ul className="org-points" style={{ marginBottom: 22 }}>
              {activeTab.bullets.map((bullet) => (
                <li key={bullet}>
                  <CheckCircle2 size={16} color="var(--brand)" style={{ flexShrink: 0 }} />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
            <a href="#create-org" className="btn soft small">
              Start with {activeTab.tabLabel} <ArrowRight size={14} />
            </a>
          </div>

          <div className="keka-preview-box">
            <div className="section-head">
              <b>{activeTab.previewTitle}</b>
              <Pill tone={activeTab.previewTone}>{activeTab.previewPill}</Pill>
            </div>
            {activeTab.previewRows.map((row) => (
              <div className="activity" key={row.name}>
                <span className={`dot ${row.tone}`} />
                <div className="activity-main">
                  <b>{row.name}</b>
                  <small>{row.meta}</small>
                </div>
                <Pill tone={row.tone}>{row.status}</Pill>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="portals" className="keka-dark-band">
        <div className="landing-container">
          <div className="landing-section-head centered">
            <h2 style={{ color: 'var(--white)' }}>Three role-based portals, zero confusion</h2>
            <p style={{ color: 'var(--sidebar-link)', margin: 0 }}>
              Every person sees only the tools and records meant for their role.
            </p>
          </div>

          <div className="grid three">
            {LANDING_SEED.portals.map((portal) => (
              <div className="keka-dark-card" key={portal.id}>
                <div className="section-head">
                  <h3 style={{ margin: 0, fontSize: 18, color: 'var(--white)' }}>{portal.title}</h3>
                  <Pill tone={portal.tone}>{portal.badge}</Pill>
                </div>
                <p style={{ color: 'var(--sidebar-link)', marginTop: 0, fontSize: 13 }}>
                  {portal.subtitle}
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {portal.features.map((feat) => (
                    <div
                      key={feat}
                      style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 13 }}
                    >
                      <CheckCircle2 size={15} color="var(--green)" style={{ flexShrink: 0 }} />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="workflow" className="landing-section">
        <div className="landing-container">
          <div className="landing-section-head centered">
            <h2>Go from zero to a live HR workspace in 3 steps</h2>
            <p className="muted">
              Create your organization, sign up as Admin, and deploy HR and team members right away.
            </p>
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
            <a href="#modules">Modules</a>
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
