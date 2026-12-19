import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errMsg } from '../api/client';

export function AuthHero() {
  return (
    <div className="auth-hero">
      <div className="brand-logo" style={{ width: 52, height: 52, fontSize: 26, borderRadius: 14, background: 'rgba(255,255,255,0.2)', display: 'grid', placeItems: 'center' }}>₹</div>
      <h1>Know where every rupee goes.</h1>
      <p>Track EMIs, bills, investments, medical and vehicle costs, and see exactly which bank account paid for what.</p>
      <ul>
        <li>✔ Expenses linked to your bank accounts</li>
        <li>✔ Monthly dashboard with charts</li>
        <li>✔ Monthly and yearly reports in Excel or PDF</li>
      </ul>
    </div>
  );
}

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(form.email, form.password);
      navigate('/');
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <AuthHero />
      <div className="auth-form-side">
        <form className="auth-box" onSubmit={onSubmit}>
          <h2>Welcome back</h2>
          <p>Log in to manage your expenses.</p>
          {error && <div className="alert alert-error">{error}</div>}
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" className="input" type="email" name="email" value={form.email} onChange={onChange} placeholder="you@example.com" required autoFocus />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" className="input" type="password" name="password" value={form.password} onChange={onChange} placeholder="Your password" required />
          </div>
          <button className="btn" disabled={loading}>{loading ? 'Logging in…' : 'Log in'}</button>
          <div className="auth-switch">
            New here? <Link to="/register">Create an account</Link>
          </div>
        </form>
      </div>
    </div>
  );
}
