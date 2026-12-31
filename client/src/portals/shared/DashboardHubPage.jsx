import { useSearchParams } from 'react-router-dom';
import { ROLES } from '../../config/roles';
import { useAuth } from '../../context/AuthContext';
import DashboardPage from './DashboardPage';
import ReportsPage from '../hr/pages/ReportsPage';

export default function DashboardHubPage() {
  const { role } = useAuth();
  const [params, setParams] = useSearchParams();
  const canSeeReports = role === ROLES.HR || role === ROLES.ADMIN;
  const activeTab = canSeeReports && params.get('tab') === 'reports' ? 'reports' : 'overview';

  if (!canSeeReports) {
    return <DashboardPage />;
  }

  return (
    <div>
      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => setParams({ tab: 'overview' })}
        >
          Overview
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'reports' ? 'active' : ''}`}
          onClick={() => setParams({ tab: 'reports' })}
        >
          Reports
        </button>
      </div>

      {activeTab === 'reports' ? <ReportsPage /> : <DashboardPage />}
    </div>
  );
}
