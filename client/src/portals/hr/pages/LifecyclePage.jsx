import { useState } from 'react';
import { FileText, Printer } from 'lucide-react';
import { BRAND } from '../../../config/brand';
import { calculateFnfBreakdown, formatINR } from '../../../utils/payroll';
import { getEmploymentStatus, getEmploymentStatusTone } from '../../../utils/lifecycle';
import { useWorkspace } from '../../../context/WorkspaceContext';
import DataTable from '../../../components/ui/DataTable';
import Pill from '../../../components/ui/Pill';
import Modal from '../../../components/ui/Modal';

export default function LifecyclePage() {
  const { staff, updateExitClearance, settleFnf, approveExit } = useWorkspace();

  const [fnfMember, setFnfMember] = useState(null);
  const [fnfAmount, setFnfAmount] = useState('');
  const [markPaid, setMarkPaid] = useState(true);
  const [letterMember, setLetterMember] = useState(null);

  function openFnfModal(member) {
    const breakdown = calculateFnfBreakdown(member);
    setFnfMember({ ...member, breakdown });
    setFnfAmount(String(member.fnfAmount ?? breakdown.netSettlement));
    setMarkPaid(true);
  }

  async function handleSettleFnf(e) {
    e.preventDefault();
    if (!fnfMember) return;
    await settleFnf(fnfMember.id, {
      amount: Number(fnfAmount) || 0,
      markPaid,
    });
    setFnfMember(null);
  }

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>Joining &amp; exit settlement</h1>
          <div className="muted">
            Manage resignations, exit clearance, Full &amp; Final (FnF) settlement, and relieving letters.
          </div>
        </div>
      </div>

      <div className="card">
        <DataTable
          headers={[
            'Employee',
            'Joined',
            'Left / Requested',
            'Status',
            'Clearance & FnF',
            'Action',
          ]}
        >
          {staff.map((member) => {
            const status = getEmploymentStatus(member);
            return (
              <tr key={member.id}>
                <td>
                  <b>{member.n}</b>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {member.employeeCode || '—'} {member.exitReason ? `· ${member.exitReason}` : ''}
                  </div>
                </td>
                <td>{member.j}</td>
                <td>{member.x || (member.req ? `Req: ${member.req}` : '—')}</td>
                <td>
                  <Pill tone={getEmploymentStatusTone(status)}>{status}</Pill>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    <Pill tone={member.exitClearanceDone ? 'green' : 'orange'}>
                      {member.exitClearanceDone ? 'Cleared' : 'Pending'}
                    </Pill>
                    {member.fnfSettled && (
                      <Pill tone="blue">FnF: {formatINR(member.fnfAmount)}</Pill>
                    )}
                  </div>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {(member.req || member.x) && (
                      <>
                        <button
                          type="button"
                          className="btn small secondary"
                          onClick={() =>
                            updateExitClearance(member.id, {
                              exitClearanceDone: !member.exitClearanceDone,
                            })
                          }
                        >
                          {member.exitClearanceDone ? 'Unclear' : 'Clearance'}
                        </button>
                        <button
                          type="button"
                          className="btn small soft"
                          onClick={() => openFnfModal(member)}
                        >
                          {member.fnfSettled ? 'FnF details' : 'Settle FnF'}
                        </button>
                      </>
                    )}
                    {member.req && (
                      <button
                        type="button"
                        className="btn small"
                        onClick={() => approveExit(member.id)}
                      >
                        Approve exit
                      </button>
                    )}
                    {member.x && (
                      <button
                        type="button"
                        className="btn small soft"
                        onClick={() => setLetterMember(member)}
                      >
                        <FileText size={13} /> Relieving letter
                      </button>
                    )}
                    {!member.req && !member.x && '—'}
                  </div>
                </td>
              </tr>
            );
          })}
        </DataTable>
      </div>

      {fnfMember && (
        <Modal title={`Final settlement (FnF) · ${fnfMember.n}`} onClose={() => setFnfMember(null)}>
          <form onSubmit={handleSettleFnf}>
            <div className="letter-meta" style={{ marginTop: 0 }}>
              <div>
                <span className="muted">Earned Gross Salary</span>
                <div>
                  <b>{formatINR(fnfMember.breakdown.grossSalary)}</b>
                </div>
              </div>
              <div>
                <span className="muted">
                  Leave Encashment ({fnfMember.breakdown.unusedLeaves} unused days)
                </span>
                <div>
                  <b>{formatINR(fnfMember.breakdown.leaveEncashment)}</b>
                </div>
              </div>
              <div>
                <span className="muted">Deductions</span>
                <div>
                  <b>−{formatINR(fnfMember.breakdown.deductions)}</b>
                </div>
              </div>
              <div>
                <span className="muted">Suggested Net FnF</span>
                <div>
                  <b>{formatINR(fnfMember.breakdown.netSettlement)}</b>
                </div>
              </div>
            </div>

            <div className="field">
              <label>Final Settlement Amount (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={fnfAmount}
                onChange={(e) => setFnfAmount(e.target.value)}
              />
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <input
                type="checkbox"
                checked={markPaid}
                onChange={(e) => setMarkPaid(e.target.checked)}
              />
              <span>Record payment as Paid immediately</span>
            </label>

            <div className="modal-actions">
              <button
                type="button"
                className="btn secondary"
                onClick={() => setFnfMember(null)}
              >
                Cancel
              </button>
              <button type="submit" className="btn">
                Save FnF settlement
              </button>
            </div>
          </form>
        </Modal>
      )}

      {letterMember && (
        <Modal
          title={`Relieving Letter · ${letterMember.n}`}
          onClose={() => setLetterMember(null)}
          wide
        >
          <div className="letter-box">
            <h3>{BRAND.NAME}</h3>
            <div className="muted" style={{ marginBottom: 16 }}>
              Relieving &amp; Full and Final Settlement Letter
            </div>
            <p>
              To Whom It May Concern,
            </p>
            <p>
              This is to certify that <b>{letterMember.n}</b> (Employee ID:{' '}
              <b>{letterMember.employeeCode || '—'}</b>) served as{' '}
              <b>{letterMember.jobTitle || 'Employee'}</b> in the{' '}
              <b>{letterMember.department || 'General'}</b> department from{' '}
              <b>{letterMember.j}</b> until their last working day on <b>{letterMember.x}</b>.
            </p>
            <p>
              All handover clearances have been verified and their Full &amp; Final settlement of{' '}
              <b>{formatINR(letterMember.fnfAmount ?? calculateFnfBreakdown(letterMember).netSettlement)}</b>{' '}
              has been processed.
            </p>
            <p style={{ marginBottom: 0 }}>
              Signed,
              <br />
              <b>Human Resources · {BRAND.NAME}</b>
            </p>
          </div>
          <div className="modal-actions">
            <button className="btn secondary" onClick={() => setLetterMember(null)}>
              Close
            </button>
            <button className="btn" onClick={() => window.print()}>
              <Printer size={15} /> Print / Save PDF
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
