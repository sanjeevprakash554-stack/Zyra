import { useState } from 'react';
import { Briefcase, Calendar, FileCheck2, Printer, Send, UserPlus } from 'lucide-react';
import { BRAND } from '../../../config/brand';
import { DEPARTMENTS } from '../../../seed/user.seed';
import { formatINR } from '../../../utils/payroll';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { useToast } from '../../../context/ToastContext';
import DataTable from '../../../components/ui/DataTable';
import Pill from '../../../components/ui/Pill';
import Modal from '../../../components/ui/Modal';
import StatCard from '../../../components/ui/StatCard';

const STAGES = ['Applied', 'Screening', 'Interview', 'Offered', 'Hired', 'Rejected'];

export default function RecruitmentPage() {
  const {
    recruitment,
    createOpening,
    updateOpeningStatus,
    addCandidate,
    updateCandidateStage,
    scheduleInterview,
    updateInterview,
    createOfferLetter,
    createInvitationRecord,
  } = useWorkspace();
  const { showToast } = useToast();

  const [tab, setTab] = useState('openings');
  const [openingModal, setOpeningModal] = useState(false);
  const [candModal, setCandModal] = useState(false);
  const [intModal, setIntModal] = useState(false);
  const [offerModal, setOfferModal] = useState(false);
  const [previewOffer, setPreviewOffer] = useState(null);

  const [opTitle, setOpTitle] = useState('');
  const [opDept, setOpDept] = useState('Engineering');
  const [opLoc, setOpLoc] = useState('Hybrid');
  const [opCount, setOpCount] = useState('1');
  const [opSalary, setOpSalary] = useState('');

  const [candOpeningId, setCandOpeningId] = useState(String(recruitment.openings[0]?.id || '1'));
  const [candName, setCandName] = useState('');
  const [candEmail, setCandEmail] = useState('');
  const [candPhone, setCandPhone] = useState('');
  const [candNotes, setCandNotes] = useState('');

  const [intCandId, setIntCandId] = useState(String(recruitment.candidates[0]?.id || '1'));
  const [intRound, setIntRound] = useState('Technical Round');
  const [intTime, setIntTime] = useState('2027-01-06T11:00');
  const [intInterviewer, setIntInterviewer] = useState('HR / Tech Lead');

  const [offCandId, setOffCandId] = useState(String(recruitment.candidates[0]?.id || '1'));
  const [offTitle, setOffTitle] = useState('');
  const [offDept, setOffDept] = useState('Engineering');
  const [offSalary, setOffSalary] = useState('45000');
  const [offJoin, setOffJoin] = useState('2027-01-20');

  async function handleCreateOpening(e) {
    e.preventDefault();
    if (!opTitle.trim()) return showToast('Enter job title');
    await createOpening({
      title: opTitle.trim(),
      department: opDept,
      location: opLoc,
      openings: Number(opCount) || 1,
      salaryBand: opSalary,
    });
    setOpTitle('');
    setOpSalary('');
    setOpeningModal(false);
  }

  async function handleAddCandidate(e) {
    e.preventDefault();
    if (!candName.trim() || !candEmail.trim()) return showToast('Enter name and email');
    await addCandidate({
      openingId: Number(candOpeningId),
      fullName: candName.trim(),
      email: candEmail.trim(),
      phone: candPhone.trim(),
      notes: candNotes.trim(),
    });
    setCandName('');
    setCandEmail('');
    setCandPhone('');
    setCandNotes('');
    setCandModal(false);
  }

  async function handleScheduleInterview(e) {
    e.preventDefault();
    if (!intCandId || !intTime) return showToast('Select candidate and schedule time');
    await scheduleInterview({
      candidateId: Number(intCandId),
      round: intRound,
      scheduledAt: intTime,
      interviewer: intInterviewer,
    });
    setIntModal(false);
  }

  async function handleIssueOffer(e) {
    e.preventDefault();
    if (!offCandId || !offTitle.trim() || !offJoin) return showToast('Complete offer fields');
    await createOfferLetter({
      candidateId: Number(offCandId),
      jobTitle: offTitle.trim(),
      department: offDept,
      monthlySalary: Number(offSalary) || 0,
      joiningDate: offJoin,
    });
    setOffTitle('');
    setOfferModal(false);
  }

  async function handleConvertOfferToInvite(offer) {
    if (!offer.candidateEmail) {
      showToast('Candidate email missing');
      return;
    }
    await createInvitationRecord(offer.candidateEmail, 'employee', offer.monthlySalary, {
      jobTitle: offer.jobTitle,
      department: offer.department,
    });
    showToast(`Onboarding invite created for ${offer.candidateEmail}`);
  }

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>Recruitment</h1>
          <div className="muted">
            Manage job openings, candidates, interview schedules, and offer letters.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn secondary" onClick={() => setOpeningModal(true)}>
            ＋ Job opening
          </button>
          <button className="btn secondary" onClick={() => setCandModal(true)}>
            ＋ Candidate
          </button>
          <button className="btn secondary" onClick={() => setIntModal(true)}>
            ＋ Interview
          </button>
          <button className="btn" onClick={() => setOfferModal(true)}>
            ＋ Offer letter
          </button>
        </div>
      </div>

      <div className="grid stats">
        <StatCard
          label="Open positions"
          value={recruitment.openings.filter((o) => o.status === 'Open').length}
          note={`${recruitment.openings.length} total listings`}
          icon={<Briefcase size={17} />}
        />
        <StatCard
          label="Candidates"
          value={recruitment.candidates.length}
          note="Across hiring stages"
          icon={<UserPlus size={17} />}
        />
        <StatCard
          label="Interviews"
          value={recruitment.interviews.length}
          note="Scheduled & completed"
          icon={<Calendar size={17} />}
        />
        <StatCard
          label="Offer letters"
          value={recruitment.offers.length}
          note="Ready for onboarding"
          icon={<FileCheck2 size={17} />}
        />
      </div>

      <div className="card">
        <div className="tabs">
          <button
            type="button"
            className={`tab-btn ${tab === 'openings' ? 'active' : ''}`}
            onClick={() => setTab('openings')}
          >
            Job Openings ({recruitment.openings.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'candidates' ? 'active' : ''}`}
            onClick={() => setTab('candidates')}
          >
            Candidates ({recruitment.candidates.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'interviews' ? 'active' : ''}`}
            onClick={() => setTab('interviews')}
          >
            Interviews ({recruitment.interviews.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'offers' ? 'active' : ''}`}
            onClick={() => setTab('offers')}
          >
            Offer Letters ({recruitment.offers.length})
          </button>
        </div>

        {tab === 'openings' && (
          <DataTable headers={['Role', 'Department', 'Location', 'Openings', 'Salary Band', 'Status', 'Action']}>
            {recruitment.openings.map((op) => (
              <tr key={op.id}>
                <td>
                  <b>{op.title}</b>
                </td>
                <td>{op.department}</td>
                <td>{op.location}</td>
                <td>{op.openings}</td>
                <td>{op.salaryBand || '—'}</td>
                <td>
                  <Pill tone={op.status === 'Open' ? 'green' : 'orange'}>{op.status}</Pill>
                </td>
                <td>
                  <button
                    className="btn small secondary"
                    onClick={() =>
                      updateOpeningStatus(op.id, op.status === 'Open' ? 'Closed' : 'Open')
                    }
                  >
                    {op.status === 'Open' ? 'Close' : 'Reopen'}
                  </button>
                </td>
              </tr>
            ))}
          </DataTable>
        )}

        {tab === 'candidates' && (
          <DataTable headers={['Candidate', 'Opening', 'Contact', 'Notes', 'Stage']}>
            {recruitment.candidates.map((c) => (
              <tr key={c.id}>
                <td>
                  <b>{c.fullName}</b>
                </td>
                <td>{c.openingTitle || '—'}</td>
                <td>
                  <div>{c.email}</div>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {c.phone}
                  </div>
                </td>
                <td>{c.notes || '—'}</td>
                <td>
                  <select
                    value={c.stage}
                    onChange={(e) => updateCandidateStage(c.id, e.target.value)}
                  >
                    {STAGES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </DataTable>
        )}

        {tab === 'interviews' && (
          <DataTable headers={['Candidate', 'Round', 'Scheduled At', 'Interviewer', 'Status', 'Action']}>
            {recruitment.interviews.map((iv) => (
              <tr key={iv.id}>
                <td>
                  <b>{iv.candidateName}</b>
                </td>
                <td>{iv.round}</td>
                <td>{iv.scheduledAt?.replace('T', ' ')}</td>
                <td>{iv.interviewer}</td>
                <td>
                  <Pill tone={iv.status === 'Completed' ? 'green' : 'blue'}>{iv.status}</Pill>
                </td>
                <td>
                  {iv.status !== 'Completed' ? (
                    <button
                      className="btn small soft"
                      onClick={() => updateInterview(iv.id, { status: 'Completed' })}
                    >
                      Mark completed
                    </button>
                  ) : (
                    'Done'
                  )}
                </td>
              </tr>
            ))}
          </DataTable>
        )}

        {tab === 'offers' && (
          <DataTable headers={['Candidate', 'Role', 'Salary', 'Joining Date', 'Status', 'Action']}>
            {recruitment.offers.map((of) => (
              <tr key={of.id}>
                <td>
                  <b>{of.candidateName}</b>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {of.candidateEmail}
                  </div>
                </td>
                <td>
                  {of.jobTitle} ({of.department})
                </td>
                <td>{formatINR(of.monthlySalary)}</td>
                <td>{of.joiningDate}</td>
                <td>
                  <Pill tone="green">{of.status}</Pill>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button className="btn small secondary" onClick={() => setPreviewOffer(of)}>
                      View / PDF
                    </button>
                    <button
                      className="btn small soft"
                      onClick={() => handleConvertOfferToInvite(of)}
                    >
                      <Send size={13} /> Send onboarding invite
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </DataTable>
        )}
      </div>

      {openingModal && (
        <Modal title="Post job opening" onClose={() => setOpeningModal(false)}>
          <form onSubmit={handleCreateOpening}>
            <div className="field">
              <label>Job title *</label>
              <input value={opTitle} onChange={(e) => setOpTitle(e.target.value)} placeholder="e.g. Backend Node.js Developer" />
            </div>
            <div className="grid two">
              <div className="field">
                <label>Department</label>
                <select value={opDept} onChange={(e) => setOpDept(e.target.value)}>
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Openings</label>
                <input type="number" min="1" value={opCount} onChange={(e) => setOpCount(e.target.value)} />
              </div>
              <div className="field">
                <label>Location</label>
                <input value={opLoc} onChange={(e) => setOpLoc(e.target.value)} />
              </div>
              <div className="field">
                <label>Salary band</label>
                <input value={opSalary} onChange={(e) => setOpSalary(e.target.value)} placeholder="₹40,000 – ₹60,000/mo" />
              </div>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setOpeningModal(false)}>Cancel</button>
              <button type="submit" className="btn">Create opening</button>
            </div>
          </form>
        </Modal>
      )}

      {candModal && (
        <Modal title="Add candidate" onClose={() => setCandModal(false)}>
          <form onSubmit={handleAddCandidate}>
            <div className="field">
              <label>Job Opening</label>
              <select value={candOpeningId} onChange={(e) => setCandOpeningId(e.target.value)}>
                {recruitment.openings.map((o) => (
                  <option key={o.id} value={o.id}>{o.title}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Full name *</label>
              <input value={candName} onChange={(e) => setCandName(e.target.value)} />
            </div>
            <div className="grid two">
              <div className="field">
                <label>Email *</label>
                <input type="email" value={candEmail} onChange={(e) => setCandEmail(e.target.value)} />
              </div>
              <div className="field">
                <label>Phone</label>
                <input value={candPhone} onChange={(e) => setCandPhone(e.target.value)} />
              </div>
            </div>
            <div className="field">
              <label>Notes</label>
              <textarea value={candNotes} onChange={(e) => setCandNotes(e.target.value)} />
            </div>
            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setCandModal(false)}>Cancel</button>
              <button type="submit" className="btn">Add candidate</button>
            </div>
          </form>
        </Modal>
      )}

      {intModal && (
        <Modal title="Schedule interview" onClose={() => setIntModal(false)}>
          <form onSubmit={handleScheduleInterview}>
            <div className="field">
              <label>Candidate</label>
              <select value={intCandId} onChange={(e) => setIntCandId(e.target.value)}>
                {recruitment.candidates.map((c) => (
                  <option key={c.id} value={c.id}>{c.fullName}</option>
                ))}
              </select>
            </div>
            <div className="grid two">
              <div className="field">
                <label>Round</label>
                <input value={intRound} onChange={(e) => setIntRound(e.target.value)} />
              </div>
              <div className="field">
                <label>Interviewer</label>
                <input value={intInterviewer} onChange={(e) => setIntInterviewer(e.target.value)} />
              </div>
            </div>
            <div className="field">
              <label>Date &amp; time</label>
              <input type="datetime-local" value={intTime} onChange={(e) => setIntTime(e.target.value)} />
            </div>
            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setIntModal(false)}>Cancel</button>
              <button type="submit" className="btn">Schedule</button>
            </div>
          </form>
        </Modal>
      )}

      {offerModal && (
        <Modal title="Issue offer letter" onClose={() => setOfferModal(false)}>
          <form onSubmit={handleIssueOffer}>
            <div className="field">
              <label>Candidate</label>
              <select value={offCandId} onChange={(e) => setOffCandId(e.target.value)}>
                {recruitment.candidates.map((c) => (
                  <option key={c.id} value={c.id}>{c.fullName}</option>
                ))}
              </select>
            </div>
            <div className="grid two">
              <div className="field">
                <label>Offered job title *</label>
                <input value={offTitle} onChange={(e) => setOffTitle(e.target.value)} placeholder="e.g. Software Engineer" />
              </div>
              <div className="field">
                <label>Department</label>
                <select value={offDept} onChange={(e) => setOffDept(e.target.value)}>
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Monthly salary (₹)</label>
                <input type="number" min="0" value={offSalary} onChange={(e) => setOffSalary(e.target.value)} />
              </div>
              <div className="field">
                <label>Joining date *</label>
                <input type="date" value={offJoin} onChange={(e) => setOffJoin(e.target.value)} />
              </div>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setOfferModal(false)}>Cancel</button>
              <button type="submit" className="btn">Issue offer</button>
            </div>
          </form>
        </Modal>
      )}

      {previewOffer && (
        <Modal title={`Offer Letter · ${previewOffer.candidateName}`} onClose={() => setPreviewOffer(null)} wide>
          <div className="letter-box">
            <h3>{BRAND.NAME}</h3>
            <div className="muted" style={{ marginBottom: 16 }}>Official Offer of Employment</div>
            <p>Dear <b>{previewOffer.candidateName}</b>,</p>
            <p>
              We are pleased to offer you the position of <b>{previewOffer.jobTitle}</b> in the{' '}
              <b>{previewOffer.department}</b> department at <b>{BRAND.NAME}</b>.
            </p>
            <div className="letter-meta">
              <div>
                <span className="muted">Monthly Compensation</span>
                <div><b>{formatINR(previewOffer.monthlySalary)}</b></div>
              </div>
              <div>
                <span className="muted">Expected Joining Date</span>
                <div><b>{previewOffer.joiningDate}</b></div>
              </div>
            </div>
            <p style={{ marginBottom: 0 }}>
              Sincerely,<br />
              <b>Human Resources · {BRAND.NAME}</b>
            </p>
          </div>
          <div className="modal-actions">
            <button className="btn secondary" onClick={() => setPreviewOffer(null)}>Close</button>
            <button className="btn" onClick={() => window.print()}><Printer size={15} /> Print / Save PDF</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
