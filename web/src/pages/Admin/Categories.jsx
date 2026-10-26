import { useEffect, useState } from 'react';
import api from '../../api/client';
import './Admin.css';

export default function AdminCategories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    api.get('/categories')
      .then((r) => setCategories(r.data.categories || []))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const onDelete = async (id) => {
    if (!confirm('Delete this category? Products in it will become uncategorized.')) return;
    try {
      await api.delete(`/categories/${id}`);
      load();
    } catch (err) {
      alert(err.response?.data?.error || 'Delete failed');
    }
  };

  return (
    <>
      <div className="admin-page-head">
        <div>
          <h1>Categories</h1>
          <p>Group your products so customers can browse easily.</p>
        </div>
        <button className="btn" onClick={() => { setError(''); setEditing('new'); }}>
          + Add category
        </button>
      </div>

      {loading ? (
        <p>Loading…</p>
      ) : categories.length === 0 ? (
        <div className="empty">
          <h3>No categories yet</h3>
          <p>Add one so you can group products on the shop page.</p>
        </div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Slug</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {categories.map((c) => (
              <tr key={c.id}>
                <td><strong>{c.name}</strong></td>
                <td style={{ color: '#6b7a72' }}>{c.slug}</td>
                <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                  <button className="btn secondary sm" onClick={() => { setError(''); setEditing(c); }}>Edit</button>{' '}
                  <button className="btn danger sm" onClick={() => onDelete(c.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {editing && (
        <CategoryModal
          category={editing === 'new' ? null : editing}
          error={error}
          setError={setError}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
        />
      )}
    </>
  );
}

function CategoryModal({ category, onClose, onSaved, error, setError }) {
  const isNew = !category;
  const [name, setName] = useState(category?.name || '');
  const [slug, setSlug] = useState(category?.slug || '');
  const [busy, setBusy] = useState(false);

  const autoSlug = (v) =>
    v.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

  const submit = async (e) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) return setError('Name is required.');
    const finalSlug = slug.trim() || autoSlug(name);
    if (!finalSlug) return setError('Slug is required.');

    const payload = { name: name.trim(), slug: finalSlug };

    setBusy(true);
    try {
      if (isNew) await api.post('/categories', payload);
      else await api.put(`/categories/${category.id}`, payload);
      onSaved();
    } catch (err) {
      setError(err.response?.data?.error || 'Save failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-bg" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2>{isNew ? 'Add category' : 'Edit category'}</h2>
        <p className="sub">Categories appear as chips on the shop page.</p>

        {error && <div className="alert">{error}</div>}

        <div className="form-row">
          <label>Name</label>
          <input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (isNew && !slug) setSlug(autoSlug(e.target.value));
            }}
            placeholder="e.g. Grains"
            required
          />
        </div>

        <div className="form-row">
          <label>Slug</label>
          <input
            value={slug}
            onChange={(e) => setSlug(autoSlug(e.target.value))}
            placeholder="grains"
            required
          />
          <p style={{ fontSize: 12, color: '#6b7a72', marginTop: 6 }}>
            Used in URLs. Lowercase letters, numbers, and dashes only.
          </p>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn" disabled={busy}>
            {busy ? 'Saving…' : 'Save category'}
          </button>
        </div>
      </form>
    </div>
  );
}