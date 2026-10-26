import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../api/client';

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [status, setStatus] = useState('verifying');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setError('Missing verification token.');
      return;
    }
    api.post('/auth/verify-email', { token })
      .then(() => setStatus('success'))
      .catch((err) => {
        setError(err.response?.data?.error || 'Verification failed.');
        setStatus('error');
      });
  }, [token]);

  if (status === 'verifying') {
    return (
      <div className="page-wrap" style={{ textAlign: 'center', paddingTop: 60 }}>
        <p>Verifying your email…</p>
      </div>
    );
  }

  if (status === 'success') {
    return (
      <div className="page-wrap" style={{ textAlign: 'center', paddingTop: 60 }}>
        <div style={{ fontSize: 56 }}>✅</div>
        <h1>Email verified</h1>
        <p>Your account is active. You can now sign in.</p>
        <Link to="/login" className="btn-primary" style={{ display: 'inline-block', marginTop: 16 }}>
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="page-wrap" style={{ textAlign: 'center', paddingTop: 60 }}>
      <div style={{ fontSize: 56 }}>⚠️</div>
      <h1>Verification failed</h1>
      <p>{error}</p>
      <Link to="/register" className="btn-primary" style={{ display: 'inline-block', marginTop: 16 }}>
        Register again
      </Link>
    </div>
  );
}