import { useState } from 'react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { useToast } from '../../../context/ToastContext';
import DataTable from '../../../components/ui/DataTable';
import Pill from '../../../components/ui/Pill';
import InviteMemberModal from '../components/InviteMemberModal';
import BulkInviteModal from '../components/BulkInviteModal';
import EmployeeDetailModal from '../components/EmployeeDetailModal';

export default function EmployeesPage() {
  const { employees, invitations, documents, completeDemoOnboarding } = useWorkspace();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState(null);

  const filtered = employees.filter((e) =>
    `${e.employeeCode || ''} ${e.name} ${e.email || ''} ${e.phone || ''} ${e.department} ${e.jobTitle} ${e.status}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );
  const pendingInvites = invitations.filter((i) => i.status === 'Pending').length;

  function copyLink(link) {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(link)
        .then(() => showToast('Invitation link copied'))
        .catch(() => window.prompt('Copy invitation link:', link));
    } else {
      window.prompt('Copy invitation link:', link);
    }
  }

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>Employee records &amp; onboarding</h1>
          <div className="muted">
            Manage Employee IDs, contacts, documents, company rules acceptance, and invitations.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn secondary" onClick={() => setBulkOpen(true)}>
            ＋ Bulk invite
          </button>
          <button className="btn" onClick={() => setInviteOpen(true)}>
            ＋ Invite HR / Member
          </button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="section-head">
          <h2>Team directory</h2>
          <Pill tone="blue">{employees.length} members</Pill>
        </div>

        <div className="toolbar">
          <input
            placeholder="Search by ID, name, phone, department…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <DataTable
          headers={[
            'ID',
            'Employee',
            'Contact',
            'Department',
            'Joined',
            'Docs',
            'Status',
            'Action',
          ]}
        >
          {filtered.map((emp) => {
            const initials = emp.name
              .split(' ')
              .map((part) => part[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();
            const tone =
              emp.status === 'Present' || emp.status === 'Active'
                ? 'green'
                : emp.status === 'Invited'
                  ? 'blue'
                  : 'orange';
            const docCount = documents.filter(
              (d) => d.userId === emp.id || d.employeeName === emp.name
            ).length;
            const isInvited = emp.status === 'Invited';

            return (
              <tr
                key={emp.id || emp.name}
                className={!isInvited ? 'clickable-row' : undefined}
                onClick={() => !isInvited && setSelectedEmployee(emp)}
              >
                <td>
                  <b>{emp.employeeCode || '—'}</b>
                </td>
                <td>
                  <div className="person">
                    <div className="mini-avatar">{initials}</div>
                    <div>
                      <b>{emp.name}</b>
                      <div className="muted" style={{ fontSize: 12 }}>
                        {emp.jobTitle}
                      </div>
                    </div>
                  </div>
                </td>
                <td>
                  <div>{emp.phone || '—'}</div>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {emp.email || ''}
                  </div>
                </td>
                <td>{emp.department}</td>
                <td>{emp.joiningDate || '—'}</td>
                <td>{isInvited ? '—' : `${docCount} file${docCount === 1 ? '' : 's'}`}</td>
                <td>
                  <Pill tone={tone}>{emp.status}</Pill>
                </td>
                <td>
                  {!isInvited ? (
                    <button
                      type="button"
                      className="btn small soft"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedEmployee(emp);
                      }}
                    >
                      Records
                    </button>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            );
          })}
        </DataTable>
      </div>

      <div className="card">
        <div className="section-head">
          <h2>Pending invitations</h2>
          <Pill tone="orange">{pendingInvites} pending</Pill>
        </div>
        <p className="muted" style={{ marginTop: 0 }}>
          Completing onboarding automatically creates the Employee ID and onboarding checklist.
        </p>

        <DataTable
          headers={['Email', 'Workspace access', 'Job title', 'Invite status', 'Invite link']}
        >
          {invitations.length ? (
            invitations.map((inv) => (
              <tr key={inv.id}>
                <td>
                  <b>{inv.email}</b>
                </td>
                <td>{inv.access}</td>
                <td>{inv.jobTitle || '—'}</td>
                <td>
                  <Pill tone={inv.status === 'Completed' ? 'green' : 'orange'}>
                    {inv.status}
                  </Pill>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      className="btn small secondary"
                      onClick={() => copyLink(inv.link)}
                    >
                      Copy link
                    </button>
                    {inv.status === 'Pending' && (
                      <button
                        className="btn small soft"
                        onClick={() => completeDemoOnboarding(inv.id)}
                      >
                        Complete onboarding
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={5} className="muted">
                No invitations yet.
              </td>
            </tr>
          )}
        </DataTable>
      </div>

      {inviteOpen && <InviteMemberModal onClose={() => setInviteOpen(false)} />}
      {bulkOpen && <BulkInviteModal onClose={() => setBulkOpen(false)} />}
      {selectedEmployee && (
        <EmployeeDetailModal
          employee={selectedEmployee}
          onClose={() => setSelectedEmployee(null)}
        />
      )}
    </div>
  );
}
