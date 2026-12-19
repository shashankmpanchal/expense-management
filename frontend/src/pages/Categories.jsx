import { useEffect, useState } from 'react';
import api, { errMsg } from '../api/client';
import Modal from '../components/Modal';

export default function Categories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // modal: { kind: 'category' | 'sub', id?: number, parentId?: number, parentName?: string, name: string }
  const [modal, setModal] = useState(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const { data } = await api.get('/categories');
      setCategories(data);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openModal = (m) => {
    setFormError('');
    setModal(m);
  };

  const onSave = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    const body = { name: modal.name };
    try {
      if (modal.kind === 'category') {
        if (modal.id) await api.put(`/categories/${modal.id}`, body);
        else await api.post('/categories', body);
      } else if (modal.id) {
        await api.put(`/subcategories/${modal.id}`, body);
      } else {
        await api.post(`/categories/${modal.parentId}/subcategories`, body);
      }
      setNotice('Saved');
      setModal(null);
      await load();
    } catch (err) {
      setFormError(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const removeCategory = async (c) => {
    if (!window.confirm(`Delete category "${c.name}" and its sub-categories?`)) return;
    setError('');
    try {
      await api.delete(`/categories/${c.id}`);
      setNotice('Category deleted');
      await load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const removeSub = async (s) => {
    if (!window.confirm(`Delete sub-category "${s.name}"?`)) return;
    setError('');
    try {
      await api.delete(`/subcategories/${s.id}`);
      setNotice('Sub-category deleted');
      await load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const title = modal
    ? modal.kind === 'category'
      ? modal.id ? 'Rename category' : 'Add category'
      : modal.id ? 'Rename sub-category' : `Add sub-category to ${modal.parentName}`
    : '';

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Categories</h1>
          <p>EMI, bills, investments, medical, vehicle and more — customise them to your needs.</p>
        </div>
        <div className="header-actions">
          <button className="btn" onClick={() => openModal({ kind: 'category', name: '' })}>+ Add category</button>
        </div>
      </div>

      {notice && <div className="alert alert-success" onClick={() => setNotice('')}>{notice}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="loading">Loading…</div>
      ) : (
        <div className="grid grid-2">
          {categories.map((c) => (
            <div key={c.id} className="card cat-card">
              <div className="cat-head">
                <h3>
                  {c.name}
                  {c.isDefault && <span className="badge gray">Default</span>}
                </h3>
                <div className="actions">
                  <button className="btn btn-secondary btn-sm" onClick={() => openModal({ kind: 'category', id: c.id, name: c.name })}>Rename</button>
                  <button className="btn btn-danger btn-sm" onClick={() => removeCategory(c)}>Delete</button>
                </div>
              </div>
              <div className="chips">
                {c.subCategories.length === 0 && <span className="muted">No sub-categories</span>}
                {c.subCategories.map((s) => (
                  <span key={s.id} className="chip">
                    {s.name}
                    <button title="Rename" onClick={() => openModal({ kind: 'sub', id: s.id, name: s.name })}>✎</button>
                    <button title="Delete" onClick={() => removeSub(s)}>✕</button>
                  </span>
                ))}
              </div>
              <div style={{ marginTop: 14 }}>
                <button className="btn btn-secondary btn-sm" onClick={() => openModal({ kind: 'sub', parentId: c.id, parentName: c.name, name: '' })}>
                  + Add sub-category
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modal && (
        <Modal title={title} onClose={() => setModal(null)}>
          <form onSubmit={onSave}>
            {formError && <div className="alert alert-error">{formError}</div>}
            <div className="field">
              <label>Name</label>
              <input className="input" value={modal.name} onChange={(e) => setModal({ ...modal, name: e.target.value })} maxLength={40} required autoFocus />
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setModal(null)}>Cancel</button>
              <button className="btn" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
