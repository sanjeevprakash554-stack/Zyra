export default function FilterBar({
  searchValue = '',
  onSearchChange,
  searchPlaceholder = 'Search…',
  filters = [],
  onReset,
  actions = null,
}) {
  const hasActiveFilter =
    Boolean(searchValue?.trim()) || filters.some((f) => f.value && f.value !== 'all');

  return (
    <div className="admin-filter-bar">
      <div className="admin-filter-controls">
        {onSearchChange && (
          <input
            type="search"
            aria-label={searchPlaceholder}
            placeholder={searchPlaceholder}
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        )}
        {filters.map((filter) => (
          <select
            key={filter.key}
            aria-label={filter.label}
            value={filter.value}
            onChange={(e) => filter.onChange(e.target.value)}
          >
            {filter.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ))}
        {onReset && hasActiveFilter && (
          <button type="button" className="btn secondary small" onClick={onReset}>
            Reset filters
          </button>
        )}
      </div>
      {actions && <div className="admin-header-actions">{actions}</div>}
    </div>
  );
}
