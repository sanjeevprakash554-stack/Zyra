import DataTable from '../../components/ui/DataTable';
import { MODULES_DOCS_SEED } from '../../seed/shared.seed';
import { useAuth } from '../../context/AuthContext';

export default function ModulesDocsPage() {
  const { role } = useAuth();
  const rows = MODULES_DOCS_SEED[role] || [];

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>Modules &amp; documents</h1>
          <div className="muted">What each module in your portal works from</div>
        </div>
      </div>

      <div className="card">
        <DataTable headers={['Module', 'Documents', 'What it takes from them']}>
          {rows.map(([mod, docs, detail]) => (
            <tr key={mod}>
              <td>
                <b>{mod}</b>
              </td>
              <td>{docs}</td>
              <td>{detail}</td>
            </tr>
          ))}
        </DataTable>
      </div>
    </div>
  );
}
