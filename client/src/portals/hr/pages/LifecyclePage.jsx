import { getEmploymentStatus, getEmploymentStatusTone } from '../../../utils/lifecycle';
import { useWorkspace } from '../../../context/WorkspaceContext';
import DataTable from '../../../components/ui/DataTable';
import Pill from '../../../components/ui/Pill';

export default function LifecyclePage() {
  const { staff, approveExit } = useWorkspace();

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>Joining &amp; exit</h1>
          <div className="muted">
            Joining date comes from onboarding, leaving date from an approved resignation
          </div>
        </div>
      </div>

      <div className="card">
        <DataTable headers={['Employee', 'Joined', 'Left', 'Status', 'Action']}>
          {staff.map((member) => {
            const status = getEmploymentStatus(member);
            return (
              <tr key={member.id}>
                <td>
                  <b>{member.n}</b>
                </td>
                <td>{member.j}</td>
                <td>{member.x || '—'}</td>
                <td>
                  <Pill tone={getEmploymentStatusTone(status)}>{status}</Pill>
                </td>
                <td>
                  {member.req ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span>Resignation: {member.req}</span>
                      <button className="btn small soft" onClick={() => approveExit(member.id)}>
                        Approve
                      </button>
                    </div>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            );
          })}
        </DataTable>
      </div>
    </div>
  );
}
