import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errMsg } from '../api/client';
import { AuthHero } from './Login';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm) {
      setError('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await register(form.name, form.email, form.password);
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
          <h2>Create your account</h2>
          <p>Start tracking your expenses in a minute.</p>
          {error && <div className="alert alert-error">{error}</div>}
          <div className="field">
            <label htmlFor="name">Full name</label>
            <input id="name" className="input" name="name" value={form.name} onChange={onChange} placeholder="Your name" required autoFocus />
          </div>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" className="input" type="email" name="email" value={form.email} onChange={onChange} placeholder="you@example.com" required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" className="input" type="password" name="password" value={form.password} onChange={onChange} placeholder="At least 6 characters" minLength={6} required />
          </div>
          <div className="field">
            <label htmlFor="confirm">Confirm password</label>
            <input id="confirm" className="input" type="password" name="confirm" value={form.confirm} onChange={onChange} placeholder="Repeat password" required />
          </div>
          <button className="btn" disabled={loading}>{loading ? 'Creating account…' : 'Sign up'}</button>
          <div className="auth-switch">
            Already have an account? <Link to="/login">Log in</Link>
          </div>
        </form>
      </div>
    </div>
  );
}
