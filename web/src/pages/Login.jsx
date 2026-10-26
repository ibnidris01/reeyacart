import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Auth.css';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed. Check your details.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      {/* Left visual */}
      <aside className="auth-visual">
        <div className="auth-brand">
          <span>🛒</span> Riyacart
        </div>
        <div>
          <h2>Welcome back to <span>Riyacart</span>.</h2>
          <p>
            Sign in to track your orders, save your address, and reorder your
            favourite foodstuff in one tap.
          </p>
          <ul className="auth-points">
            <li>Order fresh foodstuff at fair prices</li>
            <li>Same-day delivery in Lagos</li>
            <li>Pay online or on delivery</li>
          </ul>
        </div>
        <div className="auth-foot">
          © {new Date().getFullYear()} Riyacart — Fresh food, delivered.
        </div>
      </aside>

      {/* Right form */}
      <div className="auth-form-wrap">
        <form className="auth-form" onSubmit={onSubmit}>
          <h1>Sign in</h1>
          <p className="sub">Enter your details to continue.</p>

          {error && <div className="alert">{error}</div>}

          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
          </div>

          <button className="btn-primary" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>

          <p className="auth-switch">
            Don't have an account? <Link to="/register">Create one</Link>
          </p>
        </form>
      </div>
    </div>
  );
}