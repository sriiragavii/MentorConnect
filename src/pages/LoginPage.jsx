import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isSupabaseConfigured } from '../lib/supabase';
import { loginUser } from '../lib/auth';

const ROLE_OPTIONS = [
  { key: 'tutor', label: 'Tutor', emailHint: 'tutor@mentorconnect.edu' },
  { key: 'student', label: 'Student', emailHint: 'student@mentorconnect.edu' },
  { key: 'hod', label: 'HoD', emailHint: 'hod@mentorconnect.edu' },
];

export default function LoginPage({ onLogin }) {
  const navigate = useNavigate();
  const [role, setRole] = useState('tutor');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const activeRoleOption =
    ROLE_OPTIONS.find((opt) => opt.key === role) || ROLE_OPTIONS[0];

  function selectRole(selectedRole) {
    setRole(selectedRole);
    setError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const result = await loginUser(email, password, role);
      if (result.error) {
        setError(result.error);
        return;
      }
      onLogin(result.user);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Unable to sign in right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function handleFillEmail(option) {
    setRole(option.key);
    setEmail(option.emailHint);
    setError('');
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <div className="login-logo">MC</div>
          <div>
            <h1>MentorConnect</h1>
            <p>Tutor-Ward Mentoring Portal</p>
          </div>
        </div>

        <div className="role-switch" role="tablist" aria-label="Select role">
          {ROLE_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              role="tab"
              aria-selected={role === opt.key}
              className={`role-switch-btn ${
                role === opt.key ? 'role-switch-btn-active' : ''
              }`}
              onClick={() => selectRole(opt.key)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {!isSupabaseConfigured && (
          <div className="alert alert-warning" role="alert">
            Supabase is not configured. Add <code>VITE_SUPABASE_URL</code> and{' '}
            <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to <code>.env</code> and restart
            the server.
          </div>
        )}

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="login-email" className="form-label">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              className="form-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={activeRoleOption.emailHint}
              autoComplete="email"
              disabled={loading}
              required
            />
          </div>

          <div className="form-group" style={{ marginTop: '0.9rem' }}>
            <label htmlFor="login-password" className="form-label">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your Supabase account password"
              autoComplete="current-password"
              disabled={loading}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary login-submit"
            disabled={loading || !isSupabaseConfigured}
          >
            {loading ? 'Signing in...' : `Sign In as ${activeRoleOption.label}`}
          </button>
        </form>

        <div className="demo-box">
          <div className="demo-box-title">Supabase Auth Accounts</div>
          {ROLE_OPTIONS.map((opt) => (
            <div className="demo-row" key={opt.key}>
              <div>
                <strong>{opt.label}</strong>
                <div className="demo-creds">
                  {opt.emailHint} (role: <code>{opt.key}</code>)
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => handleFillEmail(opt)}
                disabled={loading}
              >
                Use Email
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
