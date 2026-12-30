import { useState } from 'react';
import { calculatePayableDays } from '../../../utils/payroll';
import { useWorkspace } from '../../../context/WorkspaceContext';
import DataTable from '../../../components/ui/DataTable';
import AttendanceHistoryModal from '../components/AttendanceHistoryModal';

export default function AttendanceRecordsPage() {
  const { staff, recordAttendanceView } = useWorkspace();
  const [selectedMember, setSelectedMember] = useState(null);

  function handleOpenRecord(member) {
    recordAttendanceView(member);
    setSelectedMember(member);
  }

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>Attendance records</h1>
          <div className="muted">Opening a record is saved in the view log</div>
        </div>
      </div>

      <div className="card">
        <p className="muted" style={{ marginTop: 0 }}>
          Click any row to see that employee&apos;s attendance history.
        </p>
        <DataTable
          headers={[
            'Employee',
            'Present',
            'Paid leave',
            'Holidays',
            'Half days',
            'Payable days',
            'History',
          ]}
        >
          {staff.map((member) => (
            <tr
              key={member.id}
              className="clickable-row"
              onClick={() => handleOpenRecord(member)}
            >
              <td>
                <b>{member.n}</b>
              </td>
              <td>{member.p}</td>
              <td>{member.l}</td>
              <td>{member.h}</td>
              <td>{member.half}</td>
              <td>{calculatePayableDays(member)}</td>
              <td>
                <button
                  type="button"
                  className="btn small soft"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenRecord(member);
                  }}
                >
                  View history
                </button>
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      {selectedMember && (
        <AttendanceHistoryModal
          member={selectedMember}
          onClose={() => setSelectedMember(null)}
        />
      )}
    </div>
  );
}
