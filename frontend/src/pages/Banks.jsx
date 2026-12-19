import { useEffect, useState } from 'react';
import api, { errMsg } from '../api/client';
import Modal from '../components/Modal';
import { ACCOUNT_TYPES, money } from '../utils/format';

const blank = { bankName: '', accountType: 'Savings', last4: '', openingBalance: '0', isActive: true };

export default function Banks() {
  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(blank);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const { data } = await api.get('/banks');
      setBanks(data);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openAdd = () => {
    setEditingId(null);
    setForm(blank);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (b) => {
    setEditingId(b.id);
    setForm({
      bankName: b.bankName,
      accountType: b.accountType,
      last4: b.last4 || '',
      openingBalance: String(b.openingBalance),
      isActive: b.isActive,
    });
    setFormError('');
    setModalOpen(true);
  };

  const onChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm({ ...form, [name]: type === 'checkbox' ? checked : value });
  };

  const onSave = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    const payload = {
      bankName: form.bankName,
      accountType: form.accountType,
      last4: form.last4 || null,
      openingBalance: Number(form.openingBalance) || 0,
      isActive: form.isActive,
    };
    try {
      if (editingId) await api.put(`/banks/${editingId}`, payload);
      else await api.post('/banks', payload);
      setModalOpen(false);
      setNotice(editingId ? 'Bank account updated' : 'Bank account added');
      await load();
    } catch (err) {
      setFormError(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (b) => {
    if (!window.confirm(`Delete ${b.bankName}?`)) return;
    setError('');
    try {
      await api.delete(`/banks/${b.id}`);
      setNotice('Bank account deleted');
      await load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Bank Accounts</h1>
          <p>The accounts your expenses are debited from.</p>
        </div>
        <div className="header-actions">
          <button className="btn" onClick={openAdd}>+ Add bank account</button>
        </div>
      </div>

      {notice && <div className="alert alert-success" onClick={() => setNotice('')}>{notice}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="loading">Loading…</div>
      ) : banks.length === 0 ? (
        <div className="card empty">No bank accounts yet. Add one to start recording expenses.</div>
      ) : (
        <div className="grid grid-3">
          {banks.map((b, i) => (
            <div key={b.id} className={`card bank-card c${i % 5} ${b.isActive ? '' : 'inactive'}`}>
              <h3>{b.bankName}</h3>
              <div className="type">{b.accountType}{!b.isActive && ' · Inactive'}</div>
              <div className="number">•••• •••• •••• {b.last4 || '----'}</div>
              <div className="row">
                <div>
                  <div className="small">Total spent</div>
                  <div className="big">{money(b.totalSpent)}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="small">Opening balance</div>
                  <div>{money(b.openingBalance)}</div>
                </div>
              </div>
              <div className="card-actions">
                <button className="btn btn-sm" onClick={() => openEdit(b)}>Edit</button>
                <button className="btn btn-sm" onClick={() => onDelete(b)}>Delete</button>
                <span style={{ marginLeft: 'auto', alignSelf: 'center', fontSize: 12, opacity: 0.85 }}>
                  {b.expenseCount} expense{b.expenseCount === 1 ? '' : 's'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <Modal title={editingId ? 'Edit bank account' : 'Add bank account'} onClose={() => setModalOpen(false)}>
          <form onSubmit={onSave}>
            {formError && <div className="alert alert-error">{formError}</div>}
            <div className="field">
              <label>Bank name</label>
              <input className="input" name="bankName" value={form.bankName} onChange={onChange} placeholder="e.g. HDFC Bank" required autoFocus />
            </div>
            <div className="form-row">
              <div className="field">
                <label>Account type</label>
                <select className="input" name="accountType" value={form.accountType} onChange={onChange}>
                  {ACCOUNT_TYPES.map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Last 4 digits (optional)</label>
                <input className="input" name="last4" value={form.last4} onChange={onChange} maxLength={4} inputMode="numeric" placeholder="1234" />
              </div>
            </div>
            <div className="field">
              <label>Opening balance (₹)</label>
              <input className="input" type="number" step="0.01" name="openingBalance" value={form.openingBalance} onChange={onChange} />
            </div>
            <div className="field">
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 500 }}>
                <input type="checkbox" name="isActive" checked={form.isActive} onChange={onChange} />
                Active (shown when adding expenses)
              </label>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button className="btn" disabled={saving}>{saving ? 'Saving…' : editingId ? 'Save changes' : 'Add account'}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
