import { ENV } from '../../../config/env';
import { calculateGrossSalary, calculatePayableDays, formatINR } from '../../../utils/payroll';
import { useWorkspace } from '../../../context/WorkspaceContext';
import DataTable from '../../../components/ui/DataTable';

export default function PayrollPage() {
  const { staff } = useWorkspace();

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>Payroll</h1>
          <div className="muted">
            Gross = salary ÷ {ENV.WORKING_DAYS_PER_MONTH} × payable days. Deductions are not
            included yet.
          </div>
        </div>
      </div>

      <div className="card">
        <DataTable
          headers={[
            'Employee',
            'Present',
            'Paid leave',
            'Holidays',
            'Half days',
            'Payable',
            'Salary',
            'Gross',
          ]}
        >
          {staff.map((member) => (
            <tr key={member.id}>
              <td>
                <b>{member.n}</b>
              </td>
              <td>{member.p}</td>
              <td>{member.l}</td>
              <td>{member.h}</td>
              <td>{member.half}</td>
              <td>{calculatePayableDays(member)}</td>
              <td>{formatINR(member.s)}</td>
              <td>
                <b>{formatINR(calculateGrossSalary(member))}</b>
              </td>
            </tr>
          ))}
        </DataTable>
      </div>
    </div>
  );
}
