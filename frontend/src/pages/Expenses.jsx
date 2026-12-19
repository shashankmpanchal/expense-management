import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api/client';
import Modal from '../components/Modal';
import { PAYMENT_MODES, formatDate, money, todayStr } from '../utils/format';

const emptyFilters = { from: '', to: '', categoryId: '', bankAccountId: '', search: '' };

const blankForm = () => ({
  amount: '',
  expenseDate: todayStr(),
  categoryId: '',
  subCategoryId: '',
  bankAccountId: '',
  paymentMode: 'UPI',
  notes: '',
});

export default function Expenses() {
  const [categories, setCategories] = useState([]);
  const [banks, setBanks] = useState([]);
  const [filters, setFilters] = useState(emptyFilters);
  const [applied, setApplied] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ items: [], total: 0, totalPages: 1, totalAmount: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(blankForm());
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Load dropdown data once
  useEffect(() => {
    Promise.all([api.get('/categories'), api.get('/banks')])
      .then(([c, b]) => {
        setCategories(c.data);
        setBanks(b.data);
      })
      .catch((err) => setError(errMsg(err)));
  }, []);

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 10 };
      Object.entries(applied).forEach(([k, v]) => v && (params[k] = v));
      const { data } = await api.get('/expenses', { params });
      setResult(data);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [applied, page]);

  useEffect(() => { loadExpenses(); }, [loadExpenses]);

  const applyFilters = (e) => {
    e.preventDefault();
    setPage(1);
    setApplied(filters);
  };

  const clearFilters = () => {
    setFilters(emptyFilters);
    setApplied(emptyFilters);
    setPage(1);
  };

  const openAdd = () => {
    setEditingId(null);
    setForm({ ...blankForm(), bankAccountId: banks.find((b) => b.isActive)?.id || '' });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (exp) => {
    setEditingId(exp.id);
    setForm({
      amount: exp.amount,
      expenseDate: exp.expenseDate,
      categoryId: exp.categoryId,
      subCategoryId: exp.subCategoryId || '',
      bankAccountId: exp.bankAccountId,
      paymentMode: exp.paymentMode,
      paymentStatus: exp.paymentStatus ?? 'UNPAID',
      notes: exp.notes || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const onFormChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({
      ...f,
      [name]: value,
      ...(name === 'categoryId' ? { subCategoryId: '' } : {}),
    }));
  };

  const onSave = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    const payload = {
      amount: Number(form.amount),
      expenseDate: form.expenseDate,
      categoryId: form.categoryId,
      subCategoryId: form.subCategoryId || null,
      bankAccountId: form.bankAccountId,
      paymentMode: form.paymentMode,
      paymentStatus: form.paymentStatus,
      notes: form.notes.trim() || null,
    };
    try {
      if (editingId) await api.put(`/expenses/${editingId}`, payload);
      else await api.post('/expenses', payload);
      setModalOpen(false);
      setNotice(editingId ? 'Expense updated' : 'Expense added');
      await loadExpenses();
    } catch (err) {
      setFormError(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const onUpdatePaymentStatus = async (e) => {
    try {
      const payload = {
        paymentStatus: e.paymentStatus === 'PAID' ? 'UNPAID' : 'PAID',
      };
      await api.put(`/expenses/payment-status/${e.id}`, payload);
      await loadExpenses();
    } catch (err) {
      setError(errMsg(err))
    }
  }

  const onDelete = async (exp) => {
    if (!window.confirm(`Delete this ${money(exp.amount)} expense?`)) return;
    try {
      await api.delete(`/expenses/${exp.id}`);
      setNotice('Expense deleted');
      // Step back a page if we just removed the last item on this page
      if (result.items.length === 1 && page > 1) setPage(page - 1);
      else await loadExpenses();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const selectedCategory = categories.find((c) => String(c.id) === String(form.categoryId));
  const activeBanks = banks.filter((b) => b.isActive || b.id === form.bankAccountId);

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Expenses</h1>
          <p>
            Add, edit and review every expense and the account it was paid from.
          </p>
        </div>
        <div className="header-actions">
          <button
            className="btn"
            onClick={openAdd}
            disabled={banks.length === 0}
          >
            + Add expense
          </button>
        </div>
      </div>

      {banks.length === 0 && !error && (
        <div className="alert alert-warn">
          Add a bank account first so each expense can be linked to it.{' '}
          <Link to="/banks">Go to Bank Accounts</Link>
        </div>
      )}
      {notice && (
        <div className="alert alert-success" onClick={() => setNotice('')}>
          {notice}
        </div>
      )}
      {error && <div className="alert alert-error">{error}</div>}

      <form className="card mb" onSubmit={applyFilters}>
        <div className="filters">
          <div className="field">
            <label>From</label>
            <input
              className="input"
              type="date"
              value={filters.from}
              onChange={(e) => setFilters({ ...filters, from: e.target.value })}
            />
          </div>
          <div className="field">
            <label>To</label>
            <input
              className="input"
              type="date"
              value={filters.to}
              onChange={(e) => setFilters({ ...filters, to: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Category</label>
            <select
              className="input"
              value={filters.categoryId}
              onChange={(e) =>
                setFilters({ ...filters, categoryId: e.target.value })
              }
            >
              <option value="">All</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Bank</label>
            <select
              className="input"
              value={filters.bankAccountId}
              onChange={(e) =>
                setFilters({ ...filters, bankAccountId: e.target.value })
              }
            >
              <option value="">All</option>
              {banks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.bankName}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Search notes</label>
            <input
              className="input"
              value={filters.search}
              onChange={(e) =>
                setFilters({ ...filters, search: e.target.value })
              }
              placeholder="e.g. petrol"
            />
          </div>
          <div className="field">
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-teal">Filter</button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={clearFilters}
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      </form>

      <div className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            marginBottom: 12,
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <span className="muted">
            {result.total} expense{result.total === 1 ? '' : 's'} found
          </span>
          <strong>Total: {money(result.totalAmount)}</strong>
        </div>

        {loading ? (
          <div className="loading">Loading…</div>
        ) : result.items.length === 0 ? (
          <div className="empty">
            No expenses found. Click “Add expense” to record one.
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Category</th>
                  <th>Bank</th>
                  <th>Mode</th>
                  <th>Status</th>
                  <th>Notes</th>
                  <th className="right">Amount</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {result.items.map((e) => (
                  <tr key={e.id}>
                    <td>{formatDate(e.expenseDate)}</td>
                    <td>
                      <span className="badge">{e.category}</span>
                      {e.subCategory && (
                        <div
                          className="muted"
                          style={{ fontSize: 12, marginTop: 2 }}
                        >
                          {e.subCategory}
                        </div>
                      )}
                    </td>
                    <td>{e.bank}</td>
                    <td>
                      <span className="badge gray">{e.paymentMode}</span>
                    </td>
                    <td>
                      <span
                        onClick={() => onUpdatePaymentStatus(e)}
                        className={`btn badge ${e.paymentStatus === 'PAID' ? 'green' : 'red'}`}
                      >
                        {e.paymentStatus}
                      </span>
                    </td>
                    <td className="muted">{e.notes || '—'}</td>
                    <td className="right amount">{money(e.amount)}</td>
                    <td>
                      <div className="actions">
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => openEdit(e)}
                        >
                          Edit
                        </button>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => onDelete(e)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {result.totalPages > 1 && (
          <div className="pagination">
            <span className="muted">
              Page {page} of {result.totalPages}
            </span>
            <div className="pages">
              <button
                className="btn btn-secondary btn-sm"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                ← Previous
              </button>
              <button
                className="btn btn-secondary btn-sm"
                disabled={page >= result.totalPages}
                onClick={() => setPage(page + 1)}
              >
                Next →
              </button>
            </div>
          </div>
        )}
      </div>

      {modalOpen && (
        <Modal
          title={editingId ? 'Edit expense' : 'Add expense'}
          onClose={() => setModalOpen(false)}
        >
          <form onSubmit={onSave}>
            {formError && <div className="alert alert-error">{formError}</div>}
            <div className="form-row">
              <div className="field">
                <label>Amount (₹)</label>
                <input
                  className="input"
                  type="number"
                  name="amount"
                  min="0.01"
                  step="0.01"
                  value={form.amount}
                  onChange={onFormChange}
                  placeholder="0.00"
                  required
                  autoFocus
                />
              </div>
              <div className="field">
                <label>Date</label>
                <input
                  className="input"
                  type="date"
                  name="expenseDate"
                  value={form.expenseDate}
                  onChange={onFormChange}
                  required
                />
              </div>
            </div>
            <div className="form-row">
              <div className="field">
                <label>Category</label>
                <select
                  className="input"
                  name="categoryId"
                  value={form.categoryId}
                  onChange={onFormChange}
                  required
                >
                  <option value="">Select category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Sub-category</label>
                <select
                  className="input"
                  name="subCategoryId"
                  value={form.subCategoryId}
                  onChange={onFormChange}
                  disabled={
                    !selectedCategory ||
                    selectedCategory.subCategories.length === 0
                  }
                >
                  <option value="">None</option>
                  {selectedCategory?.subCategories.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="field">
                <label>Paid from (bank account)</label>
                <select
                  className="input"
                  name="bankAccountId"
                  value={form.bankAccountId}
                  onChange={onFormChange}
                  required
                >
                  <option value="">Select bank</option>
                  {activeBanks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.bankName}
                      {b.last4 ? ` ••${b.last4}` : ''} ({b.accountType})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Payment mode</label>
                <select
                  className="input"
                  name="paymentMode"
                  value={form.paymentMode}
                  onChange={onFormChange}
                >
                  {PAYMENT_MODES.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="field">
              <label>Notes (optional)</label>
              <textarea
                className="input"
                name="notes"
                value={form.notes}
                onChange={onFormChange}
                maxLength={500}
                placeholder="e.g. Electricity bill for December"
              />
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </button>
              <button className="btn" disabled={saving}>
                {saving
                  ? 'Saving…'
                  : editingId
                    ? 'Save changes'
                    : 'Add expense'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
