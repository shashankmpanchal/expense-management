import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function Profile() {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState({ name: user?.name || '', email: user?.email || '' });
  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });

  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [pwMsg, setPwMsg] = useState({ type: '', text: '' });

  const [deletePassword, setDeletePassword] = useState('');
  const [deleteMsg, setDeleteMsg] = useState('');

  const saveProfile = async (e) => {
    e.preventDefault();
    setProfileMsg({ type: '', text: '' });
    try {
      const { data } = await api.put('/users/me', profile);
      updateUser(data);
      setProfileMsg({ type: 'success', text: 'Profile updated' });
    } catch (err) {
      setProfileMsg({ type: 'error', text: errMsg(err) });
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setPwMsg({ type: '', text: '' });
    if (pw.newPassword !== pw.confirm) {
      setPwMsg({ type: 'error', text: 'New passwords do not match' });
      return;
    }
    try {
      await api.put('/users/me/password', {
        currentPassword: pw.currentPassword,
        newPassword: pw.newPassword,
      });
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
      setPwMsg({ type: 'success', text: 'Password changed' });
    } catch (err) {
      setPwMsg({ type: 'error', text: errMsg(err) });
    }
  };

  const deleteAccount = async (e) => {
    e.preventDefault();
    setDeleteMsg('');
    if (!window.confirm('This permanently deletes your account and all expenses. Continue?')) return;
    try {
      await api.delete('/users/me', { data: { password: deletePassword } });
      logout();
      navigate('/login');
    } catch (err) {
      setDeleteMsg(errMsg(err));
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Profile</h1>
          <p>Manage your account details and security.</p>
        </div>
      </div>

      <div className="grid grid-2 mb">
        <form className="card" onSubmit={saveProfile}>
          <h3>Account details</h3>
          {profileMsg.text && <div className={`alert alert-${profileMsg.type}`}>{profileMsg.text}</div>}
          <div className="field">
            <label>Name</label>
            <input className="input" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} required />
          </div>
          <div className="field">
            <label>Email</label>
            <input className="input" type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} required />
          </div>
          <button className="btn">Save changes</button>
        </form>

        <form className="card" onSubmit={changePassword}>
          <h3>Change password</h3>
          {pwMsg.text && <div className={`alert alert-${pwMsg.type}`}>{pwMsg.text}</div>}
          <div className="field">
            <label>Current password</label>
            <input className="input" type="password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} required />
          </div>
          <div className="form-row">
            <div className="field">
              <label>New password</label>
              <input className="input" type="password" minLength={6} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} required />
            </div>
            <div className="field">
              <label>Confirm</label>
              <input className="input" type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} required />
            </div>
          </div>
          <button className="btn btn-teal">Update password</button>
        </form>
      </div>

      <form className="card" onSubmit={deleteAccount} style={{ borderColor: '#fecdd3' }}>
        <h3 style={{ color: 'var(--danger)' }}>Delete account</h3>
        <p className="muted" style={{ marginTop: 0 }}>
          This permanently removes your account, bank accounts, categories and all expenses. It cannot be undone.
        </p>
        {deleteMsg && <div className="alert alert-error">{deleteMsg}</div>}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input className="input" style={{ maxWidth: 260 }} type="password" placeholder="Confirm with your password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} required />
          <button className="btn btn-danger">Delete my account</button>
        </div>
      </form>
    </>
  );
}
