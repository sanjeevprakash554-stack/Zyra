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
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [policiesAccepted, setPoliciesAccepted] = useState(true);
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
    if (!policiesAccepted) {
      showToast('Please acknowledge the company rules and policies');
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
            phone: phone.trim(),
            address: address.trim(),
            emergencyContact: emergencyContact.trim(),
            policiesAccepted,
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
          <h2>Onboarding completed</h2>
          <p className="muted">
            Your {access === 'admin' ? 'Admin' : 'Employee'} ID, contact record, and policy
            acknowledgment have been saved.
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
        <h2 style={{ margin: '0 0 6px' }}>Complete your onboarding</h2>
        <p className="muted" style={{ margin: '0 0 18px' }}>
          Set up your employee record, contact info, and accept company rules.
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

        <div className="grid two">
          <div className="field">
            <label>Phone</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
            />
          </div>
          <div className="field">
            <label>Emergency contact</label>
            <input
              value={emergencyContact}
              onChange={(e) => setEmergencyContact(e.target.value)}
              placeholder="Name & phone"
            />
          </div>
        </div>

        <div className="field">
          <label>Address</label>
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="City, State"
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

        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            marginBottom: 14,
            fontSize: 13,
          }}
        >
          <input
            type="checkbox"
            checked={policiesAccepted}
            onChange={(e) => setPoliciesAccepted(e.target.checked)}
          />
          <span>I have read and agree to Zyra&apos;s company rules, code of conduct, and attendance policy.</span>
        </label>

        <button className="btn" type="submit" style={{ width: '100%' }}>
          Complete onboarding
        </button>
      </form>
    </section>
  );
}
