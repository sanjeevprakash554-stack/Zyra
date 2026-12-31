import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  UserCog,
} from 'lucide-react';
import { LANDING_SEED } from '../../seed/landing.seed';
import { useAuth } from '../../context/AuthContext';
import BrandLogo from '../../components/ui/BrandLogo';
import Pill from '../../components/ui/Pill';
import QuestionnairePage from './QuestionnairePage';
import '../../theme/zyra-scoped-theme.css';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const WIZARD_STEP_KEY = 'zyra_signup_wizard_step';

const WIZARD_STEPS = [
  { num: 1, key: 'org', label: 'Create Org' },
  { num: 2, key: 'structure', label: 'Organization Structure' },
  { num: 3, key: 'users', label: 'User Registration' },
  { num: 4, key: 'review', label: 'Finish' },
];

function readInitialStep(hasSetupSession) {
  if (!hasSetupSession) return 1;
  try {
    const saved = Number(sessionStorage.getItem(WIZARD_STEP_KEY));
    if (Number.isInteger(saved) && saved >= 1 && saved <= 4) return saved;
  } catch {
    /* ignore storage errors */
  }
  return 2;
}

export default function SignupPage() {
  const { pendingOrg, setupSession, startOrganizationSetup, completeOrgSignup } = useAuth();
  const navigate = useNavigate();

  const hasOrgCreated = Boolean(setupSession?.organizationName);
  const [step, setStep] = useState(() => readInitialStep(hasOrgCreated));
  const [slideDir, setSlideDir] = useState('forward');
  const [stepError, setStepError] = useState('');
  const [qCounts, setQCounts] = useState({
    departments: 0,
    teams: 0,
    designations: 0,
    users: 0,
  });

  const [orgName, setOrgName] = useState(
    setupSession?.organizationName || pendingOrg?.orgName || ''
  );
  const [teamSize, setTeamSize] = useState(
    setupSession?.teamSize || pendingOrg?.teamSize || LANDING_SEED.orgSetup.teamSizes[0]
  );
  const [fullName, setFullName] = useState(
    setupSession?.fullName || pendingOrg?.fullName || ''
  );
  const [email, setEmail] = useState(setupSession?.email || pendingOrg?.email || '');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  /* Persist active wizard step so browser refresh keeps current step */
  useEffect(() => {
    try {
      sessionStorage.setItem(WIZARD_STEP_KEY, String(step));
    } catch {
      /* ignore storage errors */
    }
  }, [step]);

  /* Keep Step 1 draft info persisted (never password) across refreshes */
  useEffect(() => {
    if (!hasOrgCreated && orgName.trim()) {
      startOrganizationSetup({
        orgName: orgName.trim(),
        teamSize,
        industry: LANDING_SEED.orgSetup.industries[0],
        fullName,
        email,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgName, teamSize, fullName, email]);

  /* If setup session disappeared (e.g. finished), return cleanly to Step 1 */
  useEffect(() => {
    if (!hasOrgCreated && step > 1) {
      setStep(1);
    }
  }, [hasOrgCreated, step]);

  const currentStepMeta = WIZARD_STEPS[step - 1] || WIZARD_STEPS[0];

  function validateWizardStep(currentStep) {
    if (currentStep === 2) {
      const missing = [
        qCounts.departments === 0 ? 'Department' : null,
        qCounts.teams === 0 ? 'Team' : null,
        qCounts.designations === 0 ? 'Designation' : null,
      ].filter(Boolean);
      if (missing.length > 0) {
        return `Add at least one ${missing.join(', ')} before continuing to User Registration.`;
      }
    }
    if (currentStep === 3 && qCounts.users === 0) {
      return 'Register at least one user before continuing to Review & Finish.';
    }
    return '';
  }

  function goToStep(nextStep) {
    if (nextStep < 1 || nextStep > 4) return;
    if (nextStep > 1 && !hasOrgCreated) return;
    if (nextStep > step) {
      for (let s = step; s < nextStep; s += 1) {
        const err = validateWizardStep(s);
        if (err) {
          setStepError(err);
          return;
        }
      }
    }
    setFormError('');
    setStepError('');
    setSlideDir(nextStep >= step ? 'forward' : 'backward');
    setStep(nextStep);
  }

  /* Clear step error once the user adds the required item(s) */
  useEffect(() => {
    if (!stepError) return;
    if (
      step === 2 &&
      qCounts.departments > 0 &&
      qCounts.teams > 0 &&
      qCounts.designations > 0
    ) {
      setStepError('');
    } else if (step === 3 && qCounts.users > 0) {
      setStepError('');
    }
  }, [qCounts, step, stepError]);

  async function handleStep1Submit(e) {
    e.preventDefault();
    if (hasOrgCreated) {
      setStep(2);
      return;
    }

    const cleanOrg = orgName.trim();
    const cleanName = fullName.trim();
    const cleanEmail = email.trim();

    if (!cleanOrg) {
      setFormError('Organization name is required');
      return;
    }
    if (!cleanName) {
      setFormError('Administrator full name is required');
      return;
    }
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      setFormError('Enter a valid work email address');
      return;
    }
    if (!password || password.length < 6) {
      setFormError('Password must be at least 6 characters');
      return;
    }

    setFormError('');
    setSubmitting(true);
    try {
      const res = await completeOrgSignup({
        orgName: cleanOrg,
        fullName: cleanName,
        email: cleanEmail,
        password,
      });
      if (res?.ok) {
        setPassword('');
        setStep(2);
      } else if (res?.error) {
        setFormError(res.error);
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleFinishWizard() {
    navigate('/login', { replace: true, state: { finishSetup: true } });
  }

  function handleNavigateSection(sectionKey) {
    const match = WIZARD_STEPS.find((s) => s.key === sectionKey);
    if (match) goToStep(match.num);
  }

  return (
    <section className="wizard-screen zyra-lavender-theme">
      <div className="wizard-card">
        <div className="wizard-head" style={{ marginBottom: 20 }}>
          <BrandLogo label={hasOrgCreated ? setupSession.organizationName : LANDING_SEED.brandName} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Pill tone="purple">
              Step {step} of {WIZARD_STEPS.length} · {currentStepMeta.label}
            </Pill>
            {hasOrgCreated && <Pill tone="green">Org Saved</Pill>}
          </div>
        </div>

        {/* STEP 1: CREATE ORGANIZATION */}
        {step === 1 && (
          <div className="q-slide-stage">
          <form
            onSubmit={handleStep1Submit}
            noValidate
            className={slideDir === 'backward' ? 'q-slide-backward' : 'q-slide-forward'}
          >
            <div style={{ marginBottom: 18 }}>
              <h1 style={{ margin: '0 0 4px', fontSize: 22 }}>Create Organization</h1>
              <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                {hasOrgCreated
                  ? 'Your organization and administrator account are saved. Continue to configure departments, teams, designations, and users.'
                  : 'Register your company and administrator account to start setup.'}
              </p>
            </div>

            {hasOrgCreated ? (
              <div className="wizard-review-grid">
                <div className="wizard-review-card">
                  <h4>
                    <span>Organization details</span>
                    <Pill tone="green">
                      <CheckCircle2 size={12} style={{ marginRight: 4 }} /> Saved
                    </Pill>
                  </h4>
                  <div style={{ fontSize: 14, lineHeight: 1.7 }}>
                    <div>
                      <b>Organization:</b> {setupSession.organizationName}
                    </div>
                    <div>
                      <b>Team size:</b> {setupSession.teamSize || teamSize}
                    </div>
                  </div>
                </div>
                <div className="wizard-review-card">
                  <h4>
                    <span>Administrator account</span>
                    <Pill tone="purple">Admin</Pill>
                  </h4>
                  <div style={{ fontSize: 14, lineHeight: 1.7 }}>
                    <div>
                      <b>Name:</b> {setupSession.fullName}
                    </div>
                    <div>
                      <b>Email:</b> {setupSession.email}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="wizard-section-box">
                  <div className="wizard-section-title">
                    <Building2 size={14} /> Organization details
                  </div>
                  <div className="grid two">
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="signupOrgName">Organization name *</label>
                      <input
                        id="signupOrgName"
                        value={orgName}
                        onChange={(e) => {
                          setOrgName(e.target.value);
                          if (formError) setFormError('');
                        }}
                        placeholder="e.g. Zyra Technologies"
                      />
                    </div>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="signupTeamSize">Team size</label>
                      <select
                        id="signupTeamSize"
                        value={teamSize}
                        onChange={(e) => setTeamSize(e.target.value)}
                      >
                        {LANDING_SEED.orgSetup.teamSizes.map((size) => (
                          <option key={size} value={size}>
                            {size}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="wizard-section-box">
                  <div className="wizard-section-title">
                    <UserCog size={14} /> Administrator details
                  </div>
                  <div className="grid three">
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="signupName">Full name *</label>
                      <input
                        id="signupName"
                        value={fullName}
                        onChange={(e) => {
                          setFullName(e.target.value);
                          if (formError) setFormError('');
                        }}
                        placeholder="e.g. Sanjeev Prakash"
                      />
                    </div>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="signupEmail">Work email *</label>
                      <input
                        id="signupEmail"
                        type="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (formError) setFormError('');
                        }}
                        placeholder="you@company.com"
                      />
                    </div>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="signupPassword">Create password *</label>
                      <input
                        id="signupPassword"
                        type="password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (formError) setFormError('');
                        }}
                        placeholder="At least 6 characters"
                      />
                    </div>
                  </div>
                </div>

                {formError && (
                  <div style={{ marginTop: 8 }}>
                    <span className="error-text">{formError}</span>
                  </div>
                )}
              </>
            )}

            <div className="wizard-footer">
              <Link to="/" className="btn secondary">
                <ArrowLeft size={15} /> Back to Home
              </Link>
              <button className="btn" type="submit" disabled={submitting}>
                {hasOrgCreated
                  ? 'Continue to Organization Structure'
                  : submitting
                    ? 'Saving...'
                    : 'Continue to Organization Structure'}{' '}
                <ArrowRight size={15} />
              </button>
            </div>
          </form>
          </div>
        )}

        {/* STEPS 2–4: SLIDING QUESTIONNAIRE WIZARD + REVIEW */}
        {step >= 2 && step <= 4 && (
          <div>
            <QuestionnairePage
              mode="onboarding"
              wizardSection={currentStepMeta.key}
              slideDirection={slideDir}
              onNavigateSection={handleNavigateSection}
              onCountsChange={setQCounts}
              onBackFromStructure={() => goToStep(1)}
              onStructureComplete={() => goToStep(3)}
            />

            {step !== 2 && stepError && (
              <div className="q-step-error-banner" role="alert">
                {stepError}
              </div>
            )}

            {step !== 2 && (
              <div className="wizard-footer">
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => goToStep(step - 1)}
                >
                  <ArrowLeft size={15} /> Back
                </button>

                {step < 4 ? (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => goToStep(step + 1)}
                  >
                    Continue to {WIZARD_STEPS[step].label} <ArrowRight size={15} />
                  </button>
                ) : (
                  <button type="button" className="btn" onClick={handleFinishWizard}>
                    Finish <ArrowRight size={15} />
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        <p className="muted" style={{ textAlign: 'center', fontSize: 13, margin: '18px 0 0' }}>
          {LANDING_SEED.authLabels.signInPrompt}{' '}
          <Link to="/login" className="link-btn">
            {LANDING_SEED.authLabels.signInLabel}
          </Link>
        </p>
      </div>
    </section>
  );
}
