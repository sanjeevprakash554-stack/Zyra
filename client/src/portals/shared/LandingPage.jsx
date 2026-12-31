import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { LANDING_SEED } from '../../seed/landing.seed';
import BrandLogo from '../../components/ui/BrandLogo';

const PILLAR_ICONS = [Users, Clock, Award];

export default function LandingPage() {
  return (
    <div className="sp-landing">
      <header className="sp-header">
        <div className="sp-header-inner">
          <div className="sp-brand-group">
            <BrandLogo label={LANDING_SEED.brandName} />
            <span className="sp-header-tag">{LANDING_SEED.headerTag}</span>
          </div>

          <div className="landing-nav-actions">
            <Link to="/login" className="btn secondary small">
              {LANDING_SEED.authLabels.signInLabel}
            </Link>
            <Link to="/signup" className="btn small">
              {LANDING_SEED.authLabels.signUpLabel} <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </header>

      <main className="sp-main">
        <div className="sp-container">
          <div className="sp-hero">
            <div className="hero-badge" style={{ marginBottom: 12 }}>
              <Sparkles size={13} />
              <span>{LANDING_SEED.hero.badge}</span>
            </div>
            <h1>{LANDING_SEED.hero.headline}</h1>
            <p className="sp-hero-sub">{LANDING_SEED.hero.subheadline}</p>

            <div className="unique-hero-actions">
              <Link to="/signup" className="btn">
                {LANDING_SEED.hero.primaryCta} <ArrowRight size={16} />
              </Link>
              <Link to="/login" className="btn secondary">
                {LANDING_SEED.hero.secondaryCta}
              </Link>
            </div>
          </div>

          <div className="grid three sp-cards">
            {LANDING_SEED.pillars.map((item, idx) => {
              const Icon = PILLAR_ICONS[idx] || CheckCircle2;
              return (
                <div className="card sp-card" key={item.title}>
                  <div className="sp-card-head">
                    <div className="stat-icon">
                      <Icon size={17} />
                    </div>
                    <h3>{item.title}</h3>
                  </div>
                  <p className="muted">{item.description}</p>
                </div>
              );
            })}
          </div>

          <div className="sp-steps-bar">
            {LANDING_SEED.workflowSteps.map((s) => (
              <div className="sp-step-item" key={s.step}>
                <span className="unique-step-num">{s.step}</span>
                <span>{s.title}</span>
              </div>
            ))}
          </div>
        </div>
      </main>

      <footer className="sp-footer">
        <div className="sp-footer-inner">
          <div className="sp-footer-brand">
            <BrandLogo label={LANDING_SEED.brandName} />
            <span className="sp-footer-tagline">{LANDING_SEED.footer.tagline}</span>
          </div>

          <div className="sp-footer-right">
            <nav className="sp-footer-links" aria-label="Footer navigation">
              <Link to="/login">{LANDING_SEED.authLabels.signInLabel}</Link>
              <Link to="/signup">{LANDING_SEED.authLabels.signUpLabel}</Link>
              <Link to="/invite">Employee Onboarding</Link>
            </nav>
            <div className="sp-footer-copy">
              <ShieldCheck size={13} />
              <span>{LANDING_SEED.footer.copyright}</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
