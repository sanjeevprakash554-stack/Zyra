import { Inbox } from 'lucide-react';

export default function EmptyState({
  icon = null,
  title = 'No records found',
  description = 'Try adjusting your filters or adding a new entry.',
  action = null,
}) {
  return (
    <div className="admin-empty">
      <div className="admin-empty-icon">{icon || <Inbox size={20} />}</div>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action && <div style={{ marginTop: 6 }}>{action}</div>}
    </div>
  );
}
