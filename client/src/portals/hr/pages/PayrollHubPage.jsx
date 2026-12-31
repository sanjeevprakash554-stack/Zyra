import { useSearchParams } from 'react-router-dom';
import PayrollPage from './PayrollPage';
import PaymentsPage from './PaymentsPage';

export default function PayrollHubPage() {
  const [params, setParams] = useSearchParams();
  const activeTab = params.get('tab') === 'payments' ? 'payments' : 'salary';

  return (
    <div>
      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'salary' ? 'active' : ''}`}
          onClick={() => setParams({ tab: 'salary' })}
        >
          Salary &amp; Payslips
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'payments' ? 'active' : ''}`}
          onClick={() => setParams({ tab: 'payments' })}
        >
          Payments &amp; Reimbursements
        </button>
      </div>

      {activeTab === 'payments' ? <PaymentsPage /> : <PayrollPage />}
    </div>
  );
}
