import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Auth.css';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    address: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const update = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setBusy(true);
    try {
      await register(form);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.error || 'Registration failed. Try again.');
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
          <h2>Join <span>Riyacart</span> in 30 seconds.</h2>
          <p>
            Create an account to order fresh foodstuff, track deliveries, and
            get notified when new stock arrives.
          </p>
          <ul className="auth-points">
            <li>Free to sign up — no monthly fees</li>
            <li>Save your delivery address</li>
            <li>Reorder past purchases instantly</li>
          </ul>
        </div>
        <div className="auth-foot">
          © {new Date().getFullYear()} Riyacart — Fresh food, delivered.
        </div>
      </aside>

      {/* Right form */}
      <div className="auth-form-wrap">
        <form className="auth-form" onSubmit={onSubmit}>
          <h1>Create your account</h1>
          <p className="sub">It takes less than a minute.</p>

          {error && <div className="alert">{error}</div>}

          <div className="field">
            <label htmlFor="name">Full name</label>
            <input
              id="name"
              type="text"
              placeholder="Ada Obi"
              value={form.name}
              onChange={update('name')}
              required
              autoComplete="name"
            />
          </div>

          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={update('email')}
              required
              autoComplete="email"
            />
          </div>

          <div className="field">
            <label htmlFor="phone">Phone (optional)</label>
            <input
              id="phone"
              type="tel"
              placeholder="080 1234 5678"
              value={form.phone}
              onChange={update('phone')}
              autoComplete="tel"
            />
          </div>

          <div className="field">
            <label htmlFor="address">Delivery address (optional)</label>
            <input
              id="address"
              type="text"
              placeholder="12 Broad Street, Lagos Island"
              value={form.address}
              onChange={update('address')}
              autoComplete="street-address"
            />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              placeholder="At least 6 characters"
              value={form.password}
              onChange={update('password')}
              required
              autoComplete="new-password"
            />
          </div>

          <button className="btn-primary" disabled={busy}>
            {busy ? 'Creating account…' : 'Create account'}
          </button>

          <p className="auth-switch">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </form>
      </div>
    </div>
  );
}