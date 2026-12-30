import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { ROLE_AVATARS, ROLE_SHORT_LABELS } from '../config/roles';
import { formatTodayLabel } from '../utils/dateTime';
import { useAuth } from '../context/AuthContext';

export default function AppLayout({ navItems }) {
  const { role, organizationName, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const allowedNav = navItems.filter((item) => item.roles.includes(role));
  const activeItem = allowedNav.find((item) => location.pathname === item.path);
  const mobileQuickNav = allowedNav.slice(0, 4);

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="app">
      <div
        className={`drawer-backdrop ${drawerOpen ? 'open' : ''}`}
        onClick={() => setDrawerOpen(false)}
      />

      <aside className={`sidebar ${drawerOpen ? 'open' : ''}`}>
        <div
          className="brand"
          style={{ justifyContent: 'space-between', alignItems: 'center' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="logo">W</div>
            <span>{organizationName || 'WorkTrack'}</span>
          </div>
          <button
            className="mobile-menu-btn"
            style={{ background: 'transparent', border: 0, color: 'var(--white)' }}
            onClick={() => setDrawerOpen(false)}
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        <div className="nav-label">Workspace</div>
        <nav className="nav">
          {allowedNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setDrawerOpen(false)}
                className={({ isActive }) => `nav-btn ${isActive ? 'active' : ''}`}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="side-bottom">
          {organizationName || 'WorkTrack'}
          <br />
          Organization &amp; HR Portal
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu-btn"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={18} />
            </button>
            <div className="crumb">
              Workspace / <strong>{activeItem?.label || 'Dashboard'}</strong>
            </div>
          </div>

          <div className="topright">
            <span className="muted hide-mobile">{formatTodayLabel()}</span>
            <span className="muted">{ROLE_SHORT_LABELS[role]}</span>
            <div className="avatar" title={ROLE_SHORT_LABELS[role]}>
              {ROLE_AVATARS[role]}
            </div>
            <button className="btn secondary small" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </header>

        <div className="content">
          <Outlet />
        </div>
      </main>

      <nav className="mobile-bottom-nav" aria-label="Quick navigation">
        {mobileQuickNav.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          return (
            <button
              key={item.path}
              className={`mobile-bottom-btn ${isActive ? 'active' : ''}`}
              onClick={() => navigate(item.path)}
            >
              <Icon size={18} />
              <span>{item.shortLabel || item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
