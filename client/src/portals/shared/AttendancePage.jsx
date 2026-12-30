import DataTable from '../../components/ui/DataTable';
import Pill from '../../components/ui/Pill';
import { timeNow } from '../../utils/dateTime';
import { useWorkspace } from '../../context/WorkspaceContext';

export default function AttendancePage() {
  const { checkedIn, checkinTime, toggleAttendance, attendanceHistory } = useWorkspace();

  const statusText = checkedIn
    ? `Checked in at ${timeNow(checkinTime)}`
    : 'Not checked in yet';

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>Attendance</h1>
          <div className="muted">Record your working day and review attendance history.</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="section-head">
          <h2>Today&apos;s attendance</h2>
          <Pill tone={checkedIn ? 'green' : 'blue'}>
            {checkedIn ? 'Working' : 'Not checked in'}
          </Pill>
        </div>

        <div className="attendance-box">
          <div>
            <div className="clock">
              {timeNow()}
              <small>Current local time</small>
            </div>
          </div>
          <button className="btn" onClick={toggleAttendance}>
            {checkedIn ? 'Check out' : 'Check in'}
          </button>
        </div>

        <p className="muted" style={{ marginBottom: 0 }}>
          {statusText}
        </p>
      </div>

      <div className="card">
        <div className="section-head">
          <h2>Attendance history</h2>
          <span className="muted">Sample records</span>
        </div>
        <DataTable headers={['Date', 'Check in', 'Check out', 'Hours', 'Status']}>
          {attendanceHistory.map((row) => (
            <tr key={row.date}>
              <td>{row.date}</td>
              <td>{row.checkIn}</td>
              <td>{row.checkOut}</td>
              <td>{row.hours}</td>
              <td>
                <Pill tone={row.status === 'Present' ? 'green' : 'orange'}>{row.status}</Pill>
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <p className="footer-note">
        Prototype note: in Demo mode attendance times live in browser state; switch to PostgreSQL API mode for server timestamps.
      </p>
    </div>
  );
}
