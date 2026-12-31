import Pill from '../../../components/ui/Pill';

export default function AdminPageHeader({
  title,
  subtitle,
  badge = null,
  badgeTone = 'blue',
  actions = null,
}) {
  return (
    <header className="admin-header">
      <div>
        <div className="admin-header-title-row">
          <h1>{title}</h1>
          {badge && <Pill tone={badgeTone}>{badge}</Pill>}
        </div>
        {subtitle && <p className="admin-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="admin-header-actions">{actions}</div>}
    </header>
  );
}
