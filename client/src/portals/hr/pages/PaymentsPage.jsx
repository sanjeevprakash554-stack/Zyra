import { useState } from 'react';
import { Check, Clock, IndianRupee, TrendingUp } from 'lucide-react';
import { formatINR } from '../../../utils/payroll';
import { useWorkspace } from '../../../context/WorkspaceContext';
import StatCard from '../../../components/ui/StatCard';
import DataTable from '../../../components/ui/DataTable';
import Pill from '../../../components/ui/Pill';
import PaymentModal from '../components/PaymentModal';

export default function PaymentsPage() {
  const { payments, markPaymentPaid } = useWorkspace();
  const [modalOpen, setModalOpen] = useState(false);

  const paid = payments.filter((p) => p.status === 'Paid').reduce((a, p) => a + p.amount, 0);
  const pending = payments.filter((p) => p.status === 'Pending').reduce((a, p) => a + p.amount, 0);
  const reimbursements = payments
    .filter((p) => p.type === 'Reimbursement')
    .reduce((a, p) => a + p.amount, 0);

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>Payments</h1>
          <div className="muted">
            Track salary and reimbursements. This is not a banking or payment gateway.
          </div>
        </div>
        <button className="btn" onClick={() => setModalOpen(true)}>
          ＋ Add payment
        </button>
      </div>

      <div className="grid stats">
        <StatCard
          label="Total payroll"
          value={formatINR(paid + pending)}
          note="Total in listed records"
          icon={<IndianRupee size={17} />}
        />
        <StatCard
          label="Paid"
          value={formatINR(paid)}
          note="Sample payment records"
          icon={<Check size={17} />}
        />
        <StatCard
          label="Pending"
          value={formatINR(pending)}
          note="Awaiting processing"
          icon={<Clock size={17} />}
        />
        <StatCard
          label="Reimbursements"
          value={formatINR(reimbursements)}
          note="Listed reimbursements"
          icon={<TrendingUp size={17} />}
        />
      </div>

      <div className="card">
        <div className="section-head">
          <h2>Payment records</h2>
          <Pill tone="orange">December 2026</Pill>
        </div>

        <DataTable headers={['Employee', 'Type', 'Amount', 'Due date', 'Status', 'Action']}>
          {payments.map((p) => (
            <tr key={p.id}>
              <td>
                <b>{p.name}</b>
              </td>
              <td>{p.type}</td>
              <td>{formatINR(p.amount)}</td>
              <td>{p.due}</td>
              <td>
                <Pill tone={p.status === 'Paid' ? 'green' : 'orange'}>{p.status}</Pill>
              </td>
              <td>
                {p.status === 'Pending' ? (
                  <button className="btn small soft" onClick={() => markPaymentPaid(p.id)}>
                    Mark paid
                  </button>
                ) : (
                  '—'
                )}
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      {modalOpen && <PaymentModal onClose={() => setModalOpen(false)} />}
    </div>
  );
}
