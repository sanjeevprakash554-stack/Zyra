/*
 * Lightweight token-styled Bar Chart component (no external charting library required).
 * Supports single-series and dual-series bars with accessible labels and tooltips.
 */
export default function SimpleBarChart({
  data = [],
  series = [],
  maxValue = null,
  formatValue = (v) => String(v),
  showValues = false,
  ariaLabel = 'Bar chart',
}) {
  if (!data.length || !series.length) return null;

  const computedMax =
    maxValue ||
    Math.max(
      1,
      ...data.flatMap((item) => series.map((s) => Number(item[s.key]) || 0))
    );

  return (
    <div className="admin-chart-wrap">
      {series.length > 1 && (
        <div className="admin-chart-legend">
          {series.map((s) => (
            <span className="admin-legend-item" key={s.key}>
              <span className={`admin-legend-swatch ${s.color || 'brand'}`} />
              {s.label}
            </span>
          ))}
        </div>
      )}

      <div className="admin-bar-chart" role="img" aria-label={ariaLabel}>
        {data.map((item) => (
          <div className="admin-bar-group" key={item.label}>
            <div className="admin-bar-pair">
              {series.map((s) => {
                const rawVal = Number(item[s.key]) || 0;
                const heightPct = Math.max(3, Math.min(100, Math.round((rawVal / computedMax) * 100)));
                const barClass =
                  s.color === 'green'
                    ? 'admin-bar green'
                    : s.color === 'orange'
                      ? 'admin-bar orange'
                      : s.color === 'muted'
                        ? 'admin-bar muted'
                        : 'admin-bar';
                return (
                  <div
                    key={s.key}
                    className={barClass}
                    style={{ height: `${heightPct}%` }}
                    title={`${item.label} · ${s.label}: ${formatValue(rawVal)}`}
                  >
                    {showValues && <span className="admin-bar-value">{formatValue(rawVal)}</span>}
                  </div>
                );
              })}
            </div>
            <span className="admin-bar-label">{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
