import { useWorkspace } from '../../../context/WorkspaceContext';
import DataTable from '../../../components/ui/DataTable';

export default function ViewLogPage() {
  const { viewLogs } = useWorkspace();

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>View log</h1>
          <div className="muted">Who opened whose attendance history</div>
        </div>
      </div>

      <div className="card">
        <DataTable headers={['Viewed by', 'Whose record', 'Date and time']}>
          {viewLogs.length ? (
            viewLogs.map((log) => (
              <tr key={log.id}>
                <td>{log.viewer}</td>
                <td>{log.target}</td>
                <td>{log.timestamp}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td>No views yet</td>
              <td>—</td>
              <td>—</td>
            </tr>
          )}
        </DataTable>
      </div>
    </div>
  );
}
