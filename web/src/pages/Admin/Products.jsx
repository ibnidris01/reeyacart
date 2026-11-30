import { useEffect, useState } from 'react';
import api from '../../api/client';
import { naira, getImageUrl } from '../../utils/format';
import './Admin.css';

const emptyVariant = () => ({ label: '', price: '', unit: '', stock_qty: '' });

// The list of Nigerian market units provided
const STANDARD_UNITS = [
  { value: 'kg', label: 'Kilogram (kg)' },
  { value: 'g', label: 'Gram (g)' },
  { value: 'mg', label: 'Milligram (mg)' },
  { value: 't', label: 'Tonne (t)' },
  { value: 'L', label: 'Litre (L)' },
  { value: 'ml', label: 'Millilitre (ml)' },
  { value: 'pc', label: 'Piece (pc)' },
  { value: 'bunch', label: 'Bunch' },
  { value: 'dozen', label: 'Dozen (12 pieces)' },
  { value: 'derica', label: 'Derica (local measure)' },
  { value: 'paint bucket', label: 'Paint bucket' },
  { value: 'basket', label: 'Basket' },
  { value: 'bag', label: 'Bag (25kg, 50kg, etc)' },
  { value: 'crate', label: 'Crate' },
  { value: 'tuber', label: 'Tuber' },
  { value: 'bundle', label: 'Bundle' },
];

export default function AdminProducts() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    Promise.all([api.get('/products'), api.get('/categories')])
      .then(([p, c]) => {
        setProducts(p.data.products || []);
        setCategories(p.data.categories || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const onDelete = async (id) => {
    if (!confirm('Delete this product?')) return;
    try {
      const { data } = await api.delete(`/products/${id}`);
      if (data.message) alert(data.message);
      load();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to delete');
    }
  };

  return (
    <>
      <div className="admin-page-head">
        <div>
          <h1>Products</h1>
          <p>Add, edit, and remove items from your catalog.</p>
        </div>
        <button className="btn" onClick={() => { setError(''); setEditing('new'); }}>
          + Add product
        </button>
      </div>

      {loading ? (
        <p>Loading…</p>
      ) : products.length === 0 ? (
        <div className="empty">
          <h3>No products yet</h3>
          <p>Click “Add product” to create your first one.</p>
        </div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Category</th>
              <th>Variants & prices</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    {p.image_url
                      ? <img src={getImageUrl(p.image_url)} alt="" style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 8 }} />
                      : <div style={{ width: 40, height: 40, background: '#f4f7f4', borderRadius: 8, display: 'grid', placeItems: 'center' }}>🧺</div>}
                    <div>
                      <strong>{p.name}</strong>
                      {p.description && (
                        <div style={{ color: '#6b7a72', fontSize: 12 }}>
                          {p.description.slice(0, 60)}
                        </div>
                      )}
                    </div>
                  </div>
                </td>
                <td>{p.category_name || '—'}</td>
                <td>
                  <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                    {p.variants.map((v) => (
                      <li key={v.id} style={{ fontSize: 13, padding: '1px 0' }}>
                        {v.label} — <strong>{naira(v.price)}</strong> /{v.unit}{' '}
                        <span style={{ color: v.stock_qty > 0 ? '#166534' : '#991b1b' }}>
                          ({v.stock_qty})
                        </span>
                      </li>
                    ))}
                  </ul>
                </td>
                <td>
                  <span className={p.is_active ? 'badge on' : 'badge off'}>
                    {p.is_active ? 'Active' : 'Hidden'}
                  </span>
                </td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button className="btn secondary sm" onClick={() => { setError(''); setEditing(p); }}>Edit</button>{' '}
                  <button className="btn danger sm" onClick={() => onDelete(p.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {editing && (
        <ProductModal
          product={editing === 'new' ? null : editing}
          categories={categories}
          error={error}
          setError={setError}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
        />
      )}
    </>
  );
}

function ProductModal({ product, categories, onClose, onSaved, error, setError }) {
  const isNew = !product;
  const [form, setForm] = useState({
    name: product?.name || '',
    description: product?.description || '',
    image_url: product?.image_url || '',
    category_id: product?.category_id || '',
    is_active: product ? !!product.is_active : true,
  });
  const [variants, setVariants] = useState(
    product?.variants?.length
      ? product.variants.map((v) => ({
          id: v.id,
          label: v.label,
          price: (v.price / 100).toString(),
          unit: v.unit,
          stock_qty: v.stock_qty.toString(),
        }))
      : [emptyVariant()]
  );
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const setV = (i, key, value) =>
    setVariants((prev) => prev.map((v, idx) => (idx === i ? { ...v, [key]: value } : v)));

  const addVariant = () => setVariants((prev) => [...prev, emptyVariant()]);
  const removeVariant = (i) => setVariants((prev) => prev.filter((_, idx) => idx !== i));

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('image', file);

    try {
      const { data } = await api.post('/admin/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setForm({ ...form, image_url: data.url });
    } catch (err) {
      setError('Failed to upload image. Try again.');
    } finally {
      setUploading(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.name.trim()) return setError('Product name is required.');
    if (variants.length === 0) return setError('At least one variant is required.');

    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      image_url: form.image_url.trim() || null,
      category_id: form.category_id ? Number(form.category_id) : null,
      is_active: form.is_active ? 1 : 0,
      variants: variants.map((v) => ({
        id: v.id || null,
        label: v.label.trim(),
        price: Math.round(Number(v.price) * 100),
        unit: v.unit.trim(),
        stock_qty: Number(v.stock_qty) || 0,
      })),
    };

    for (const v of payload.variants) {
      if (!v.label || !v.unit || Number.isNaN(v.price) || v.price < 0) {
        return setError('Every variant needs a label, unit, and non-negative price.');
      }
    }

    setBusy(true);
    try {
      if (isNew) await api.post('/products', payload);
      else await api.put(`/products/${product.id}`, payload);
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
        <h2>{isNew ? 'Add product' : 'Edit product'}</h2>
        <p className="sub">
          {isNew ? 'Create a new item in your catalog.' : `Editing “${product.name}”.`}
        </p>

        {error && <div className="alert">{error}</div>}

        {/* The Datalist for Units */}
        <datalist id="unit-options">
          {STANDARD_UNITS.map((u) => (
            <option key={u.value} value={u.value}>{u.label}</option>
          ))}
        </datalist>

        <div className="form-row">
          <label>Name</label>
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
            placeholder="e.g. Local Rice (Ofada)"
          />
        </div>

        <div className="form-row two">
          <div>
            <label>Category</label>
            <select value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })}>
              <option value="">— None —</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label>Status</label>
            <select value={form.is_active ? '1' : '0'} onChange={(e) => setForm({ ...form, is_active: e.target.value === '1' })}>
              <option value="1">Active (visible)</option>
              <option value="0">Hidden</option>
            </select>
          </div>
        </div>

        <div className="form-row">
          <label>Product Image</label>
          
          {form.image_url && (
            <div style={{ marginBottom: 12 }}>
              <img 
                src={getImageUrl(form.image_url)} 
                alt="Preview" 
                style={{ width: 100, height: 100, objectFit: 'cover', borderRadius: 8, border: '1px solid #e8ece9' }} 
              />
            </div>
          )}

          <input 
            type="file" 
            accept="image/*" 
            onChange={handleImageUpload} 
            disabled={uploading}
            style={{ padding: '10px', border: '1px dashed #14804a', borderRadius: '8px', width: '100%', cursor: 'pointer' }}
          />
          
          {uploading && <p style={{ fontSize: 13, color: '#14804a', marginTop: 6, fontWeight: 600 }}>Uploading image…</p>}
          {form.image_url && !uploading && <p style={{ fontSize: 13, color: '#6b7a72', marginTop: 6 }}>✓ Image uploaded successfully</p>}
        </div>

        <div className="form-row">
          <label>Description (optional)</label>
          <textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Short description shown on the product page"
          />
        </div>

        <div className="form-row" style={{ marginTop: 20 }}>
          <label style={{ marginBottom: 10 }}>Variants & prices</label>
          <div className="variant-head">
            <span>Label</span>
            <span>Price (₦)</span>
            <span>Unit</span>
            <span>Stock</span>
            <span></span>
          </div>
          <div className="variant-list">
            {variants.map((v, i) => (
              <div key={i} className="variant">
                <input placeholder="50kg bag" value={v.label} onChange={(e) => setV(i, 'label', e.target.value)} required />
                <input placeholder="85000" type="number" min="0" step="0.01" value={v.price} onChange={(e) => setV(i, 'price', e.target.value)} required />
                
                {/* Unit Input with Auto-suggest */}
                <input 
                  list="unit-options"
                  placeholder="bag" 
                  value={v.unit} 
                  onChange={(e) => setV(i, 'unit', e.target.value)} 
                  required 
                />
                
                <input placeholder="25" type="number" min="0" value={v.stock_qty} onChange={(e) => setV(i, 'stock_qty', e.target.value)} />
                {variants.length > 1 ? (
                  <button type="button" className="remove-v" onClick={() => removeVariant(i)}>×</button>
                ) : <span />}
              </div>
            ))}
          </div>
          <button type="button" className="btn secondary sm" onClick={addVariant}>
            + Add another variant
          </button>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn" disabled={busy || uploading}>
            {busy ? 'Saving…' : 'Save product'}
          </button>
        </div>
      </form>
    </div>hhh
  );
}