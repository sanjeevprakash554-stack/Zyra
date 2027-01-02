import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Pencil,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ENV } from '../../config/env';
import { ENDPOINTS } from '../../config/endpoints';
import { apiRequest } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import BrandLogo from '../../components/ui/BrandLogo';
import DataTable from '../../components/ui/DataTable';
import Pill from '../../components/ui/Pill';
import '../../theme/zyra-scoped-theme.css';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_ALLOWED_REGEX = /^[+\d\s\-()]+$/;

const STANDALONE_STEPS = [
  { num: 1, key: 'structure', label: 'Organization Structure' },
  { num: 2, key: 'users', label: 'User Registration' },
  { num: 3, key: 'review', label: 'Review & Finish' },
];

const STANDALONE_STEP_KEY = 'zyra_questionnaire_step';
const ORG_SELECTION_KEY = 'zyra_org_selection';

const DEMO_FALLBACK_STRUCTURE = {
  departments: [
    { id: 1, name: 'Engineering' },
    { id: 2, name: 'Operations' },
    { id: 3, name: 'Sales' },
  ],
  teams: [
    { id: 101, name: 'Frontend', departmentId: 1, department: { id: 1, name: 'Engineering' } },
    { id: 102, name: 'Backend', departmentId: 1, department: { id: 1, name: 'Engineering' } },
    { id: 103, name: 'QA', departmentId: 1, department: { id: 1, name: 'Engineering' } },
    { id: 201, name: 'Support', departmentId: 2, department: { id: 2, name: 'Operations' } },
    { id: 301, name: 'Enterprise', departmentId: 3, department: { id: 3, name: 'Sales' } },
  ],
  designations: [
    { id: 1001, name: 'Software Developer' },
    { id: 1002, name: 'Team Lead' },
    { id: 1003, name: 'Executive' },
    { id: 1004, name: 'Manager' },
  ],
  users: [],
};

function validatePhoneClient(raw) {
  const clean = String(raw || '').trim();
  if (!clean) return 'Mobile number is required';
  const digits = clean.replace(/\D/g, '');
  if (!PHONE_ALLOWED_REGEX.test(clean) || digits.length < 7 || digits.length > 15) {
    return 'Enter a valid mobile number (7 to 15 digits)';
  }
  return '';
}

function getDemoStorageKey(orgName) {
  return `zyra_questionnaire_demo_${String(orgName || 'zyra').toLowerCase().replace(/\s+/g, '_')}`;
}

function loadDemoData(orgName) {
  try {
    const raw = sessionStorage.getItem(getDemoStorageKey(orgName));
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        departments: parsed.departments?.length
          ? parsed.departments
          : DEMO_FALLBACK_STRUCTURE.departments,
        teams: parsed.teams?.length ? parsed.teams : DEMO_FALLBACK_STRUCTURE.teams,
        designations: parsed.designations?.length
          ? parsed.designations
          : DEMO_FALLBACK_STRUCTURE.designations,
        users: parsed.users || [],
      };
    }
  } catch {
    /* ignore invalid storage */
  }
  return DEMO_FALLBACK_STRUCTURE;
}

function saveDemoData(orgName, data) {
  try {
    sessionStorage.setItem(getDemoStorageKey(orgName), JSON.stringify(data));
  } catch {
    /* ignore quota errors */
  }
}

function readStandaloneStep() {
  try {
    const n = Number(sessionStorage.getItem(STANDALONE_STEP_KEY));
    if (Number.isInteger(n) && n >= 1 && n <= 3) return n;
  } catch {
    /* ignore storage errors */
  }
  return 1;
}

function readOrgSelection() {
  try {
    const raw = sessionStorage.getItem(ORG_SELECTION_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* ignore storage errors */
  }
  return { departmentId: '', teamId: '', teamName: '', designationId: '' };
}

export default function QuestionnairePage({
  mode = 'app',
  wizardSection = null,
  slideDirection = 'forward',
  onNavigateSection = null,
  onCountsChange = null,
  onBackFromStructure = null,
  onStructureComplete = null,
}) {
  const { token, setupSession, organizationName } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const isWizard = Boolean(wizardSection);
  const isOnboarding = mode === 'onboarding' || isWizard;
  const activeToken = isOnboarding ? setupSession?.token || token : token;
  const activeOrgName = isOnboarding
    ? setupSession?.organizationName || organizationName
    : organizationName;
  const isApi = ENV.DATA_MODE === 'api' && Boolean(activeToken);

  const [standaloneStep, setStandaloneStep] = useState(readStandaloneStep);
  const [localSlideDir, setLocalSlideDir] = useState('forward');
  const [stepError, setStepError] = useState('');

  const activeTab = isWizard
    ? wizardSection
    : (STANDALONE_STEPS[standaloneStep - 1] || STANDALONE_STEPS[0]).key;
  const activeSlideDir = isWizard ? slideDirection : localSlideDir;

  const [loading, setLoading] = useState(isApi);
  const [submitting, setSubmitting] = useState(false);

  const [departments, setDepartments] = useState([]);
  const [teams, setTeams] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [users, setUsers] = useState([]);

  /* Single-card Organization Structure selection (Dept dropdown, manual Team input, Designation dropdown) */
  const initialSelection = useMemo(readOrgSelection, []);
  const [structDeptId, setStructDeptId] = useState(initialSelection.departmentId || '');
  const [structTeamId, setStructTeamId] = useState(initialSelection.teamId || '');
  const [structTeamName, setStructTeamName] = useState(initialSelection.teamName || '');
  const [structTeamError, setStructTeamError] = useState('');
  const [structTeamSavedMsg, setStructTeamSavedMsg] = useState('');
  const [structDesigId, setStructDesigId] = useState(initialSelection.designationId || '');

  /* User registration form state (ONLY Name, Email, Mobile Number on Step 3) */
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userPhone, setUserPhone] = useState('');
  const [userErrors, setUserErrors] = useState({});

  /* User inline edit state */
  const [editingUserId, setEditingUserId] = useState(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserEmail, setEditUserEmail] = useState('');
  const [editUserPhone, setEditUserPhone] = useState('');

  useEffect(() => {
    if (!isWizard) {
      try {
        sessionStorage.setItem(STANDALONE_STEP_KEY, String(standaloneStep));
      } catch {
        /* ignore storage errors */
      }
    }
  }, [isWizard, standaloneStep]);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        ORG_SELECTION_KEY,
        JSON.stringify({
          departmentId: structDeptId,
          teamId: structTeamId,
          teamName: structTeamName,
          designationId: structDesigId,
        })
      );
    } catch {
      /* ignore storage errors */
    }
  }, [structDeptId, structTeamId, structTeamName, structDesigId]);

  const persistDemoState = useCallback(
    (next) => {
      if (!isApi) saveDemoData(activeOrgName, next);
    },
    [isApi, activeOrgName]
  );

  const loadQuestionnaire = useCallback(async () => {
    if (!isApi) {
      const demo = loadDemoData(activeOrgName);
      setDepartments(demo.departments || []);
      setTeams(demo.teams || []);
      setDesignations(demo.designations || []);
      setUsers(demo.users || []);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const data = await apiRequest(ENDPOINTS.QUESTIONNAIRE.ROOT, { token: activeToken });
      setDepartments(data.departments || []);
      setTeams(data.teams || []);
      setDesignations(data.designations || []);
      setUsers(data.users || []);
    } catch (err) {
      showToast(err.message || 'Could not load organization structure');
    } finally {
      setLoading(false);
    }
  }, [isApi, activeOrgName, showToast, activeToken]);

  useEffect(() => {
    loadQuestionnaire();
  }, [loadQuestionnaire]);

  useEffect(() => {
    if (onCountsChange) {
      onCountsChange({
        departments: departments.length,
        teams: teams.length,
        designations: designations.length,
        users: users.length,
      });
    }
  }, [onCountsChange, departments.length, teams.length, designations.length, users.length]);

  /* Filtered teams unused in single-card Step 3; structure selection carries Dept/Team/Desig */

  /* Validate saved selections still exist when records load */
  useEffect(() => {
    if (!loading && departments.length) {
      if (structDeptId && !departments.some((d) => String(d.id) === String(structDeptId))) {
        setStructDeptId('');
        setStructTeamId('');
      }
    }
    if (!loading && teams.length) {
      if (
        structTeamId &&
        !teams.some(
          (t) =>
            String(t.id) === String(structTeamId) &&
            String(t.departmentId) === String(structDeptId)
        )
      ) {
        setStructTeamId('');
      }
    }
    if (!loading && designations.length) {
      if (structDesigId && !designations.some((d) => String(d.id) === String(structDesigId))) {
        setStructDesigId('');
      }
    }
  }, [loading, departments, teams, designations, structDeptId, structTeamId, structDesigId]);

  const allStructureSelected = Boolean(structDeptId && structTeamName.trim() && structDesigId);

  const selectedDeptObj = departments.find((d) => String(d.id) === String(structDeptId));
  const selectedTeamObj = teams.find((t) => String(t.id) === String(structTeamId));
  const selectedDesigObj = designations.find((d) => String(d.id) === String(structDesigId));

  function handleStructDeptChange(nextDeptId) {
    setStructDeptId(nextDeptId);
    setStructTeamId('');
    setStructTeamName('');
    setStructTeamError('');
    setStructTeamSavedMsg('');
  }

  function handleStructTeamChange(nextName) {
    setStructTeamName(nextName);
    setStructTeamId('');
    if (structTeamError) setStructTeamError('');
    if (structTeamSavedMsg) setStructTeamSavedMsg('');
  }

  async function handleStructureNext() {
    const cleanTeam = structTeamName.trim();
    if (!structDeptId || !structDesigId) return;
    if (!cleanTeam) {
      setStructTeamError('Team name is required');
      return;
    }

    let resolvedTeamId = structTeamId;
    const savedTeam = teams.find((t) => String(t.id) === String(structTeamId));
    const alreadySavedMatch =
      savedTeam &&
      String(savedTeam.departmentId) === String(structDeptId) &&
      savedTeam.name.toLowerCase() === cleanTeam.toLowerCase();

    if (!alreadySavedMatch) {
      const duplicate = teams.some(
        (t) =>
          String(t.departmentId) === String(structDeptId) &&
          t.name.toLowerCase() === cleanTeam.toLowerCase()
      );
      if (duplicate) {
        const msg = 'A team with this name already exists in the selected department';
        setStructTeamError(msg);
        setStructTeamSavedMsg('');
        showToast(msg);
        return;
      }

      setStructTeamError('');
      setSubmitting(true);
      try {
        if (isApi) {
          const res = await apiRequest(ENDPOINTS.QUESTIONNAIRE.TEAMS, {
            method: 'POST',
            token: activeToken,
            body: { name: cleanTeam, departmentId: Number(structDeptId) },
          });
          resolvedTeamId = String(res.team.id);
          await loadQuestionnaire();
        } else {
          const deptObj = departments.find((d) => String(d.id) === String(structDeptId));
          const created = {
            id: Date.now(),
            name: cleanTeam,
            departmentId: Number(structDeptId),
            department: { id: deptObj.id, name: deptObj.name },
          };
          const nextTeams = [...teams, created].sort((a, b) => a.name.localeCompare(b.name));
          setTeams(nextTeams);
          persistDemoState({ departments, teams: nextTeams, designations, users });
          resolvedTeamId = String(created.id);
        }
        setStructTeamId(resolvedTeamId);
        setStructTeamName(cleanTeam);
        const okMsg = `Team "${cleanTeam}" saved under ${selectedDeptObj?.name || 'selected department'}.`;
        setStructTeamSavedMsg(okMsg);
        showToast(okMsg);
      } catch (err) {
        setStructTeamError(err.message);
        setStructTeamSavedMsg('');
        showToast(err.message);
        return;
      } finally {
        setSubmitting(false);
      }
    }

    setStepError('');

    if (isWizard && onStructureComplete) {
      onStructureComplete();
    } else {
      setLocalSlideDir('forward');
      setStandaloneStep(2);
    }
  }

  function handleStructureBack() {
    if (isWizard && onBackFromStructure) {
      onBackFromStructure();
    }
  }

  function handleStandaloneNext() {
    if (standaloneStep === 1) {
      handleStructureNext();
      return;
    }
    if (standaloneStep === 2 && users.length === 0) {
      setStepError('Register at least one user before continuing to Review & Finish.');
      return;
    }
    setStepError('');
    setLocalSlideDir('forward');
    setStandaloneStep((s) => Math.min(3, s + 1));
  }

  function handleStandaloneBack() {
    setStepError('');
    setLocalSlideDir('backward');
    setStandaloneStep((s) => Math.max(1, s - 1));
  }

  function handleStandaloneJump(num) {
    if (num === standaloneStep) return;
    if (num > 1 && !allStructureSelected) {
      setStepError('Select Department, Team, and Designation first.');
      return;
    }
    if (num > 2 && users.length === 0) {
      setStepError('Register at least one user first.');
      return;
    }
    setStepError('');
    setLocalSlideDir(num > standaloneStep ? 'forward' : 'backward');
    setStandaloneStep(num);
  }

  function setActiveTab(next) {
    setStepError('');
    if (isWizard && onNavigateSection) {
      onNavigateSection(next);
      return;
    }
    const target = STANDALONE_STEPS.find((s) => s.key === next);
    if (target) {
      setLocalSlideDir(target.num >= standaloneStep ? 'forward' : 'backward');
      setStandaloneStep(target.num);
    }
  }

  /* --- User Registration handlers --- */

  async function handleAddUser(e) {
    e.preventDefault();
    const errs = {};
    const cleanName = userName.trim();
    const cleanEmail = userEmail.trim().toLowerCase();
    const phoneErr = validatePhoneClient(userPhone);

    if (!cleanName) errs.fullName = 'Name is required';
    if (!cleanEmail) errs.email = 'Email is required';
    else if (!EMAIL_REGEX.test(cleanEmail)) errs.email = 'Enter a valid email address';
    else if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      errs.email = 'A user with this email already exists';
    }
    if (phoneErr) errs.phone = phoneErr;

    const assignedDeptId = structDeptId || String(departments[0]?.id || '');
    const assignedTeamId =
      structTeamId ||
      String(
        teams.find((t) => String(t.departmentId) === String(assignedDeptId))?.id ||
          teams[0]?.id ||
          ''
      );
    const assignedDesigId = structDesigId || String(designations[0]?.id || '');

    setUserErrors(errs);
    if (Object.keys(errs).length > 0) return;

    if (!assignedDeptId || !assignedTeamId || !assignedDesigId) {
      showToast('Please select Department, Team, and Designation in Organization Structure first.');
      return;
    }

    setSubmitting(true);
    try {
      if (isApi) {
        await apiRequest(ENDPOINTS.QUESTIONNAIRE.USERS, {
          method: 'POST',
          token: activeToken,
          body: {
            fullName: cleanName,
            email: cleanEmail,
            phone: userPhone.trim(),
            departmentId: Number(assignedDeptId),
            teamId: Number(assignedTeamId),
            designationId: Number(assignedDesigId),
          },
        });
        await loadQuestionnaire();
      } else {
        const deptObj = departments.find((d) => String(d.id) === String(assignedDeptId));
        const teamObj = teams.find((t) => String(t.id) === String(assignedTeamId));
        const desigObj = designations.find((d) => String(d.id) === String(assignedDesigId));
        const nextUsers = [
          {
            id: Date.now(),
            fullName: cleanName,
            email: cleanEmail,
            phone: userPhone.trim(),
            departmentId: deptObj?.id ?? null,
            departmentName: deptObj?.name || '',
            teamId: teamObj?.id ?? null,
            teamName: teamObj?.name || '',
            designationId: desigObj?.id ?? null,
            designationName: desigObj?.name || '',
          },
          ...users,
        ];
        setUsers(nextUsers);
        persistDemoState({ departments, teams, designations, users: nextUsers });
      }
      setUserName('');
      setUserEmail('');
      setUserPhone('');
      setUserErrors({});
      showToast('User added');
    } catch (err) {
      if (err.message?.toLowerCase().includes('email')) {
        setUserErrors({ email: err.message });
      } else {
        showToast(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  function startEditUser(u) {
    setEditingUserId(u.id);
    setEditUserName(u.fullName || '');
    setEditUserEmail(u.email || '');
    setEditUserPhone(u.phone || '');
  }

  async function handleSaveUser(id) {
    const cleanName = editUserName.trim();
    const cleanEmail = editUserEmail.trim().toLowerCase();
    const phoneErr = validatePhoneClient(editUserPhone);

    if (!cleanName) return showToast('Name is required');
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      return showToast('Enter a valid email address');
    }
    if (users.some((u) => u.id !== id && u.email.toLowerCase() === cleanEmail)) {
      return showToast('A user with this email already exists');
    }
    if (phoneErr) return showToast(phoneErr);

    try {
      if (isApi) {
        await apiRequest(ENDPOINTS.QUESTIONNAIRE.USER(id), {
          method: 'PATCH',
          token: activeToken,
          body: {
            fullName: cleanName,
            email: cleanEmail,
            phone: editUserPhone.trim(),
          },
        });
        await loadQuestionnaire();
      } else {
        const nextUsers = users.map((u) =>
          u.id === id
            ? {
                ...u,
                fullName: cleanName,
                email: cleanEmail,
                phone: editUserPhone.trim(),
              }
            : u
        );
        setUsers(nextUsers);
        persistDemoState({ departments, teams, designations, users: nextUsers });
      }
      setEditingUserId(null);
      showToast('User updated');
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleDeleteUser(u) {
    try {
      if (isApi) {
        await apiRequest(ENDPOINTS.QUESTIONNAIRE.USER(u.id), {
          method: 'DELETE',
          token: activeToken,
        });
        await loadQuestionnaire();
      } else {
        const nextUsers = users.filter((item) => item.id !== u.id);
        setUsers(nextUsers);
        persistDemoState({ departments, teams, designations, users: nextUsers });
      }
      showToast('User deleted');
    } catch (err) {
      showToast(err.message);
    }
  }

  function handleFinish() {
    if (isOnboarding) {
      navigate('/login', { replace: true, state: { finishSetup: true } });
    } else {
      navigate('/app/dashboard');
    }
  }

  const missingStructure =
    departments.length === 0 || teams.length === 0 || designations.length === 0;
  const standaloneProgress = Math.round((standaloneStep / STANDALONE_STEPS.length) * 100);

  const innerContent = (
    <>
      {!isWizard && (
        <>
          <div className="welcome">
            <div>
              <h1>Organization Questionnaire</h1>
              <div className="muted">
                Select {activeOrgName}&apos;s structure, register users, and review.
              </div>
            </div>
            <Pill tone="purple">
              Step {standaloneStep} of {STANDALONE_STEPS.length} ·{' '}
              {(STANDALONE_STEPS[standaloneStep - 1] || STANDALONE_STEPS[0]).label}
            </Pill>
          </div>

          <div className="wizard-progress-track" aria-hidden="true">
            <div className="wizard-progress-fill" style={{ width: `${standaloneProgress}%` }} />
          </div>

          <nav className="q-mini-stepper" aria-label="Questionnaire progress">
            {STANDALONE_STEPS.map((st) => {
              const isActive = st.num === standaloneStep;
              const isDone = st.num < standaloneStep;
              return (
                <button
                  key={st.key}
                  type="button"
                  aria-current={isActive ? 'step' : undefined}
                  className={`wizard-step-btn ${isActive ? 'active' : ''} ${isDone ? 'done' : ''}`}
                  onClick={() => handleStandaloneJump(st.num)}
                >
                  <span className="wizard-step-circle">
                    {isDone ? <Check size={14} /> : st.num}
                  </span>
                  <span>{st.label}</span>
                </button>
              );
            })}
          </nav>
        </>
      )}

      {loading ? (
        <div className="q-single-wrap">
          <div className="q-single-card">
            <div className="empty">Loading organization structure...</div>
          </div>
        </div>
      ) : (
        <div className="q-slide-stage">
          <div
            key={activeTab}
            className={activeSlideDir === 'backward' ? 'q-slide-backward' : 'q-slide-forward'}
          >
            {/* ORGANIZATION STRUCTURE — ONE CARD WITH THREE DROPDOWNS SIMULTANEOUSLY */}
            {activeTab === 'structure' && (
              <div className="q-single-wrap">
                <section className="q-single-card" aria-label="Organization Structure">
                  <div className="q-single-head">
                    <div className="q-single-head-left">
                      <div className="q-single-icon">
                        <Building2 size={22} />
                      </div>
                      <div>
                        <h2 className="q-single-title">Organization Structure</h2>
                        <p className="q-single-subtitle">
                          Select a Department and Designation, and enter a new Team name.
                        </p>
                      </div>
                    </div>
                  </div>

                  {(departments.length === 0 || designations.length === 0) && (
                    <div
                      className="q-empty-list"
                      style={{ marginBottom: 16, textAlign: 'left', padding: '12px 14px' }}
                    >
                      No existing{' '}
                      {[
                        departments.length === 0 ? 'departments' : null,
                        designations.length === 0 ? 'designations' : null,
                      ]
                        .filter(Boolean)
                        .join(' or ')}{' '}
                      found in the database yet.
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="structDept">Department *</label>
                      <select
                        id="structDept"
                        value={structDeptId}
                        onChange={(e) => handleStructDeptChange(e.target.value)}
                        disabled={departments.length === 0}
                      >
                        <option value="">
                          {departments.length === 0
                            ? 'No departments available'
                            : 'Select Department'}
                        </option>
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="structTeam">Team *</label>
                      <input
                        id="structTeam"
                        type="text"
                        value={structTeamName}
                        onChange={(e) => handleStructTeamChange(e.target.value)}
                        placeholder={
                          !structDeptId
                            ? 'Select Department first'
                            : 'Enter team name (e.g. Frontend, Backend)'
                        }
                        disabled={!structDeptId}
                      />
                      {structTeamError && (
                        <span className="error-text">{structTeamError}</span>
                      )}
                      {structTeamSavedMsg && !structTeamError && (
                        <span
                          style={{
                            fontSize: 12,
                            color: 'var(--green-ink)',
                            background: 'var(--green-soft)',
                            borderRadius: 6,
                            padding: '4px 8px',
                            display: 'inline-block',
                          }}
                        >
                          {structTeamSavedMsg}
                        </span>
                      )}
                    </div>

                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="structDesig">Designation *</label>
                      <select
                        id="structDesig"
                        value={structDesigId}
                        onChange={(e) => setStructDesigId(e.target.value)}
                        disabled={designations.length === 0}
                      >
                        <option value="">
                          {designations.length === 0
                            ? 'No designations available'
                            : 'Select Designation'}
                        </option>
                        {designations.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="q-single-nav">
                    {isWizard && onBackFromStructure ? (
                      <button
                        type="button"
                        className="btn secondary"
                        onClick={handleStructureBack}
                      >
                        <ArrowLeft size={15} /> Back
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      className="btn"
                      disabled={!allStructureSelected || submitting}
                      onClick={handleStructureNext}
                    >
                      {submitting ? 'Saving team...' : 'Next'} <ArrowRight size={15} />
                    </button>
                  </div>
                </section>
              </div>
            )}

            {/* STEP 3: USER REGISTRATION — ONE SINGLE CARD (Name, Email, Mobile Number + compact added list) */}
            {activeTab === 'users' && (
              <div className="q-single-wrap">
                <section className="q-single-card" aria-label="User Registration">
                  <div className="q-single-head">
                    <div className="q-single-head-left">
                      <div className="q-single-icon">
                        <UserPlus size={22} />
                      </div>
                      <div>
                        <h2 className="q-single-title">User Registration</h2>
                        <p className="q-single-subtitle">
                          Add one or more users with their name, email, and mobile number.
                        </p>
                      </div>
                    </div>
                    <Pill tone="purple">{users.length} added</Pill>
                  </div>

                  <form onSubmit={handleAddUser} noValidate>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                      <div className="field" style={{ marginBottom: 0 }}>
                        <label htmlFor="qUserName">Name *</label>
                        <input
                          id="qUserName"
                          type="text"
                          value={userName}
                          onChange={(e) => {
                            setUserName(e.target.value);
                            if (userErrors.fullName) {
                              setUserErrors((prev) => ({ ...prev, fullName: '' }));
                            }
                          }}
                          placeholder="Enter full name"
                        />
                        {userErrors.fullName && (
                          <span className="error-text">{userErrors.fullName}</span>
                        )}
                      </div>

                      <div className="field" style={{ marginBottom: 0 }}>
                        <label htmlFor="qUserEmail">Email *</label>
                        <input
                          id="qUserEmail"
                          type="email"
                          value={userEmail}
                          onChange={(e) => {
                            setUserEmail(e.target.value);
                            if (userErrors.email) {
                              setUserErrors((prev) => ({ ...prev, email: '' }));
                            }
                          }}
                          placeholder="user@company.com"
                        />
                        {userErrors.email && (
                          <span className="error-text">{userErrors.email}</span>
                        )}
                      </div>

                      <div className="field" style={{ marginBottom: 0 }}>
                        <label htmlFor="qUserPhone">Mobile Number *</label>
                        <input
                          id="qUserPhone"
                          type="text"
                          value={userPhone}
                          onChange={(e) => {
                            setUserPhone(e.target.value);
                            if (userErrors.phone) {
                              setUserErrors((prev) => ({ ...prev, phone: '' }));
                            }
                          }}
                          placeholder="+91 98765 43210"
                        />
                        {userErrors.phone && (
                          <span className="error-text">{userErrors.phone}</span>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
                      <button type="submit" className="btn" disabled={submitting}>
                        <UserPlus size={15} /> Add User
                      </button>
                    </div>
                  </form>

                  <div
                    style={{
                      marginTop: 22,
                      paddingTop: 18,
                      borderTop: '1px solid var(--line)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 10,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          letterSpacing: '0.5px',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        Added Users
                      </span>
                      <Pill tone="green">{users.length} saved</Pill>
                    </div>

                    <div className="q-list">
                      {users.length ? (
                        users.map((u) => {
                          const isEditing = editingUserId === u.id;
                          return (
                            <div
                              key={u.id}
                              className={`q-list-item ${isEditing ? 'editing' : ''}`}
                            >
                              {isEditing ? (
                                <>
                                  <input
                                    type="text"
                                    className="q-edit-input"
                                    value={editUserName}
                                    onChange={(e) => setEditUserName(e.target.value)}
                                    aria-label="Edit user name"
                                    placeholder="Name"
                                  />
                                  <input
                                    type="email"
                                    className="q-edit-input"
                                    value={editUserEmail}
                                    onChange={(e) => setEditUserEmail(e.target.value)}
                                    aria-label="Edit user email"
                                    placeholder="Email"
                                  />
                                  <input
                                    type="text"
                                    className="q-edit-input"
                                    value={editUserPhone}
                                    onChange={(e) => setEditUserPhone(e.target.value)}
                                    aria-label="Edit user mobile number"
                                    placeholder="Mobile Number"
                                  />
                                  <div className="q-form-actions">
                                    <button
                                      type="button"
                                      className="btn small secondary"
                                      onClick={() => setEditingUserId(null)}
                                    >
                                      <X size={13} /> Cancel
                                    </button>
                                    <button
                                      type="button"
                                      className="btn small soft"
                                      onClick={() => handleSaveUser(u.id)}
                                    >
                                      <Check size={13} /> Save
                                    </button>
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="q-item-main">
                                    <div className="q-item-name">{u.fullName}</div>
                                    <div className="q-item-meta">
                                      <span>{u.email}</span>
                                      <span>·</span>
                                      <span>{u.phone || '—'}</span>
                                    </div>
                                  </div>
                                  <div className="q-item-actions">
                                    <button
                                      type="button"
                                      className="q-icon-btn"
                                      aria-label={`Edit ${u.fullName}`}
                                      title="Edit"
                                      onClick={() => startEditUser(u)}
                                    >
                                      <Pencil size={13} />
                                    </button>
                                    <button
                                      type="button"
                                      className="q-icon-btn danger"
                                      aria-label={`Delete ${u.fullName}`}
                                      title="Delete"
                                      onClick={() => handleDeleteUser(u)}
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  </div>
                                </>
                              )}
                            </div>
                          );
                        })
                      ) : (
                        <div className="q-empty-list">
                          No users added yet. Fill the fields above and click <b>Add User</b>.
                        </div>
                      )}
                    </div>
                  </div>
                </section>
              </div>
            )}

            {/* REVIEW & FINISH */}
            {activeTab === 'review' && (
              <div>
                <div className="wizard-complete-banner">
                  <div className="wizard-complete-icon">
                    <CheckCircle2 size={22} />
                  </div>
                  <div>
                    <h2 style={{ margin: '0 0 2px', fontSize: 18 }}>
                      Registration complete — review your setup
                    </h2>
                    <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                      Review your organization details below, go back to edit any step, or click{' '}
                      <b>Finish</b> to proceed to Sign in.
                    </p>
                  </div>
                </div>

                <div className="wizard-review-grid">
                  <div className="wizard-review-card">
                    <h4>
                      <span>Organization &amp; Admin</span>
                      <Pill tone="purple">Step 1</Pill>
                    </h4>
                    <div style={{ fontSize: 13, lineHeight: 1.7 }}>
                      <div>
                        <b>Organization:</b> {activeOrgName}
                      </div>
                      {setupSession?.teamSize && (
                        <div>
                          <b>Team size:</b> {setupSession.teamSize}
                        </div>
                      )}
                      {setupSession?.fullName && (
                        <div>
                          <b>Administrator:</b> {setupSession.fullName}
                        </div>
                      )}
                      {setupSession?.email && (
                        <div>
                          <b>Admin email:</b> {setupSession.email}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="wizard-review-card">
                    <h4>
                      <span>Selected Structure</span>
                      <Pill tone="blue">Step 2</Pill>
                    </h4>
                    <div style={{ fontSize: 13, lineHeight: 1.7 }}>
                      <div>
                        <b>Department:</b> {selectedDeptObj?.name || '—'}
                      </div>
                      <div>
                        <b>Team:</b> {selectedTeamObj?.name || '—'}
                      </div>
                      <div>
                        <b>Designation:</b> {selectedDesigObj?.name || '—'}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="q-card">
                  <div className="q-card-head">
                    <div className="q-card-title-group">
                      <div className="q-card-icon">
                        <Users size={18} />
                      </div>
                      <div>
                        <h2 className="q-card-title">Registered Users</h2>
                        <div className="q-card-sub">Summary of users added in Step 3.</div>
                      </div>
                    </div>
                    <Pill tone="green">{users.length} saved</Pill>
                  </div>
                  <DataTable
                    headers={['Name', 'Email', 'Mobile Number', 'Department', 'Team', 'Designation']}
                  >
                    {users.length ? (
                      users.map((u) => (
                        <tr key={u.id}>
                          <td>
                            <b>{u.fullName}</b>
                          </td>
                          <td>{u.email}</td>
                          <td>{u.phone || '—'}</td>
                          <td>
                            <Pill tone="blue">{u.departmentName || '—'}</Pill>
                          </td>
                          <td>{u.teamName || '—'}</td>
                          <td>{u.designationName || '—'}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="muted">
                          No users registered yet.
                        </td>
                      </tr>
                    )}
                  </DataTable>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {!isWizard && stepError && (
        <div className="q-step-error-banner" role="alert">
          {stepError}
        </div>
      )}

      {!isWizard && standaloneStep !== 1 && (
        <div className="wizard-footer">
          <button
            type="button"
            className="btn secondary"
            disabled={standaloneStep === 1}
            onClick={handleStandaloneBack}
          >
            <ArrowLeft size={15} /> Back
          </button>

          {standaloneStep < 3 ? (
            <button type="button" className="btn" onClick={handleStandaloneNext}>
              Continue to {STANDALONE_STEPS[standaloneStep].label} <ArrowRight size={15} />
            </button>
          ) : (
            <button type="button" className="btn" onClick={handleFinish}>
              {isOnboarding ? 'Finish' : 'Back to Dashboard'} <ArrowRight size={15} />
            </button>
          )}
        </div>
      )}
    </>
  );

  if (isWizard) {
    return innerContent;
  }

  if (isOnboarding) {
    return (
      <div className="landing zyra-lavender-theme">
        <header className="landing-nav">
          <div className="landing-nav-inner">
            <BrandLogo label={activeOrgName} />
            <Pill tone="purple">Organization Questionnaire</Pill>
          </div>
        </header>
        <main className="content">{innerContent}</main>
      </div>
    );
  }

  return <div className="zyra-lavender-theme">{innerContent}</div>;
}
