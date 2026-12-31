import { useSearchParams } from 'react-router-dom';
import { ROLES } from '../../../config/roles';
import { useAuth } from '../../../context/AuthContext';
import EmployeesPage from './EmployeesPage';
import RecruitmentPage from './RecruitmentPage';
import LifecyclePage from './LifecyclePage';
import ModulesDocsPage from '../../shared/ModulesDocsPage';

export default function PeopleHubPage() {
  const { role } = useAuth();
  const [params, setParams] = useSearchParams();

  const tabs = [
    { key: 'directory', label: 'Directory & Docs' },
    { key: 'recruitment', label: 'Recruitment' },
    { key: 'onboarding', label: 'Onboarding & Rules' },
    ...(role === ROLES.HR ? [{ key: 'exit', label: 'Exit & FnF' }] : []),
  ];

  const requested = params.get('tab') || 'directory';
  const activeTab = tabs.some((t) => t.key === requested) ? requested : 'directory';

  return (
    <div>
      <div className="tabs">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            className={`tab-btn ${activeTab === t.key ? 'active' : ''}`}
            onClick={() => setParams({ tab: t.key })}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'directory' && <EmployeesPage />}
      {activeTab === 'recruitment' && <RecruitmentPage />}
      {activeTab === 'onboarding' && <ModulesDocsPage />}
      {activeTab === 'exit' && <LifecyclePage />}
    </div>
  );
}
