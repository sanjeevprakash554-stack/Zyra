export default function StatCard({ label, value, note, icon, onClick, active = false }) {
  if (onClick) {
    return (
      <button
        type="button"
        className="card card-button"
        onClick={onClick}
        style={
          active
            ? {
                borderColor: 'var(--brand)',
                background: 'var(--brand-soft)',
              }
            : undefined
        }
      >
        <div className="stat-top">
          <span>{label}</span>
          {icon && <span className="stat-icon">{icon}</span>}
        </div>
        <div className="stat-value">{value}</div>
        {note && <div className="stat-note">{note}</div>}
      </button>
    );
  }

  return (
    <div className="card">
      <div className="stat-top">
        <span>{label}</span>
        {icon && <span className="stat-icon">{icon}</span>}
      </div>
      <div className="stat-value">{value}</div>
      {note && <div className="stat-note">{note}</div>}
    </div>
  );
}
