import { useEffect, useState } from 'react';
import { formatMinutesToHours } from '../../../utils/dateTime';
import { useWorkspace } from '../../../context/WorkspaceContext';
import DataTable from '../../../components/ui/DataTable';
import Pill from '../../../components/ui/Pill';
import AttendanceHistoryModal from '../components/AttendanceHistoryModal';

function formatOther(member) {
  const parts = [];
  if (member.h) parts.push(`${member.h} holiday${member.h > 1 ? 's' : ''}`);
  if (member.half) parts.push(`${member.half} half day${member.half > 1 ? 's' : ''}`);
  return parts.length ? parts.join(' · ') : '—';
}

export default function AttendanceRecordsPage() {
  const { staff, attendanceRecords, recordAttendanceView, refreshWorkspace } = useWorkspace();
  const [selectedMember, setSelectedMember] = useState(null);

  useEffect(() => {
    refreshWorkspace();
  }, [refreshWorkspace]);

  const records = attendanceRecords.length
    ? attendanceRecords
    : staff.map((member) => ({
        ...member,
        todayMinutes: 0,
        totalMinutes: 0,
        avgDailyMinutes: 0,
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
            Daily worked hours, monthly days worked, leaves, and holidays.
          </div>
        </div>
      </div>

      <div className="card">
        <p className="muted" style={{ marginTop: 0 }}>
          Click any employee to view their check-in and check-out times.
        </p>
        <DataTable
          headers={[
            'Employee',
            'Hours today',
            'Days worked (Month)',
            'Leaves',
            'Other',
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
              <td>
                <b>{member.todayMinutes ? formatMinutesToHours(member.todayMinutes) : '—'}</b>
              </td>
              <td>{member.p} days</td>
              <td>{member.l}</td>
              <td>{formatOther(member)}</td>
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
