import { useSearchParams } from 'react-router-dom';
import { ROLES } from '../../config/roles';
import { useAuth } from '../../context/AuthContext';
import AttendancePage from './AttendancePage';
import AttendanceRecordsPage from '../hr/pages/AttendanceRecordsPage';
import LeaveRequestsPage from './LeaveRequestsPage';
import CalendarPage from './CalendarPage';

export default function TimeLeaveHubPage() {
  const { role } = useAuth();
  const [params, setParams] = useSearchParams();
  const isManager = role === ROLES.HR || role === ROLES.ADMIN;

  const tabs = [
    { key: 'checkin', label: 'My Check-in' },
    ...(isManager ? [{ key: 'records', label: 'Team Attendance' }] : []),
    { key: 'leave', label: 'Leave & Balances' },
    { key: 'calendar', label: 'Holidays & Calendar' },
  ];

  const requested = params.get('tab') || 'checkin';
  const activeTab = tabs.some((t) => t.key === requested) ? requested : 'checkin';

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

      {activeTab === 'checkin' && <AttendancePage />}
      {activeTab === 'records' && <AttendanceRecordsPage />}
      {activeTab === 'leave' && <LeaveRequestsPage />}
      {activeTab === 'calendar' && <CalendarPage />}
    </div>
  );
}
