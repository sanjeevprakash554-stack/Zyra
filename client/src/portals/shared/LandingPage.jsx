import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ShieldCheck, Smartphone, Users } from 'lucide-react';
import { LANDING_SEED } from '../../seed/landing.seed';
import Pill from '../../components/ui/Pill';

export default function LandingPage() {
  return (
    <div className="landing">
      <header className="landing-nav">
        <div className="landing-nav-inner">
          <div className="brand">
            <span className="logo">W</span>
            <span>{LANDING_SEED.brandName}</span>
          </div>
          <nav className="landing-links">
            <a href="#portals">Portals</a>
            <a href="#highlights">Features</a>
          </nav>
          <div style={{ display: 'flex', gap: 10 }}>
            <Link to="/login" className="btn small">
              {LANDING_SEED.primaryCta}
            </Link>
          </div>
        </div>
      </header>

      <section className="landing-container hero">
        <div>
          <div className="hero-badge">
            <Users size={14} />
            <span>{LANDING_SEED.badge}</span>
          </div>
          <h1>{LANDING_SEED.headline}</h1>
          <p>{LANDING_SEED.subheadline}</p>
          <div className="hero-actions">
            <Link to="/login" className="btn">
              {LANDING_SEED.primaryCta} <ArrowRight size={16} />
            </Link>
            <a href="#portals" className="btn secondary">
              {LANDING_SEED.secondaryCta}
            </a>
          </div>
        </div>

        <div className="card">
          <div className="section-head">
            <h2>Live Workspace Preview</h2>
            <Pill tone="green">3 Role Portals</Pill>
          </div>
          <div className="activity">
            <span className="dot green" />
            <div className="activity-main">
              <b>Employee Portal</b>
              <small>Check-in/out, Task Board, Leave &amp; My Payslip</small>
            </div>
            <Pill tone="blue">User</Pill>
          </div>
          <div className="activity">
            <span className="dot orange" />
            <div className="activity-main">
              <b>HR Operations</b>
              <small>Bulk Excel Invites, Joining &amp; Exit, 26-day Payroll</small>
            </div>
            <Pill tone="orange">HR</Pill>
          </div>
          <div className="activity">
            <span className="dot" />
            <div className="activity-main">
              <b>Management &amp; Finance</b>
              <small>Project Milestones, Company Finance &amp; View Log</small>
            </div>
            <Pill tone="green">Admin</Pill>
          </div>
        </div>
      </section>

      <section id="portals" className="landing-container" style={{ paddingTop: 12 }}>
        <div className="welcome">
          <div>
            <h2 style={{ margin: '0 0 6px', fontSize: 24 }}>Built for every team role</h2>
            <div className="muted">Three dedicated portals unified in one organization platform.</div>
          </div>
        </div>

        <div className="grid three">
          {LANDING_SEED.portals.map((portal) => (
            <div className="card" key={portal.id}>
              <div className="section-head">
                <h2>{portal.title}</h2>
                <Pill tone="blue">{portal.badge}</Pill>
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

      <section id="highlights" className="landing-container" style={{ paddingTop: 12 }}>
        <div className="grid three">
          {LANDING_SEED.highlights.map((item, idx) => {
            const Icon = idx === 0 ? Smartphone : idx === 1 ? ShieldCheck : Users;
            return (
              <div className="card" key={item.title}>
                <div className="stat-icon" style={{ marginBottom: 12 }}>
                  <Icon size={18} />
                </div>
                <h3 style={{ margin: '0 0 6px', fontSize: 16 }}>{item.title}</h3>
                <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>

        <p className="footer-note" style={{ textAlign: 'center', marginTop: 36 }}>
          {LANDING_SEED.footerNote}
        </p>
      </section>
    </div>
  );
}
