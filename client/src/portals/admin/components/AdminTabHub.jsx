import { useSearchParams } from 'react-router-dom';

/**
 * Reusable HR-style tabbed hub container for grouping related Admin modules
 * into horizontal sub-tabs without altering any underlying page functionality.
 */
export default function AdminTabHub({ tabs, defaultTab }) {
  const [params, setParams] = useSearchParams();
  const fallback = defaultTab || tabs[0]?.key;
  const requested = params.get('tab') || fallback;
  const activeTab = tabs.find((t) => t.key === requested) || tabs[0];

  if (!activeTab) return null;

  return (
    <div>
      <div className="admin-hub-bar" role="tablist" aria-label="Section modules">
        {tabs.map((tab) => {
          const isActive = activeTab.key === tab.key;
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`admin-hub-tab ${isActive ? 'active' : ''}`}
              onClick={() => setParams({ tab: tab.key })}
            >
              {Icon && <Icon size={15} />}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab.render()}
    </div>
  );
}
