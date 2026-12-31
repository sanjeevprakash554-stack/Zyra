import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ENV } from '../../config/env';
import { ENDPOINTS } from '../../config/endpoints';
import { BRAND } from '../../config/brand';
import { DEPARTMENTS } from '../../seed/user.seed';
import { apiRequest } from '../../services/apiClient';
import { useToast } from '../../context/ToastContext';
import BrandLogo from '../../components/ui/BrandLogo';

export default function InviteRegisterPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const token = params.get('token') || '';
  const email = params.get('email') || `member@${BRAND.DEMO_DOMAIN}`;
  const access = params.get('access') || 'employee';

  const [fullName, setFullName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!password) {
      showToast('Create a password');
      return;
    }
    if (access === 'employee' && (!jobTitle.trim() || !department)) {
      showToast('Enter your job title and select your department');
      return;
    }

    if (ENV.DATA_MODE === 'api' && token) {
      try {
        await apiRequest(ENDPOINTS.AUTH.COMPLETE_INVITE, {
          method: 'POST',
          body: {
            token,
            fullName: fullName.trim() || email.split('@')[0],
            jobTitle: jobTitle.trim(),
            department,
            password,
          },
        });
      } catch (err) {
        showToast(err.message || 'Could not complete invitation');
        return;
      }
    }

    setDone(true);
  }

  if (done) {
    return (
      <section className="auth-screen">
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <h2>Invitation completed</h2>
          <p className="muted">
            Your {access === 'admin' ? 'Admin' : 'Employee'} account details have been submitted.
          </p>
          <button className="btn" onClick={() => navigate('/login')}>
            Go to sign in
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="auth-screen">
      <form className="auth-card" onSubmit={handleSubmit}>
        <BrandLogo style={{ marginBottom: 14 }} />
        <h2 style={{ margin: '0 0 6px' }}>Complete your invitation</h2>
        <p className="muted" style={{ margin: '0 0 18px' }}>
          Create your account to join the workspace.
        </p>

        <div className="field">
          <label>Email address</label>
          <input value={email} disabled />
        </div>

        <div className="field">
          <label>Full name</label>
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full name"
          />
        </div>

        {access === 'employee' && (
          <>
            <div className="field">
              <label>Job title / designation *</label>
              <input
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g. Java Developer, QA Engineer, HR Executive"
              />
            </div>
            <div className="field">
              <label>Department *</label>
              <select value={department} onChange={(e) => setDepartment(e.target.value)}>
                <option value="">Select department</option>
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}

        <div className="field">
          <label>Create password *</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Create a password"
          />
        </div>

        <button className="btn" type="submit" style={{ width: '100%' }}>
          Complete registration
        </button>
      </form>
    </section>
  );
}
