import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import BrandLogo from '../../components/ui/BrandLogo';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const {
    requestPasswordResetEmail,
    validatePasswordResetToken,
    confirmPasswordReset,
  } = useAuth();

  const token = (params.get('token') || '').trim();
  const isConfirmMode = Boolean(token);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [validating, setValidating] = useState(isConfirmMode);
  const [tokenValid, setTokenValid] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  useEffect(() => {
    if (!isConfirmMode) return undefined;
    let active = true;
    setValidating(true);
    setError('');
    validatePasswordResetToken(token)
      .then((res) => {
        if (!active) return;
        setTokenValid(Boolean(res?.valid));
        if (!res?.valid) {
          setError(res?.error || 'This password reset link is invalid or has expired.');
        }
      })
      .catch((err) => {
        if (!active) return;
        setTokenValid(false);
        setError(err.message || 'This password reset link is invalid or has expired.');
      })
      .finally(() => {
        if (active) setValidating(false);
      });
    return () => {
      active = false;
    };
  }, [isConfirmMode, token, validatePasswordResetToken]);

  async function handleRequestSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter a valid work email address.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await requestPasswordResetEmail(cleanEmail);
      setMessage(
        res?.message ||
          'If an active account matches that email address, a password reset link will be sent.'
      );
    } catch (err) {
      setError(err.message || 'Unable to process password reset request right now.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmSubmit(e) {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await confirmPasswordReset({ token, password });
      setResetDone(true);
      setMessage(res?.message || 'Your password has been reset.');
    } catch (err) {
      setError(err.message || 'Could not reset password. The link may have expired.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-screen">
      <div className="auth-card">
        <BrandLogo style={{ marginBottom: 8 }} />

        {!isConfirmMode ? (
          <form onSubmit={handleRequestSubmit} noValidate>
            <h2 style={{ margin: '0 0 6px' }}>Reset your password</h2>
            <p className="muted" style={{ margin: '0 0 18px' }}>
              Enter your work email address to receive a one-time password reset link.
            </p>

            {error && <p className="error-text" style={{ marginBottom: 10 }}>{error}</p>}
            {message && <p className="muted" style={{ marginBottom: 12 }}>{message}</p>}

            <div className="field">
              <label htmlFor="resetEmail">Work email</label>
              <input
                id="resetEmail"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                disabled={submitting}
              />
            </div>

            <button
              className="btn"
              type="submit"
              style={{ width: '100%', marginTop: 4 }}
              disabled={submitting}
            >
              {submitting ? 'Sending request…' : 'Send reset link'}
            </button>
          </form>
        ) : validating ? (
          <p className="muted" style={{ margin: '18px 0' }}>
            Validating password reset link…
          </p>
        ) : resetDone ? (
          <div style={{ textAlign: 'center', marginTop: 12 }}>
            <h2 style={{ margin: '0 0 8px' }}>Password updated</h2>
            <p className="muted" style={{ margin: '0 0 18px' }}>
              {message || 'Your password has been updated and previous sessions were revoked.'}
            </p>
            <button type="button" className="btn" onClick={() => navigate('/login')}>
              Sign in
            </button>
          </div>
        ) : !tokenValid ? (
          <div style={{ marginTop: 12 }}>
            <h2 style={{ margin: '0 0 8px' }}>Reset link unavailable</h2>
            <p className="error-text" style={{ margin: '0 0 16px' }}>
              {error || 'This password reset link is invalid or has expired.'}
            </p>
            <Link to="/reset-password" className="btn secondary" style={{ width: '100%', textAlign: 'center' }}>
              Request a new reset link
            </Link>
          </div>
        ) : (
          <form onSubmit={handleConfirmSubmit} noValidate>
            <h2 style={{ margin: '0 0 6px' }}>Set a new password</h2>
            <p className="muted" style={{ margin: '0 0 18px' }}>
              Choose a strong password with at least 8 characters. Active sessions will be signed out.
            </p>

            {error && <p className="error-text" style={{ marginBottom: 10 }}>{error}</p>}

            <div className="field">
              <label htmlFor="newPassword">New password</label>
              <input
                id="newPassword"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                disabled={submitting}
              />
            </div>

            <div className="field">
              <label htmlFor="confirmPassword">Confirm new password</label>
              <input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                disabled={submitting}
              />
            </div>

            <button
              className="btn"
              type="submit"
              style={{ width: '100%', marginTop: 4 }}
              disabled={submitting}
            >
              {submitting ? 'Updating password…' : 'Update password'}
            </button>
          </form>
        )}

        <div style={{ marginTop: 14, textAlign: 'center' }}>
          <Link to="/login" className="link-btn">
            ← Back to sign in
          </Link>
        </div>
      </div>
    </section>
  );
}
