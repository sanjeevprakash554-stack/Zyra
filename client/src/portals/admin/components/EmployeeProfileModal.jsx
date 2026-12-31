import { ROLE_SHORT_LABELS } from '../../../config/roles';
import { formatDateIN } from '../../../utils/dateTime';
import { formatINR } from '../../../utils/payroll';
import Modal from '../../../components/ui/Modal';
import Pill from '../../../components/ui/Pill';
import EmployeeAvatar from './EmployeeAvatar';

function getStatusTone(status) {
  if (status === 'Active') return 'green';
  if (status === 'On Leave') return 'orange';
  return 'red';
}

export default function EmployeeProfileModal({
  employee,
  onEdit,
  onChangeStatus,
  onClose,
}) {
  if (!employee) return null;

  return (
    <Modal title="Employee profile" wide onClose={onClose}>
      <div className="admin-profile-hero">
        <EmployeeAvatar name={employee.fullName} src={employee.avatarUrl} size="lg" />
        <div className="admin-profile-hero-main">
          <h3>{employee.fullName}</h3>
          <p>
            {employee.designation} · {employee.department}
          </p>
          <div className="admin-badge-row">
            <Pill tone="blue">{employee.employeeCode}</Pill>
            <Pill tone={getStatusTone(employee.status)}>{employee.status}</Pill>
            <Pill>{ROLE_SHORT_LABELS[employee.role] || employee.role}</Pill>
          </div>
        </div>
      </div>

      <div className="admin-detail-grid">
        <div className="admin-detail-card">
          <h4>Personal information</h4>
          <div className="admin-detail-row">
            <span>Full name</span>
            <b>{employee.fullName}</b>
          </div>
          <div className="admin-detail-row">
            <span>Employee ID</span>
            <b>{employee.employeeCode}</b>
          </div>
          <div className="admin-detail-row">
            <span>Gender</span>
            <b>{employee.gender || '—'}</b>
          </div>
          <div className="admin-detail-row">
            <span>Date of birth</span>
            <b>{employee.dateOfBirth ? formatDateIN(employee.dateOfBirth) : '—'}</b>
          </div>
        </div>

        <div className="admin-detail-card">
          <h4>Contact information</h4>
          <div className="admin-detail-row">
            <span>Work email</span>
            <b>{employee.email}</b>
          </div>
          <div className="admin-detail-row">
            <span>Phone</span>
            <b>{employee.phone || '—'}</b>
          </div>
          <div className="admin-detail-row">
            <span>Address</span>
            <b>{employee.address || '—'}</b>
          </div>
          <div className="admin-detail-row">
            <span>Emergency contact</span>
            <b>{employee.emergencyContact || '—'}</b>
          </div>
        </div>

        <div className="admin-detail-card">
          <h4>Professional information</h4>
          <div className="admin-detail-row">
            <span>Department</span>
            <b>{employee.department}</b>
          </div>
          <div className="admin-detail-row">
            <span>Designation</span>
            <b>{employee.designation}</b>
          </div>
          <div className="admin-detail-row">
            <span>Portal role</span>
            <b>{ROLE_SHORT_LABELS[employee.role] || employee.role}</b>
          </div>
          <div className="admin-detail-row">
            <span>Reporting manager</span>
            <b>{employee.managerName || '—'}</b>
          </div>
        </div>

        <div className="admin-detail-card">
          <h4>Employment information</h4>
          <div className="admin-detail-row">
            <span>Joining date</span>
            <b>{employee.joiningDate ? formatDateIN(employee.joiningDate) : '—'}</b>
          </div>
          <div className="admin-detail-row">
            <span>Employment type</span>
            <b>{employee.employmentType || 'Full-time'}</b>
          </div>
          <div className="admin-detail-row">
            <span>Work location</span>
            <b>{employee.workLocation || 'Office'}</b>
          </div>
          <div className="admin-detail-row">
            <span>Monthly salary</span>
            <b>{formatINR(employee.monthlySalary)}</b>
          </div>
          {employee.leavingDate && (
            <div className="admin-detail-row">
              <span>Leaving date</span>
              <b>{formatDateIN(employee.leavingDate)}</b>
            </div>
          )}
        </div>
      </div>

      <div className="modal-actions" style={{ flexWrap: 'wrap' }}>
        <button type="button" className="btn secondary" onClick={onClose}>
          Close
        </button>
        <button type="button" className="btn soft" onClick={() => onChangeStatus(employee)}>
          Change status
        </button>
        <button type="button" className="btn" onClick={() => onEdit(employee)}>
          Edit details
        </button>
      </div>
    </Modal>
  );
}
