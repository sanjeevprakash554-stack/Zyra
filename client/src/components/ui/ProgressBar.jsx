export default function ProgressBar({ percent = 0 }) {
  const safe = Math.max(0, Math.min(100, percent));
  return (
    <div className="progress">
      <span style={{ width: `${safe}%` }} />
    </div>
  );
}
