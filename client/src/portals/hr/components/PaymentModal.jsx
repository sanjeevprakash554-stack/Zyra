import { useState } from 'react';
import { formatDateIN } from '../../../utils/dateTime';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { useToast } from '../../../context/ToastContext';
import Modal from '../../../components/ui/Modal';

export default function PaymentModal({ onClose }) {
  const { employees, addPayment } = useWorkspace();
  const { showToast } = useToast();

  const payableEmployees = employees.filter((e) => typeof e.id === 'number' || e.status !== 'Invited');
  const [selectedName, setSelectedName] = useState(payableEmployees[0]?.name || '');
  const [type, setType] = useState('Salary');
  const [amount, setAmount] = useState('');
  const [dueValue, setDueValue] = useState('');
  const [status, setStatus] = useState('Pending');

  function handleSubmit(e) {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!selectedName || !Number.isFinite(numericAmount) || numericAmount <= 0 || !dueValue) {
      showToast('Enter an employee, valid amount and due date');
      return;
    }
    const matched = payableEmployees.find((emp) => emp.name === selectedName);
    addPayment({
      userId: matched?.id,
      name: selectedName,
      type,
      amount: numericAmount,
      due: formatDateIN(`${dueValue}T00:00:00`),
      status,
    });
    onClose();
  }

  return (
    <Modal title="Add payment record" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <div className="field">
          <label>Employee *</label>
          <select value={selectedName} onChange={(e) => setSelectedName(e.target.value)}>
            {payableEmployees.map((emp) => (
              <option key={emp.id || emp.name} value={emp.name}>
                {emp.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>Payment type *</label>
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option>Salary</option>
            <option>Reimbursement</option>
            <option>Bonus</option>
            <option>Other</option>
          </select>
        </div>
        <div className="field">
          <label>Amount (₹) *</label>
          <input
            type="number"
            min="1"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Enter amount"
          />
        </div>
        <div className="field">
          <label>Due date *</label>
          <input type="date" value={dueValue} onChange={(e) => setDueValue(e.target.value)} />
        </div>
        <div className="field">
          <label>Status</label>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option>Pending</option>
            <option>Paid</option>
          </select>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn">
            Save payment
          </button>
        </div>
      </form>
    </Modal>
  );
}
