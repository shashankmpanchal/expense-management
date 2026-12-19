import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api/client';
import Modal from '../components/Modal';
import { PAYMENT_MODES, currentMonthStr, money, monthLabel } from '../utils/format';

function nextMonthStr() {
  const [y, m] = currentMonthStr().split('-').map(Number);
  const d = new Date(y, m, 1); // JS months are 0-based, so this is the following month
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const blankForm = () => ({
  title: '',
  amount: '',
  categoryId: '',
  subCategoryId: '',
  bankAccountId: '',
  paymentMode: 'Auto Debit',
  notes: '',
  startMonth: nextMonthStr(),
  endMonth: '',
  isActive: true,
});

const toPayload = (f) => ({
  title: f.title,
  amount: Number(f.amount),
  categoryId: f.categoryId,
  subCategoryId: f.subCategoryId || null,
  bankAccountId: f.bankAccountId,
  paymentMode: f.paymentMode,
  notes: f.notes.trim() || null,
  startMonth: f.startMonth,
  endMonth: f.endMonth || null,
  isActive: f.isActive,
});

const generatedText = (n) => (n > 0 ? ` ${n} expense${n === 1 ? '' : 's'} created now.` : '');

export default function Recurring() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [running, setRunning] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(blankForm());
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const [r, c, b] = await Promise.all([
        api.get('/recurring'),
        api.get('/categories'),
        api.get('/banks'),
      ]);
      setItems(r.data);
      setCategories(c.data);
      setBanks(b.data);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openAdd = () => {
    setEditingId(null);
    setForm({ ...blankForm(), bankAccountId: banks.find((b) => b.isActive)?.id || '' });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setForm({
      title: item.title,
      amount: item.amount,
      categoryId: item.categoryId,
      subCategoryId: item.subCategoryId || '',
      bankAccountId: item.bankAccountId,
      paymentMode: item.paymentMode,
      notes: item.notes || '',
      startMonth: item.startMonth,
      endMonth: item.endMonth || '',
      isActive: item.isActive,
    });
    setFormError('');
    setModalOpen(true);
  };

  const onChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((f) => ({
      ...f,
      [name]: type === 'checkbox' ? checked : value,
      ...(name === 'categoryId' ? { subCategoryId: '' } : {}),
    }));
  };

  const onSave = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const body = toPayload(form);
      const { data } = editingId
        ? await api.put(`/recurring/${editingId}`, body)
        : await api.post('/recurring', body);
      setModalOpen(false);
      setNotice(`${editingId ? 'Recurring expense updated.' : 'Recurring expense added.'}${generatedText(data.generated)}`);
      await load();
    } catch (err) {
      setFormError(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (item) => {
    setError('');
    const form2 = {
      title: item.title,
      amount: item.amount,
      categoryId: item.categoryId,
      subCategoryId: item.subCategoryId || '',
      bankAccountId: item.bankAccountId,
      paymentMode: item.paymentMode,
      notes: item.notes || '',
      startMonth: item.startMonth,
      endMonth: item.endMonth || '',
      isActive: !item.isActive,
    };
    try {
      const { data } = await api.put(`/recurring/${item.id}`, toPayload(form2));
      setNotice(`${item.title} ${data.isActive ? 'resumed.' : 'paused.'}${generatedText(data.generated)}`);
      await load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const onDelete = async (item) => {
    if (!window.confirm(`Delete "${item.title}"? Expenses already created from it will stay.`)) return;
    setError('');
    try {
      await api.delete(`/recurring/${item.id}`);
      setNotice('Recurring expense deleted');
      await load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const runNow = async () => {
    setError('');
    setRunning(true);
    try {
      const { data } = await api.post('/recurring/run');
      setNotice(data.created > 0
        ? `${data.created} expense${data.created === 1 ? '' : 's'} created.`
        : 'Everything is up to date. Nothing new to create.');
      await load();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setRunning(false);
    }
  };

  const selectedCategory = categories.find((c) => c.id === form.categoryId);
  const activeBanks = banks.filter((b) => b.isActive || b.id === form.bankAccountId);
  const activeItems = items.filter((i) => i.isActive);
  const monthlyTotal = activeItems.reduce((sum, i) => sum + i.amount, 0);

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Recurring expenses</h1>
          <p>Fixed expenses that are added automatically on the 1st of every month.</p>
        </div>
        <div className="header-actions">
          <button className="btn btn-secondary" onClick={runNow} disabled={running || activeItems.length === 0}>
            {running ? 'Checking…' : '↻ Create due expenses now'}
          </button>
          <button className="btn" onClick={openAdd} disabled={banks.length === 0}>+ Add recurring expense</button>
        </div>
      </div>

      {banks.length === 0 && !loading && !error && (
        <div className="alert alert-warn">
          Add a bank account first so each expense can be linked to it. <Link to="/banks">Go to Bank Accounts</Link>
        </div>
      )}
      {notice && <div className="alert alert-success" onClick={() => setNotice('')}>{notice}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="grid grid-3 mb">
        <div className="card stat">
          <div className="label">Fixed monthly total</div>
          <div className="value">{money(monthlyTotal)}</div>
          <div className="sub">From {activeItems.length} active item{activeItems.length === 1 ? '' : 's'}</div>
        </div>
        <div className="card stat teal">
          <div className="label">Runs</div>
          <div className="value" style={{ fontSize: 20 }}>1st of every month</div>
          <div className="sub">Missed months are added when the server restarts</div>
        </div>
        <div className="card stat amber">
          <div className="label">Paused</div>
          <div className="value">{items.length - activeItems.length}</div>
          <div className="sub">Paused items create nothing</div>
        </div>
      </div>

      <div className="card">
        {loading ? (
          <div className="loading">Loading…</div>
        ) : items.length === 0 ? (
          <div className="empty">
            No recurring expenses yet. Add things like rent, EMI, SIP or subscriptions once and they will be created every month.
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Title</th><th>Category</th><th>Bank</th><th>Schedule</th>
                  <th>Last created</th><th>Status</th><th className="right">Amount</th><th />
                </tr>
              </thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id} style={i.isActive ? undefined : { opacity: 0.6 }}>
                    <td>
                      <strong>{i.title}</strong>
                      {i.notes && <div className="muted" style={{ fontSize: 12 }}>{i.notes}</div>}
                    </td>
                    <td>
                      <span className="badge">{i.category}</span>
                      {i.subCategory && <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{i.subCategory}</div>}
                    </td>
                    <td>{i.bank}</td>
                    <td>
                      1st of every month
                      <div className="muted" style={{ fontSize: 12 }}>
                        From {monthLabel(i.startMonth)}{i.endMonth ? ` to ${monthLabel(i.endMonth)}` : ''}
                      </div>
                    </td>
                    <td className="muted">{i.lastGeneratedMonth ? monthLabel(i.lastGeneratedMonth) : '—'}</td>
                    <td><span className={`badge ${i.isActive ? 'green' : 'gray'}`}>{i.isActive ? 'Active' : 'Paused'}</span></td>
                    <td className="right amount">{money(i.amount)}</td>
                    <td>
                      <div className="actions">
                        <button className="btn btn-secondary btn-sm" onClick={() => toggleActive(i)}>{i.isActive ? 'Pause' : 'Resume'}</button>
                        <button className="btn btn-secondary btn-sm" onClick={() => openEdit(i)}>Edit</button>
                        <button className="btn btn-danger btn-sm" onClick={() => onDelete(i)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <Modal title={editingId ? 'Edit recurring expense' : 'Add recurring expense'} onClose={() => setModalOpen(false)}>
          <form onSubmit={onSave}>
            {formError && <div className="alert alert-error">{formError}</div>}
            <div className="field">
              <label>Title</label>
              <input className="input" name="title" value={form.title} onChange={onChange} placeholder="e.g. Home loan EMI" maxLength={60} required autoFocus />
            </div>
            <div className="form-row">
              <div className="field">
                <label>Amount (₹)</label>
                <input className="input" type="number" name="amount" min="0.01" step="0.01" value={form.amount} onChange={onChange} placeholder="0.00" required />
              </div>
              <div className="field">
                <label>Payment mode</label>
                <select className="input" name="paymentMode" value={form.paymentMode} onChange={onChange}>
                  {PAYMENT_MODES.map((m) => <option key={m}>{m}</option>)}
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="field">
                <label>Category</label>
                <select className="input" name="categoryId" value={form.categoryId} onChange={onChange} required>
                  <option value="">Select category</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Sub-category</label>
                <select className="input" name="subCategoryId" value={form.subCategoryId} onChange={onChange} disabled={!selectedCategory || selectedCategory.subCategories.length === 0}>
                  <option value="">None</option>
                  {selectedCategory?.subCategories.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            </div>
            <div className="field">
              <label>Paid from (bank account)</label>
              <select className="input" name="bankAccountId" value={form.bankAccountId} onChange={onChange} required>
                <option value="">Select bank</option>
                {activeBanks.map((b) => (
                  <option key={b.id} value={b.id}>{b.bankName}{b.last4 ? ` ••${b.last4}` : ''} ({b.accountType})</option>
                ))}
              </select>
            </div>
            <div className="form-row">
              <div className="field">
                <label>Start month</label>
                <input className="input" type="month" name="startMonth" value={form.startMonth} onChange={onChange} required />
              </div>
              <div className="field">
                <label>End month (optional)</label>
                <input className="input" type="month" name="endMonth" value={form.endMonth} min={form.startMonth} onChange={onChange} />
              </div>
            </div>
            <div className="alert alert-info">
              An expense dated the 1st is created for every month from the start month. Choose the current month to add this month's expense right away.
            </div>
            <div className="field">
              <label>Notes (optional)</label>
              <textarea className="input" name="notes" value={form.notes} onChange={onChange} maxLength={500} placeholder="e.g. Loan account ending 4521" />
            </div>
            <div className="field">
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 500 }}>
                <input type="checkbox" name="isActive" checked={form.isActive} onChange={onChange} />
                Active
              </label>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button className="btn" disabled={saving}>{saving ? 'Saving…' : editingId ? 'Save changes' : 'Add recurring expense'}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
