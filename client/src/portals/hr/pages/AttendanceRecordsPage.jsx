import { useState } from 'react';
import { calculatePayableDays } from '../../../utils/payroll';
import { formatMinutesToHours } from '../../../utils/dateTime';
import { useWorkspace } from '../../../context/WorkspaceContext';
import DataTable from '../../../components/ui/DataTable';
import Pill from '../../../components/ui/Pill';
import AttendanceHistoryModal from '../components/AttendanceHistoryModal';

export default function AttendanceRecordsPage() {
  const { staff, attendanceRecords, recordAttendanceView } = useWorkspace();
  const [selectedMember, setSelectedMember] = useState(null);

  const records = attendanceRecords.length
    ? attendanceRecords
    : staff.map((member) => ({
        ...member,
        todayMinutes: 0,
        totalMinutes: (member.p || 0) * 480 + (member.half || 0) * 240,
        avgDailyMinutes: member.p ? 480 : 0,
        isWorkingNow: false,
        logs: [],
      }));

  function handleOpenRecord(member) {
    recordAttendanceView(member);
    setSelectedMember(member);
  }

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>Attendance records</h1>
          <div className="muted">
            Days and actual worked hours calculated from employee check-ins. Opening a record is
            saved in the view log.
          </div>
        </div>
      </div>

      <div className="card">
        <p className="muted" style={{ marginTop: 0 }}>
          Click any row to see that employee&apos;s check-in sessions and hours breakdown.
        </p>
        <DataTable
          headers={[
            'Employee',
            'Present',
            'Paid leave',
            'Holidays',
            'Half days',
            'Payable days',
            'Today hours',
            'Total hours',
            'History',
          ]}
        >
          {records.map((member) => (
            <tr
              key={member.id}
              className="clickable-row"
              onClick={() => handleOpenRecord(member)}
            >
              <td>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <b>{member.n}</b>
                  {member.isWorkingNow && <Pill tone="green">Working</Pill>}
                </div>
              </td>
              <td>{member.p}</td>
              <td>{member.l}</td>
              <td>{member.h}</td>
              <td>{member.half}</td>
              <td>{calculatePayableDays(member)}</td>
              <td>{member.todayMinutes ? formatMinutesToHours(member.todayMinutes) : '—'}</td>
              <td>
                <b>{member.totalMinutes ? formatMinutesToHours(member.totalMinutes) : '—'}</b>
              </td>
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
