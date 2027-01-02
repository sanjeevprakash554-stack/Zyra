import { useState } from 'react';
import { Award, CheckCircle2, Clock, Star, Target, TrendingUp } from 'lucide-react';
import { ROLES } from '../../config/roles';
import { formatINR } from '../../utils/payroll';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import DataTable from '../../components/ui/DataTable';
import Pill from '../../components/ui/Pill';
import Modal from '../../components/ui/Modal';
import ProgressBar from '../../components/ui/ProgressBar';
import StatCard from '../../components/ui/StatCard';

const REVIEW_PERIODS = [
  'Jul – Dec 2026',
  'Jan – Jun 2027',
  'Annual 2026',
  'Q4 2026',
];

export default function PerformancePage() {
  const { user, role } = useAuth();
  const {
    employees,
    staff,
    performance,
    createGoal,
    updateGoal,
    createReview,
    updateReview,
    recordCompensationChange,
  } = useWorkspace();
  const { showToast } = useToast();

  const isHr = role === ROLES.HR;
  const isAdmin = role === ROLES.ADMIN;
  const isEmployee = role === ROLES.USER;
  const showGoals = !isHr;

  const [tab, setTab] = useState(isHr ? 'reviews' : 'goals');
  const [goalModal, setGoalModal] = useState(false);
  const [reviewModal, setReviewModal] = useState(false);
  const [compModal, setCompModal] = useState(false);
  const [editingReview, setEditingReview] = useState(null);

  const activeEmployees = employees.filter((e) => e.status !== 'Invited');
  const nonSelfEmployees = activeEmployees.filter((e) => e.name !== user?.fullName);
  const reviewableEmployees = nonSelfEmployees.length ? nonSelfEmployees : activeEmployees;

  const [goalUserId, setGoalUserId] = useState(String(user?.id || activeEmployees[0]?.id || '1'));
  const [goalTitle, setGoalTitle] = useState('');
  const [goalDesc, setGoalDesc] = useState('');
  const [goalDate, setGoalDate] = useState('2027-01-31');

  const [revUserId, setRevUserId] = useState(
    String(reviewableEmployees[0]?.id || user?.id || '1')
  );
  const [revCycle, setRevCycle] = useState('Jul – Dec 2026');
  const [revMode, setRevMode] = useState('request_self'); // 'request_self' | 'direct_hr'
  const [revSelfRating, setRevSelfRating] = useState('4');
  const [revSelfNotes, setRevSelfNotes] = useState('');
  const [revHrRating, setRevHrRating] = useState('4');
  const [revHrNotes, setRevHrNotes] = useState('');

  const [editSelfRating, setEditSelfRating] = useState('4');
  const [editSelfNotes, setEditSelfNotes] = useState('');
  const [editMgrRating, setEditMgrRating] = useState('4');
  const [editMgrNotes, setEditMgrNotes] = useState('');

  const [compUserId, setCompUserId] = useState(String(staff[0]?.id || '1'));
  const [compType, setCompType] = useState('Increment');
  const [compTitle, setCompTitle] = useState('');
  const [compSalary, setCompSalary] = useState('');
  const [compDate, setCompDate] = useState('2027-01-01');
  const [compReason, setCompReason] = useState('');

  const filterMine = (list) =>
    isEmployee
      ? list.filter((i) => i.userId === user?.id || i.employeeName === (user?.fullName || 'Teenu S'))
      : list;

  const visibleGoals = filterMine(performance.goals);
  const visibleReviews = filterMine(performance.reviews);
  const visibleComps = filterMine(performance.compensationChanges);

  const activeTab = !showGoals && tab === 'goals' ? 'reviews' : tab;

  async function handleAddGoal(e) {
    e.preventDefault();
    if (!goalTitle.trim()) return showToast('Enter a goal title');
    await createGoal({
      userId: isAdmin ? Number(goalUserId) : user?.id || 1,
      title: goalTitle.trim(),
      description: goalDesc.trim(),
      targetDate: goalDate,
    });
    setGoalTitle('');
    setGoalDesc('');
    setGoalModal(false);
  }

  async function handleStartReview(e) {
    e.preventDefault();
    if (isEmployee) {
      await createReview({
        userId: user?.id || 1,
        cycle: revCycle,
        selfRating: Number(revSelfRating) || 4,
        selfNotes: revSelfNotes.trim(),
      });
      setRevSelfNotes('');
      setReviewModal(false);
      return;
    }

    if (revMode === 'direct_hr') {
      await createReview({
        userId: Number(revUserId),
        cycle: revCycle,
        reviewerRating: Number(revHrRating) || 4,
        reviewerNotes: revHrNotes.trim(),
      });
    } else {
      await createReview({
        userId: Number(revUserId),
        cycle: revCycle,
      });
    }
    setRevHrNotes('');
    setReviewModal(false);
  }

  function openReviewEdit(rev) {
    setEditingReview(rev);
    setEditSelfRating(String(rev.selfRating || 4));
    setEditSelfNotes(rev.selfNotes || '');
    setEditMgrRating(String(rev.reviewerRating || 4));
    setEditMgrNotes(rev.reviewerNotes || '');
  }

  async function handleSaveReviewEdit(e) {
    e.preventDefault();
    if (!editingReview) return;
    if (isEmployee) {
      await updateReview(editingReview.id, {
        selfRating: Number(editSelfRating),
        selfNotes: editSelfNotes,
        status: 'Self-Review Submitted',
      });
    } else {
      await updateReview(editingReview.id, {
        reviewerRating: Number(editMgrRating),
        reviewerNotes: editMgrNotes,
        status: 'Completed',
      });
    }
    setEditingReview(null);
  }

  async function handleApplyComp(e) {
    e.preventDefault();
    await recordCompensationChange({
      userId: Number(compUserId),
      changeType: compType,
      newTitle: compTitle.trim() || undefined,
      newSalary: compSalary ? Number(compSalary) : undefined,
      effectiveDate: compDate,
      reason: compReason.trim(),
    });
    setCompTitle('');
    setCompSalary('');
    setCompReason('');
    setCompModal(false);
  }

  const pendingReviewsCount = visibleReviews.filter((r) => r.status !== 'Completed').length;
  const completedReviewsCount = visibleReviews.filter((r) => r.status === 'Completed').length;

  return (
    <div>
      <div className="welcome">
        <div>
          <h1>{isHr ? 'Appraisals, increments & promotions' : 'Performance & growth'}</h1>
          <div className="muted">
            {isHr
              ? 'Employees submit their own self-rating; HR evaluates reviews and issues increments or promotions.'
              : 'Submit your self-review, view HR feedback, and track increments and promotions.'}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {showGoals && (
            <button className="btn secondary" onClick={() => setGoalModal(true)}>
              ＋ Add goal
            </button>
          )}
          <button className="btn secondary" onClick={() => setReviewModal(true)}>
            {isEmployee ? '＋ Submit self-review' : '＋ Start review'}
          </button>
          {!isEmployee && (
            <button className="btn" onClick={() => setCompModal(true)}>
              ＋ Increment / promotion
            </button>
          )}
        </div>
      </div>

      <div className="grid stats">
        {showGoals ? (
          <>
            <StatCard label="Active goals" value={visibleGoals.length} note="OKRs & targets" icon={<Target size={17} />} />
            <StatCard
              label="Goals completed"
              value={visibleGoals.filter((g) => g.progress === 100 || g.status === 'Completed').length}
              note="100% achieved"
              icon={<Award size={17} />}
            />
          </>
        ) : (
          <>
            <StatCard label="Pending reviews" value={pendingReviewsCount} note="Awaiting completion" icon={<Clock size={17} />} />
            <StatCard label="Completed reviews" value={completedReviewsCount} note="Evaluated by HR" icon={<CheckCircle2 size={17} />} />
          </>
        )}
        <StatCard label="Total reviews" value={visibleReviews.length} note="Appraisal cycles" icon={<Star size={17} />} />
        <StatCard
          label="Increments / promos"
          value={visibleComps.length}
          note="Recorded changes"
          icon={<TrendingUp size={17} />}
        />
      </div>

      <div className="card">
        <div className="tabs">
          {showGoals && (
            <button
              type="button"
              className={`tab-btn ${activeTab === 'goals' ? 'active' : ''}`}
              onClick={() => setTab('goals')}
            >
              Goals ({visibleGoals.length})
            </button>
          )}
          <button
            type="button"
            className={`tab-btn ${activeTab === 'reviews' ? 'active' : ''}`}
            onClick={() => setTab('reviews')}
          >
            Reviews ({visibleReviews.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'comp' ? 'active' : ''}`}
            onClick={() => setTab('comp')}
          >
            Increments &amp; Promotions ({visibleComps.length})
          </button>
        </div>

        {activeTab === 'goals' && showGoals && (
          <DataTable headers={['Employee', 'Goal', 'Target Date', 'Progress', 'Update']}>
            {visibleGoals.map((g) => (
              <tr key={g.id}>
                <td><b>{g.employeeName}</b></td>
                <td>
                  <b>{g.title}</b>
                  {g.description && <div className="muted" style={{ fontSize: 12 }}>{g.description}</div>}
                </td>
                <td>{g.targetDate || '—'}</td>
                <td style={{ minWidth: 160 }}>
                  <div><b>{g.progress}%</b> · {g.status}</div>
                  <ProgressBar percent={g.progress} />
                </td>
                <td>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      className="btn small secondary"
                      onClick={() => updateGoal(g.id, { progress: Math.min(100, (g.progress || 0) + 25) })}
                    >
                      +25%
                    </button>
                    {g.progress < 100 && (
                      <button
                        className="btn small soft"
                        onClick={() => updateGoal(g.id, { progress: 100, status: 'Completed' })}
                      >
                        Complete
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </DataTable>
        )}

        {activeTab === 'reviews' && (
          <DataTable
            headers={[
              'Employee',
              'Appraisal Period',
              'Employee Self-Rating',
              'HR Rating',
              'Status',
              'Action',
            ]}
          >
            {visibleReviews.map((r) => {
              const statusTone =
                r.status === 'Completed'
                  ? 'green'
                  : r.status === 'Self-Review Submitted'
                    ? 'blue'
                    : 'orange';
              return (
                <tr key={r.id}>
                  <td>
                    <b>{r.employeeName}</b>
                    <div className="muted" style={{ fontSize: 12 }}>{r.jobTitle}</div>
                  </td>
                  <td>{r.cycle}</td>
                  <td>
                    {r.selfRating ? (
                      <div>
                        <b>{r.selfRating} / 5</b>
                        {r.selfNotes && (
                          <div className="muted" style={{ fontSize: 12 }}>{r.selfNotes}</div>
                        )}
                      </div>
                    ) : (
                      <span className="muted">Awaiting employee</span>
                    )}
                  </td>
                  <td>
                    {r.reviewerRating ? (
                      <div>
                        <b>{r.reviewerRating} / 5</b>
                        {r.reviewerNotes && (
                          <div className="muted" style={{ fontSize: 12 }}>{r.reviewerNotes}</div>
                        )}
                      </div>
                    ) : (
                      <span className="muted">Pending HR</span>
                    )}
                  </td>
                  <td>
                    <Pill tone={statusTone}>{r.status}</Pill>
                  </td>
                  <td>
                    <button className="btn small soft" onClick={() => openReviewEdit(r)}>
                      {isEmployee
                        ? r.selfRating
                          ? 'Update self-review'
                          : 'Submit self-review'
                        : r.status === 'Completed'
                          ? 'Edit evaluation'
                          : 'Evaluate'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </DataTable>
        )}

        {activeTab === 'comp' && (
          <DataTable headers={['Employee', 'Type', 'Title Change', 'Salary Change', 'Effective', 'Reason']}>
            {visibleComps.map((c) => (
              <tr key={c.id}>
                <td><b>{c.employeeName}</b></td>
                <td><Pill tone={c.changeType === 'Promotion' ? 'blue' : 'green'}>{c.changeType}</Pill></td>
                <td>{c.oldTitle === c.newTitle ? c.newTitle : `${c.oldTitle} → ${c.newTitle}`}</td>
                <td>{formatINR(c.oldSalary)} → <b>{formatINR(c.newSalary)}</b></td>
                <td>{c.effectiveDate}</td>
                <td>{c.reason || '—'}</td>
              </tr>
            ))}
          </DataTable>
        )}
      </div>

      {goalModal && showGoals && (
        <Modal title="Add goal" onClose={() => setGoalModal(false)}>
          <form onSubmit={handleAddGoal}>
            {isAdmin && (
              <div className="field">
                <label>Employee</label>
                <select value={goalUserId} onChange={(e) => setGoalUserId(e.target.value)}>
                  {activeEmployees.map((e) => (
                    <option key={e.id} value={e.id}>{e.name}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="field">
              <label>Goal title *</label>
              <input value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} placeholder="e.g. Reduce API latency by 20%" />
            </div>
            <div className="field">
              <label>Description</label>
              <textarea value={goalDesc} onChange={(e) => setGoalDesc(e.target.value)} />
            </div>
            <div className="field">
              <label>Target date</label>
              <input type="date" value={goalDate} onChange={(e) => setGoalDate(e.target.value)} />
            </div>
            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setGoalModal(false)}>Cancel</button>
              <button type="submit" className="btn">Save goal</button>
            </div>
          </form>
        </Modal>
      )}

      {reviewModal && (
        <Modal
          title={isEmployee ? 'Submit your self-review' : 'Start employee appraisal review'}
          onClose={() => setReviewModal(false)}
        >
          <form onSubmit={handleStartReview}>
            {isEmployee ? (
              <>
                <div className="grid two">
                  <div className="field">
                    <label>Appraisal period</label>
                    <select value={revCycle} onChange={(e) => setRevCycle(e.target.value)}>
                      {REVIEW_PERIODS.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>Your self-rating (1–5)</label>
                    <input
                      type="number"
                      min="1"
                      max="5"
                      value={revSelfRating}
                      onChange={(e) => setRevSelfRating(e.target.value)}
                    />
                  </div>
                </div>
                <div className="field">
                  <label>Your accomplishments &amp; notes</label>
                  <textarea
                    value={revSelfNotes}
                    onChange={(e) => setRevSelfNotes(e.target.value)}
                    placeholder="Summarize key work delivered in this period"
                  />
                </div>
              </>
            ) : (
              <>
                <div className="grid two">
                  <div className="field">
                    <label>Employee</label>
                    <select value={revUserId} onChange={(e) => setRevUserId(e.target.value)}>
                      {reviewableEmployees.map((e) => (
                        <option key={e.id} value={e.id}>{e.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>Appraisal period</label>
                    <select value={revCycle} onChange={(e) => setRevCycle(e.target.value)}>
                      {REVIEW_PERIODS.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="field">
                  <label>Review action</label>
                  <select value={revMode} onChange={(e) => setRevMode(e.target.value)}>
                    <option value="request_self">
                      Request employee self-review first (Recommended)
                    </option>
                    <option value="direct_hr">
                      Record HR rating &amp; feedback now
                    </option>
                  </select>
                </div>

                {revMode === 'direct_hr' ? (
                  <>
                    <div className="field">
                      <label>HR rating (1–5)</label>
                      <input
                        type="number"
                        min="1"
                        max="5"
                        value={revHrRating}
                        onChange={(e) => setRevHrRating(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label>HR feedback</label>
                      <textarea
                        value={revHrNotes}
                        onChange={(e) => setRevHrNotes(e.target.value)}
                        placeholder="Add HR appraisal comments"
                      />
                    </div>
                  </>
                ) : (
                  <p className="muted" style={{ marginTop: 0 }}>
                    This opens the review in <b>Pending Self-Review</b> so the employee submits their
                    own self-rating before HR evaluation.
                  </p>
                )}
              </>
            )}

            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setReviewModal(false)}>Cancel</button>
              <button type="submit" className="btn">
                {isEmployee
                  ? 'Submit self-review'
                  : revMode === 'direct_hr'
                    ? 'Save HR rating'
                    : 'Start review cycle'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {editingReview && (
        <Modal
          title={`${isEmployee ? 'Self-Review' : 'HR Evaluation'} · ${editingReview.employeeName} (${editingReview.cycle})`}
          onClose={() => setEditingReview(null)}
        >
          <form onSubmit={handleSaveReviewEdit}>
            {isEmployee ? (
              <>
                <div className="field">
                  <label>Your self-rating (1–5)</label>
                  <input
                    type="number"
                    min="1"
                    max="5"
                    value={editSelfRating}
                    onChange={(e) => setEditSelfRating(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Your self-review notes</label>
                  <textarea value={editSelfNotes} onChange={(e) => setEditSelfNotes(e.target.value)} />
                </div>
                {editingReview.reviewerRating > 0 && (
                  <div className="letter-meta" style={{ marginBottom: 0 }}>
                    <div>
                      <span className="muted">HR Rating</span>
                      <div><b>{editingReview.reviewerRating} / 5</b></div>
                    </div>
                    <div>
                      <span className="muted">HR Feedback</span>
                      <div>{editingReview.reviewerNotes || '—'}</div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="letter-meta" style={{ marginTop: 0 }}>
                  <div>
                    <span className="muted">Employee Self-Rating</span>
                    <div>
                      <b>{editingReview.selfRating ? `${editingReview.selfRating} / 5` : 'Not submitted yet'}</b>
                    </div>
                  </div>
                  <div>
                    <span className="muted">Employee Notes</span>
                    <div>{editingReview.selfNotes || '—'}</div>
                  </div>
                </div>
                <div className="field">
                  <label>HR rating (1–5)</label>
                  <input
                    type="number"
                    min="1"
                    max="5"
                    value={editMgrRating}
                    onChange={(e) => setEditMgrRating(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>HR feedback</label>
                  <textarea
                    value={editMgrNotes}
                    onChange={(e) => setEditMgrNotes(e.target.value)}
                    placeholder="Enter evaluation feedback for this employee"
                  />
                </div>
              </>
            )}
            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setEditingReview(null)}>Cancel</button>
              <button type="submit" className="btn">
                {isEmployee ? 'Save self-review' : 'Complete evaluation'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {compModal && (
        <Modal title="Issue increment or promotion" onClose={() => setCompModal(false)}>
          <form onSubmit={handleApplyComp}>
            <div className="grid two">
              <div className="field">
                <label>Employee</label>
                <select value={compUserId} onChange={(e) => setCompUserId(e.target.value)}>
                  {staff.map((m) => (
                    <option key={m.id} value={m.id}>{m.n}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Change type</label>
                <select value={compType} onChange={(e) => setCompType(e.target.value)}>
                  <option value="Increment">Increment</option>
                  <option value="Promotion">Promotion</option>
                </select>
              </div>
              <div className="field">
                <label>New job title (optional)</label>
                <input value={compTitle} onChange={(e) => setCompTitle(e.target.value)} placeholder="Leave blank to keep current" />
              </div>
              <div className="field">
                <label>New monthly salary (₹)</label>
                <input type="number" min="0" value={compSalary} onChange={(e) => setCompSalary(e.target.value)} placeholder="e.g. 38000" />
              </div>
            </div>
            <div className="field">
              <label>Effective date</label>
              <input type="date" value={compDate} onChange={(e) => setCompDate(e.target.value)} />
            </div>
            <div className="field">
              <label>Reason / appraisal note</label>
              <input value={compReason} onChange={(e) => setCompReason(e.target.value)} placeholder="Annual appraisal / promotion" />
            </div>
            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setCompModal(false)}>Cancel</button>
              <button type="submit" className="btn">Apply change</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
