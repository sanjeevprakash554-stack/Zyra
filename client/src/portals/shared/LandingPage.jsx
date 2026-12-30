import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Layers, Sparkles, Users } from 'lucide-react';
import { LANDING_SEED } from '../../seed/landing.seed';
import BrandLogo from '../../components/ui/BrandLogo';

const PILLAR_ICONS = [Users, Sparkles, Layers];

export default function LandingPage() {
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

      <section className="unique-hero-wrap">
        <div className="landing-container unique-hero">
          <div className="hero-badge">
            <Sparkles size={14} />
            <span>{LANDING_SEED.hero.badge}</span>
          </div>
          <h1>{LANDING_SEED.hero.headline}</h1>
          <p className="unique-hero-sub">{LANDING_SEED.hero.subheadline}</p>

          <div className="unique-hero-actions">
            <Link to="/signup" className="btn">
              {LANDING_SEED.hero.primaryCta} <ArrowRight size={16} />
            </Link>
            <Link to="/login" className="btn secondary">
              {LANDING_SEED.hero.secondaryCta}
            </Link>
          </div>

          <div className="card unique-snapshot-bar">
            {LANDING_SEED.hero.snapshotStats.map((stat) => (
              <div key={stat.label} className="unique-snapshot-item">
                <b>{stat.value}</b>
                <span>{stat.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="overview" className="landing-container">
        <div className="landing-section-head centered">
          <h2>{LANDING_SEED.pillarsHeader.title}</h2>
          <p className="muted">{LANDING_SEED.pillarsHeader.subtitle}</p>
        </div>

        <div className="grid three">
          {LANDING_SEED.pillars.map((item, idx) => {
            const Icon = PILLAR_ICONS[idx] || CheckCircle2;
            return (
              <div className="card unique-pillar-card" key={item.title}>
                <div className="stat-icon" style={{ marginBottom: 14 }}>
                  <Icon size={18} />
                </div>
                <h3 style={{ margin: '0 0 8px', fontSize: 17 }}>{item.title}</h3>
                <p className="muted" style={{ margin: 0, fontSize: 14 }}>
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section id="steps" className="landing-section">
        <div className="landing-container">
          <div className="landing-section-head centered">
            <h2>{LANDING_SEED.stepsHeader.title}</h2>
          </div>

          <div className="grid three">
            {LANDING_SEED.workflowSteps.map((item) => (
              <div className="unique-step-card" key={item.step}>
                <span className="unique-step-num">{item.step}</span>
                <div>
                  <h3 style={{ margin: '0 0 4px', fontSize: 16 }}>{item.title}</h3>
                  <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="landing-footer">
        <div className="landing-container unique-footer-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <BrandLogo label={LANDING_SEED.brandName} />
            <span className="muted" style={{ fontSize: 13 }}>
              {LANDING_SEED.footer.copyright}
            </span>
          </div>
          <div className="landing-footer-links">
            <Link to="/login">{LANDING_SEED.authLabels.signInLabel}</Link>
            <Link to="/signup">{LANDING_SEED.authLabels.signUpLabel}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
