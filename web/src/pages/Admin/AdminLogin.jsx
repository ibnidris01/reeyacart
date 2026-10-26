import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import '../Auth.css';

export default function AdminLogin() {
  const { adminLogin } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await adminLogin(email, password, accessCode);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <aside
        className="auth-visual"
        style={{ background: 'linear-gradient(135deg, #0b1e14 0%, #14261c 60%, #0d5c34 100%)' }}
      >
        <div className="auth-brand">
          <span>🔐</span> Riyacart — Staff
        </div>
        <div>
          <h2>Restricted area.</h2>
          <p>
            This portal is for authorized Riyacart staff only. Access requires
            an admin email, password, and private access code.
          </p>
        </div>
        <div className="auth-foot">
          © {new Date().getFullYear()} Riyacart. Unauthorized access is logged.
        </div>
      </aside>

      <div className="auth-form-wrap">
        <form className="auth-form" onSubmit={onSubmit} autoComplete="off">
          <h1>Admin sign in</h1>
          <p className="sub">Enter your credentials and access code.</p>

          {error && <div className="alert">{error}</div>}

          <div className="field">
            <label htmlFor="admin-email">Admin email</label>
            <input
              id="admin-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="off"
            />
          </div>

          <div className="field">
            <label htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="new-password"
            />
          </div>

          <div className="field">
            <label htmlFor="admin-code">Access code</label>
            <input
              id="admin-code"
              type="password"
              placeholder="Private code"
              value={accessCode}
              onChange={(e) => setAccessCode(e.target.value)}
              required
              autoComplete="off"
            />
          </div>

          <button className="btn-primary" disabled={busy}>
            {busy ? 'Verifying…' : 'Sign in'}
          </button>

          <p className="auth-switch" style={{ fontSize: 12, color: '#9ca3af' }}>
            Customers should use the{' '}
            <a href="/login" style={{ color: '#14804a' }}>normal sign-in</a>.
          </p>
        </form>
      </div>
    </div>
  );
}