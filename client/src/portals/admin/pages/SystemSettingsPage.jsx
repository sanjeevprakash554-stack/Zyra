import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Lock,
  RotateCcw,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { ENV } from '../../../config/env';
import { ENDPOINTS } from '../../../config/endpoints';
import { apiRequest } from '../../../services/apiClient';
import {
  DEFAULT_ANNUAL_LEAVE_QUOTA,
  INDUSTRY_OPTIONS,
  INITIAL_SYSTEM_SETTINGS,
  SESSION_TIMEOUT_OPTIONS,
  TEAM_SIZE_OPTIONS,
  TIMEZONE_OPTIONS,
  WEEKDAY_OPTIONS,
} from '../../../seed/admin.seed';
import { useToast } from '../../../context/ToastContext';
import Pill from '../../../components/ui/Pill';
import AdminPageHeader from '../components/AdminPageHeader';
import ConfirmModal from '../components/ConfirmModal';
import EmptyState from '../components/EmptyState';
import { useAdminStore } from '../services/adminStore';

const SETTINGS_TABS = [
  { key: 'org', label: 'Organisation profile', icon: Building2 },
  { key: 'attendance', label: 'Work & attendance rules', icon: Clock },
  { key: 'leave', label: 'Leave policy defaults', icon: CalendarClock },
  { key: 'payroll', label: 'Payroll & notifications', icon: Bell },
  { key: 'security', label: 'Security & environment', icon: ShieldCheck },
];

const FIELD_TO_TAB = {
  organizationName: 'org',
  industry: 'org',
  teamSize: 'org',
  supportEmail: 'org',
  address: 'org',
  timezone: 'org',
  workingDaysPerMonth: 'attendance',
  workingHoursPerDay: 'attendance',
  shiftStart: 'attendance',
  shiftEnd: 'attendance',
  lateGraceMinutes: 'attendance',
  weeklyOffDays: 'attendance',
  casualLeaveQuota: 'leave',
  medicalLeaveQuota: 'leave',
  annualLeaveQuota: 'leave',
  leaveApprovalRequired: 'leave',
  payCycleDay: 'payroll',
  sessionTimeoutMinutes: 'security',
};

function ToggleRow({ title, description, checked, onToggle, locked = false, disabled = false }) {
  const isDisabled = locked || disabled;
  return (
    <div className="admin-setting-row">
      <div className="admin-setting-row-main">
        <b>
          {title}{' '}
          {locked && (
            <Pill tone="green">
              <Lock size={11} style={{ marginRight: 4 }} />
              Locked ON
            </Pill>
          )}
        </b>
        <small>{description}</small>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        disabled={isDisabled}
        className={`admin-switch ${checked ? 'on' : ''} ${locked ? 'locked' : ''}`}
        onClick={() => {
          if (!isDisabled && onToggle) onToggle(!checked);
        }}
      >
        <span className="admin-switch-thumb" />
      </button>
    </div>
  );
}

function summarizeChanges(prev, next) {
  const labels = {
    organizationName: 'Organisation name',
    industry: 'Industry',
    teamSize: 'Team size',
    supportEmail: 'Support email',
    address: 'Address',
    timezone: 'Timezone',
    workingDaysPerMonth: 'Working days/month',
    workingHoursPerDay: 'Working hours/day',
    shiftStart: 'Shift start',
    shiftEnd: 'Shift end',
    lateGraceMinutes: 'Grace period',
    weeklyOffDays: 'Weekly off days',
    casualLeaveQuota: 'Casual leave quota',
    medicalLeaveQuota: 'Medical leave quota',
    annualLeaveQuota: 'Annual leave quota',
    leaveApprovalRequired: 'Leave approval requirement',
    payCycleDay: 'Pay cycle day',
    reimbursementApprovalRequired: 'Reimbursement approval',
    announcementNotifications: 'Announcement notifications',
    payrollNotifications: 'Payroll notifications',
    leaveDecisionNotifications: 'Leave decision notifications',
    sessionTimeoutMinutes: 'Session timeout',
  };

  const changed = Object.keys(labels).filter((key) => {
    const a = Array.isArray(prev[key]) ? prev[key].join(',') : prev[key];
    const b = Array.isArray(next[key]) ? next[key].join(',') : next[key];
    return String(a) !== String(b);
  });

  if (!changed.length) return 'Reviewed settings (no values changed)';
  return `Updated: ${changed.slice(0, 4).map((k) => labels[k]).join(', ')}${changed.length > 4 ? ` (+${changed.length - 4} more)` : ''}`;
}

export default function SystemSettingsPage() {
  const {
    dataMode,
    systemSettings,
    settingsLoading,
    settingsError,
    settingsPermissions,
    refreshSystemSettings,
    saveSystemSettings,
    resetSystemSettings,
  } = useAdminStore();
  const { showToast } = useToast();
  const isApi = dataMode === 'api';
  const canEdit = !isApi || Boolean(settingsPermissions?.edit);
  const persistenceLabel = isApi ? 'API / Database' : 'Session only';
  const persistenceTone = isApi ? 'green' : 'orange';

  const [activeTab, setActiveTab] = useState('org');
  const [draft, setDraft] = useState(() => ({ ...systemSettings }));
  const [errors, setErrors] = useState({});
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [healthStatus, setHealthStatus] = useState('Not checked');
  const [checkingHealth, setCheckingHealth] = useState(false);

  useEffect(() => {
    if (isApi) {
      refreshSystemSettings();
    }
  }, [isApi, refreshSystemSettings]);

  useEffect(() => {
    setDraft({ ...systemSettings });
  }, [systemSettings]);

  const isDirty = useMemo(() => {
    return Object.keys(INITIAL_SYSTEM_SETTINGS).some((k) => {
      if (k === 'mandatoryAttendanceAudit' || k === 'currency') return false;
      const a = Array.isArray(draft[k]) ? draft[k].join(',') : draft[k];
      const b = Array.isArray(systemSettings[k]) ? systemSettings[k].join(',') : systemSettings[k];
      return String(a) !== String(b);
    });
  }, [draft, systemSettings]);

  useEffect(() => {
    if (!isDirty) return undefined;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const isAccessDenied =
    isApi && Boolean(settingsError) && /forbidden|permission|unauthorized|denied/i.test(settingsError);

  const lastSavedLabel = systemSettings.updatedAt
    ? `${new Date(systemSettings.updatedAt).toLocaleString('en-IN')}${systemSettings.updatedByName ? ` by ${systemSettings.updatedByName}` : ''}`
    : '';

  const totalLeaveQuota =
    (Number(draft.casualLeaveQuota) || 0) +
    (Number(draft.medicalLeaveQuota) || 0) +
    (Number(draft.annualLeaveQuota) || 0);

  function updateField(field, value) {
    setDraft((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  }

  function toggleOffDay(day) {
    setDraft((prev) => {
      const exists = prev.weeklyOffDays.includes(day);
      const next = exists
        ? prev.weeklyOffDays.filter((d) => d !== day)
        : [...prev.weeklyOffDays, day];
      return { ...prev, weeklyOffDays: next };
    });
    if (errors.weeklyOffDays) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next.weeklyOffDays;
        return next;
      });
    }
  }

  function validate() {
    const next = {};

    if (!String(draft.organizationName || '').trim() || draft.organizationName.trim().length < 2) {
      next.organizationName = 'Organisation name must be at least 2 characters.';
    }
    if (!String(draft.supportEmail || '').trim()) {
      next.supportEmail = 'Support email is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.supportEmail.trim())) {
      next.supportEmail = 'Enter a valid support email address.';
    }

    const workDays = Number(draft.workingDaysPerMonth);
    if (Number.isNaN(workDays) || workDays < 1 || workDays > 31) {
      next.workingDaysPerMonth = 'Working days per month must be between 1 and 31.';
    }

    const workHours = Number(draft.workingHoursPerDay);
    if (Number.isNaN(workHours) || workHours < 1 || workHours > 16) {
      next.workingHoursPerDay = 'Working hours per day must be between 1 and 16.';
    }

    if (!draft.shiftStart || !draft.shiftEnd) {
      next.shiftEnd = 'Both shift start and end times are required.';
    } else if (draft.shiftEnd <= draft.shiftStart) {
      next.shiftEnd = 'Shift end time must be later than shift start time.';
    }

    const grace = Number(draft.lateGraceMinutes);
    if (Number.isNaN(grace) || grace < 0 || grace > 120) {
      next.lateGraceMinutes = 'Grace period must be between 0 and 120 minutes.';
    }

    if (!Array.isArray(draft.weeklyOffDays) || draft.weeklyOffDays.length === 0) {
      next.weeklyOffDays = 'Select at least one weekly off day.';
    }

    ['casualLeaveQuota', 'medicalLeaveQuota', 'annualLeaveQuota'].forEach((field) => {
      const val = Number(draft[field]);
      if (draft[field] === '' || Number.isNaN(val) || val < 0 || val > 365) {
        next[field] = 'Enter a valid quota between 0 and 365 days.';
      }
    });

    const payDay = Number(draft.payCycleDay);
    if (Number.isNaN(payDay) || payDay < 1 || payDay > 31) {
      next.payCycleDay = 'Pay cycle day must be between 1 and 31.';
    }

    setErrors(next);
    const errorKeys = Object.keys(next);
    if (errorKeys.length > 0) {
      const targetTab = FIELD_TO_TAB[errorKeys[0]];
      if (targetTab) setActiveTab(targetTab);
      showToast('Please fix validation errors before saving settings');
      return false;
    }
    return true;
  }

  function handleDiscardChanges() {
    setDraft({ ...systemSettings });
    setErrors({});
    showToast('Unsaved changes discarded');
  }

  function handleSaveClick() {
    if (!validate()) return;
    setConfirmSaveOpen(true);
  }

  async function handleConfirmSave() {
    const payload = {
      ...draft,
      organizationName: draft.organizationName.trim(),
      supportEmail: draft.supportEmail.trim().toLowerCase(),
      address: String(draft.address || '').trim(),
      currency: 'INR',
      workingDaysPerMonth: Number(draft.workingDaysPerMonth),
      workingHoursPerDay: Number(draft.workingHoursPerDay),
      lateGraceMinutes: Number(draft.lateGraceMinutes),
      casualLeaveQuota: Number(draft.casualLeaveQuota),
      medicalLeaveQuota: Number(draft.medicalLeaveQuota),
      annualLeaveQuota: Number(draft.annualLeaveQuota),
      leaveApprovalRequired: draft.leaveApprovalRequired !== false,
      payCycleDay: Number(draft.payCycleDay),
      sessionTimeoutMinutes: Number(draft.sessionTimeoutMinutes),
      mandatoryAttendanceAudit: true,
    };
    const summary = summarizeChanges(systemSettings, payload);
    setSaving(true);
    try {
      const saved = await saveSystemSettings(payload, summary);
      setDraft({ ...saved });
      setConfirmSaveOpen(false);
    } catch (err) {
      showToast(err.message || 'Could not save system settings');
      setConfirmSaveOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmReset() {
    setSaving(true);
    try {
      const defaults = await resetSystemSettings();
      setDraft({ ...defaults });
      setErrors({});
      setConfirmResetOpen(false);
    } catch (err) {
      showToast(err.message || 'Could not reset system settings');
      setConfirmResetOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleCheckApiHealth() {
    if (dataMode !== 'api') {
      setHealthStatus('Demo mode active (backend check skipped)');
      return;
    }
    setCheckingHealth(true);
    try {
      const res = await apiRequest(ENDPOINTS.HEALTH);
      setHealthStatus(res?.status === 'ok' ? 'Connected (API healthy)' : 'Unexpected response');
    } catch {
      setHealthStatus('Unreachable (check backend server)');
    } finally {
      setCheckingHealth(false);
    }
  }

  return (
    <div className="admin-page">
      <AdminPageHeader
        title="System settings"
        subtitle="Centralize organisation profile, work rules, leave policy defaults, notifications, and security indicators"
        badge={persistenceLabel}
        badgeTone={persistenceTone}
        actions={
          canEdit ? (
            <>
              {isDirty && (
                <button
                  type="button"
                  className="btn secondary"
                  onClick={handleDiscardChanges}
                  disabled={saving || settingsLoading}
                >
                  Discard changes
                </button>
              )}
              <button
                type="button"
                className="btn secondary"
                onClick={() => setConfirmResetOpen(true)}
                disabled={saving || settingsLoading}
              >
                <RotateCcw size={15} />
                Reset to defaults
              </button>
              <button
                type="button"
                className="btn"
                onClick={handleSaveClick}
                disabled={!isDirty || saving || settingsLoading}
              >
                <Save size={15} />
                {saving ? 'Saving…' : 'Save changes'}
              </button>
            </>
          ) : (
            <Pill tone="blue">Read-only access</Pill>
          )
        }
      />

      {isApi && settingsError && !isAccessDenied && (
        <p className="error-text" style={{ marginBottom: 12 }}>
          {settingsError}
        </p>
      )}
      {isApi && settingsLoading && (
        <p className="muted" style={{ marginBottom: 12 }}>
          Loading persisted settings from PostgreSQL…
        </p>
      )}
      {isApi && lastSavedLabel && !settingsLoading && (
        <p className="muted" style={{ marginBottom: 10, fontSize: 12 }}>
          Last saved: <b>{lastSavedLabel}</b>
          {isDirty && (
            <>
              {' '}· <span className="warn-text">Unsaved changes</span>
            </>
          )}
        </p>
      )}

      {isAccessDenied ? (
        <section className="card">
          <EmptyState
            icon={<Lock size={20} />}
            title="Access restricted"
            description={settingsError}
            action={
              <button
                type="button"
                className="btn secondary small"
                onClick={() => refreshSystemSettings()}
              >
                Retry
              </button>
            }
          />
        </section>
      ) : (
      <section className="card">
        <div className="admin-tabs" role="tablist" aria-label="System settings sections">
          {SETTINGS_TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.key}
                className={`admin-tab-btn ${activeTab === tab.key ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.key)}
              >
                <Icon size={14} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab 1: Organisation Profile */}
        {activeTab === 'org' && (
          <div>
            <div className="admin-form-section-title">Organisation details</div>
            <div className="admin-form-grid">
              <div className="field">
                <label htmlFor="setOrgName">Organisation name *</label>
                <input
                  id="setOrgName"
                  disabled={!canEdit || saving}
                  value={draft.organizationName}
                  onChange={(e) => updateField('organizationName', e.target.value)}
                  className={errors.organizationName ? 'admin-input-error' : ''}
                />
                {errors.organizationName && (
                  <span className="error-text">{errors.organizationName}</span>
                )}
              </div>

              <div className="field">
                <label htmlFor="setIndustry">Industry</label>
                <select
                  id="setIndustry"
                  disabled={!canEdit || saving}
                  value={draft.industry}
                  onChange={(e) => updateField('industry', e.target.value)}
                >
                  {INDUSTRY_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="setTeamSize">Team size</label>
                <select
                  id="setTeamSize"
                  disabled={!canEdit || saving}
                  value={draft.teamSize}
                  onChange={(e) => updateField('teamSize', e.target.value)}
                >
                  {TEAM_SIZE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="setSupportEmail">Support email *</label>
                <input
                  id="setSupportEmail"
                  type="email"
                  disabled={!canEdit || saving}
                  value={draft.supportEmail}
                  onChange={(e) => updateField('supportEmail', e.target.value)}
                  className={errors.supportEmail ? 'admin-input-error' : ''}
                />
                {errors.supportEmail && (
                  <span className="error-text">{errors.supportEmail}</span>
                )}
              </div>

              <div className="field admin-form-span-2">
                <label htmlFor="setAddress">Organisation address</label>
                <input
                  id="setAddress"
                  disabled={!canEdit || saving}
                  value={draft.address}
                  onChange={(e) => updateField('address', e.target.value)}
                  placeholder="City, State, Country"
                />
              </div>

              <div className="field">
                <label htmlFor="setTimezone">Timezone</label>
                <select
                  id="setTimezone"
                  disabled={!canEdit || saving}
                  value={draft.timezone}
                  onChange={(e) => updateField('timezone', e.target.value)}
                >
                  {TIMEZONE_OPTIONS.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="setCurrency">Default currency</label>
                <input id="setCurrency" value={draft.currency} readOnly disabled />
                <span className="muted" style={{ fontSize: 11 }}>
                  Locked to INR to stay aligned with payroll formatting utilities.
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Work & Attendance Rules */}
        {activeTab === 'attendance' && (
          <div>
            <div className="admin-form-section-title">Work schedule defaults</div>
            <div className="admin-form-grid">
              <div className="field">
                <label htmlFor="setWorkDays">Working days per month (1–31)</label>
                <input
                  id="setWorkDays"
                  type="number"
                  min="1"
                  max="31"
                  disabled={!canEdit || saving}
                  value={draft.workingDaysPerMonth}
                  onChange={(e) => updateField('workingDaysPerMonth', e.target.value)}
                  className={errors.workingDaysPerMonth ? 'admin-input-error' : ''}
                />
                <span className="muted" style={{ fontSize: 11 }}>
                  App env default: {ENV.WORKING_DAYS_PER_MONTH} days. Saving here does not alter
                  backend payroll calculation constants.
                </span>
                {errors.workingDaysPerMonth && (
                  <span className="error-text">{errors.workingDaysPerMonth}</span>
                )}
              </div>

              <div className="field">
                <label htmlFor="setWorkHours">Working hours per day (1–16)</label>
                <input
                  id="setWorkHours"
                  type="number"
                  min="1"
                  max="16"
                  disabled={!canEdit || saving}
                  value={draft.workingHoursPerDay}
                  onChange={(e) => updateField('workingHoursPerDay', e.target.value)}
                  className={errors.workingHoursPerDay ? 'admin-input-error' : ''}
                />
                {errors.workingHoursPerDay && (
                  <span className="error-text">{errors.workingHoursPerDay}</span>
                )}
              </div>

              <div className="field">
                <label htmlFor="setShiftStart">Shift start time</label>
                <input
                  id="setShiftStart"
                  type="time"
                  disabled={!canEdit || saving}
                  value={draft.shiftStart}
                  onChange={(e) => updateField('shiftStart', e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="setShiftEnd">Shift end time</label>
                <input
                  id="setShiftEnd"
                  type="time"
                  disabled={!canEdit || saving}
                  value={draft.shiftEnd}
                  onChange={(e) => updateField('shiftEnd', e.target.value)}
                  className={errors.shiftEnd ? 'admin-input-error' : ''}
                />
                {errors.shiftEnd && <span className="error-text">{errors.shiftEnd}</span>}
              </div>

              <div className="field">
                <label htmlFor="setGrace">Late arrival grace period (minutes)</label>
                <input
                  id="setGrace"
                  type="number"
                  min="0"
                  max="120"
                  disabled={!canEdit || saving}
                  value={draft.lateGraceMinutes}
                  onChange={(e) => updateField('lateGraceMinutes', e.target.value)}
                  className={errors.lateGraceMinutes ? 'admin-input-error' : ''}
                />
                <span className="muted" style={{ fontSize: 11 }}>
                  Check-ins within this window after shift start are treated as on time.
                </span>
                {errors.lateGraceMinutes && (
                  <span className="error-text">{errors.lateGraceMinutes}</span>
                )}
              </div>
            </div>

            <div className="field" style={{ marginTop: 6 }}>
              <label>Weekly off days *</label>
              <div className="admin-days-grid">
                {WEEKDAY_OPTIONS.map((day) => {
                  const selected = draft.weeklyOffDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      disabled={!canEdit || saving}
                      className={`admin-day-chip ${selected ? 'selected' : ''}`}
                      onClick={() => toggleOffDay(day)}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
              {errors.weeklyOffDays && (
                <span className="error-text">{errors.weeklyOffDays}</span>
              )}
            </div>
          </div>
        )}

        {/* Tab 3: Leave Policy Defaults */}
        {activeTab === 'leave' && (
          <div>
            <div className="admin-leave-meta-box">
              <div className="admin-detail-row">
                <span>Source default (DEFAULT_ANNUAL_LEAVE_QUOTA)</span>
                <b>
                  {DEFAULT_ANNUAL_LEAVE_QUOTA.total} days/year ({DEFAULT_ANNUAL_LEAVE_QUOTA.Casual} Casual ·{' '}
                  {DEFAULT_ANNUAL_LEAVE_QUOTA.Medical} Medical · {DEFAULT_ANNUAL_LEAVE_QUOTA.Annual} Annual)
                </b>
              </div>
              <div className="admin-detail-row">
                <span>Configured draft total</span>
                <b>{totalLeaveQuota} days/year</b>
              </div>
            </div>

            <div className="admin-form-grid">
              <div className="field">
                <label htmlFor="setCasualQuota">Annual casual leave quota (days)</label>
                <input
                  id="setCasualQuota"
                  type="number"
                  min="0"
                  max="365"
                  disabled={!canEdit || saving}
                  value={draft.casualLeaveQuota}
                  onChange={(e) => updateField('casualLeaveQuota', e.target.value)}
                  className={errors.casualLeaveQuota ? 'admin-input-error' : ''}
                />
                {errors.casualLeaveQuota && (
                  <span className="error-text">{errors.casualLeaveQuota}</span>
                )}
              </div>

              <div className="field">
                <label htmlFor="setMedicalQuota">Annual medical leave quota (days)</label>
                <input
                  id="setMedicalQuota"
                  type="number"
                  min="0"
                  max="365"
                  disabled={!canEdit || saving}
                  value={draft.medicalLeaveQuota}
                  onChange={(e) => updateField('medicalLeaveQuota', e.target.value)}
                  className={errors.medicalLeaveQuota ? 'admin-input-error' : ''}
                />
                {errors.medicalLeaveQuota && (
                  <span className="error-text">{errors.medicalLeaveQuota}</span>
                )}
              </div>

              <div className="field">
                <label htmlFor="setAnnualQuota">Annual leave quota (days)</label>
                <input
                  id="setAnnualQuota"
                  type="number"
                  min="0"
                  max="365"
                  disabled={!canEdit || saving}
                  value={draft.annualLeaveQuota}
                  onChange={(e) => updateField('annualLeaveQuota', e.target.value)}
                  className={errors.annualLeaveQuota ? 'admin-input-error' : ''}
                />
                {errors.annualLeaveQuota && (
                  <span className="error-text">{errors.annualLeaveQuota}</span>
                )}
              </div>
            </div>

            <div className="admin-setting-list" style={{ marginTop: 12 }}>
              <ToggleRow
                title="Leave approval required"
                description="Require Admin/MD or HR approval before leave requests are marked Approved and deducted from balances."
                checked={draft.leaveApprovalRequired !== false}
                disabled={!canEdit || saving}
                onToggle={(v) => updateField('leaveApprovalRequired', v)}
              />
            </div>

            <p className="warn-text" style={{ marginTop: 8 }}>
              Note: Quota changes define configured policy defaults for new calculations. They do not
              overwrite historical leave requests.
            </p>
          </div>
        )}

        {/* Tab 4: Payroll & Notifications */}
        {activeTab === 'payroll' && (
          <div>
            <div className="admin-form-section-title">Payroll schedule</div>
            <div className="admin-form-grid">
              <div className="field">
                <label htmlFor="setPayCycle">Monthly pay cycle day (1–31)</label>
                <input
                  id="setPayCycle"
                  type="number"
                  min="1"
                  max="31"
                  disabled={!canEdit || saving}
                  value={draft.payCycleDay}
                  onChange={(e) => updateField('payCycleDay', e.target.value)}
                  className={errors.payCycleDay ? 'admin-input-error' : ''}
                />
                {errors.payCycleDay && (
                  <span className="error-text">{errors.payCycleDay}</span>
                )}
              </div>
            </div>

            <div className="admin-form-section-title">Workflow &amp; notification preferences</div>
            <div className="admin-setting-list">
              <ToggleRow
                title="Reimbursement approval required"
                description="Require Admin/MD or HR sign-off before reimbursement payouts are marked Paid."
                checked={draft.reimbursementApprovalRequired}
                disabled={!canEdit || saving}
                onToggle={(v) => updateField('reimbursementApprovalRequired', v)}
              />
              <ToggleRow
                title="Announcement notifications"
                description="Preference flag for notifying staff when an announcement is published (email delivery is not connected yet)."
                checked={draft.announcementNotifications}
                disabled={!canEdit || saving}
                onToggle={(v) => updateField('announcementNotifications', v)}
              />
              <ToggleRow
                title="Payroll notifications"
                description="Preference flag for monthly payroll run reminders (email delivery is not connected yet)."
                checked={draft.payrollNotifications}
                disabled={!canEdit || saving}
                onToggle={(v) => updateField('payrollNotifications', v)}
              />
              <ToggleRow
                title="Leave decision notifications"
                description="Preference flag for notifying employees when a leave request is approved or rejected (email delivery is not connected yet)."
                checked={draft.leaveDecisionNotifications}
                disabled={!canEdit || saving}
                onToggle={(v) => updateField('leaveDecisionNotifications', v)}
              />
            </div>

            <p className="muted" style={{ marginTop: 12, fontSize: 12 }}>
              {isApi
                ? 'Notification toggles are persisted in PostgreSQL as administrative preferences. No outbound email/SMS notification workflow is currently wired.'
                : 'Demo mode: notification toggles are saved for this browser session only. No outbound email/SMS notification workflow is currently wired.'}
            </p>
          </div>
        )}

        {/* Tab 5: Security & Environment */}
        {activeTab === 'security' && (
          <div>
            <div className="admin-form-section-title">Runtime environment (read-only)</div>
            <div className="admin-env-grid">
              <div className="admin-summary-box">
                <span>DATA_MODE</span>
                <b style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                  <Pill tone={dataMode === 'api' ? 'green' : 'blue'}>{dataMode}</Pill>
                  <span className="muted" style={{ fontSize: 11, fontWeight: 400 }}>
                    Read-only
                  </span>
                </b>
              </div>

              <div className="admin-summary-box">
                <span>API connectivity status</span>
                <b style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 12 }}>
                    {dataMode === 'demo' ? 'Demo mode (no DB required)' : healthStatus}
                  </span>
                  {dataMode === 'api' && (
                    <button
                      type="button"
                      className="btn small secondary"
                      onClick={handleCheckApiHealth}
                      disabled={checkingHealth}
                    >
                      {checkingHealth ? 'Checking…' : 'Check status'}
                    </button>
                  )}
                </b>
              </div>
            </div>

            <div className="admin-form-section-title">Security preferences</div>
            <div className="admin-form-grid">
              <div className="field">
                <label htmlFor="setTimeout">Session timeout preference (minutes)</label>
                <select
                  id="setTimeout"
                  disabled={!canEdit || saving}
                  value={draft.sessionTimeoutMinutes}
                  onChange={(e) => updateField('sessionTimeoutMinutes', Number(e.target.value))}
                >
                  {SESSION_TIMEOUT_OPTIONS.map((min) => (
                    <option key={min} value={min}>
                      {min} minutes
                    </option>
                  ))}
                </select>
                <span className="muted" style={{ fontSize: 11 }}>
                  Preference only — does not override server JWT expiry configuration.
                </span>
              </div>
            </div>

            <div className="admin-setting-list">
              <ToggleRow
                title="Mandatory attendance view audit logging"
                description="Every time HR or Admin opens an employee's attendance history, an audit entry is recorded in View Log. Administrators cannot disable this safeguard."
                checked
                locked
              />
            </div>

            <p className="muted" style={{ marginTop: 12, fontSize: 12 }}>
              <CheckCircle2 size={13} style={{ verticalAlign: 'text-bottom', marginRight: 4 }} />
              No secrets, tokens, credentials, database URLs, or authentication configuration keys
              are exposed or editable on this page.
            </p>
          </div>
        )}
      </section>
      )}

      <p className="footer-note">
        {isApi ? (
          <>
            Persistence: System settings are stored in <b>PostgreSQL</b> via RBAC-protected Admin
            APIs (<code>Settings:View</code> / <code>Settings:Edit</code>). Every update or reset
            is recorded in the append-only <b>Audit Logs</b> (/app/audit). Mandatory attendance view
            audit logging and INR currency remain locked server-side.
          </>
        ) : (
          <>
            Persistence disclosure: Running in <b>Demo mode</b>. Settings are stored in browser
            session state only and reset on full page reload.
          </>
        )}
      </p>

      {confirmSaveOpen && (
        <ConfirmModal
          title="Save system settings"
          message={
            isApi
              ? 'Persist these configuration changes to PostgreSQL? This will record an entry in Audit Logs (/app/audit).'
              : 'Apply these changes for the current browser session? This will record a Session-only entry in Audit Logs (/app/audit).'
          }
          confirmLabel="Confirm save"
          onConfirm={handleConfirmSave}
          onClose={() => setConfirmSaveOpen(false)}
        />
      )}

      {confirmResetOpen && (
        <ConfirmModal
          title="Reset to defaults"
          message={
            isApi
              ? 'Restore all persisted settings to application defaults in PostgreSQL? This will record a Reset entry in Audit Logs (/app/audit).'
              : 'Restore all settings to application defaults for this session? This will record a Session-only Reset entry in Audit Logs (/app/audit).'
          }
          confirmLabel="Reset defaults"
          tone="danger"
          onConfirm={handleConfirmReset}
          onClose={() => setConfirmResetOpen(false)}
        />
      )}
    </div>
  );
}
