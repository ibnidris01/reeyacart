import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { naira, getImageUrl } from '../utils/format';
import './Shop.css';

export default function Products() {
  const [params, setParams] = useSearchParams();
  const activeCat = params.get('cat') || '';
  const [search, setSearch] = useState(params.get('q') || '');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/categories').then((r) => setCategories(r.data.categories));
  }, []);

  useEffect(() => {
    setLoading(true);
    api.get('/products', { params: { cat: activeCat || undefined, q: search || undefined } })
      .then((r) => setProducts(r.data.products))
      .finally(() => setLoading(false));
  }, [activeCat, search]);

  const setCat = (slug) => {
    const next = new URLSearchParams(params);
    if (!slug) next.delete('cat');
    else next.set('cat', slug);
    setParams(next);
  };

  return (
    <div className="shop">
      <section className="section" style={{ paddingTop: 32 }}>
        <div className="section-head"><h2>All products</h2></div>

        <form className="hero-search" onSubmit={(e) => e.preventDefault()} style={{ marginBottom: 20, boxShadow: 'none', border: '1px solid #e8ece9' }}>
          <input
            type="text"
            placeholder="Search products…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && <button type="button" onClick={() => setSearch('')} style={{ background: '#14261c' }}>Clear</button>}
        </form>

        <div className="chips" style={{ marginBottom: 24 }}>
          <button className={!activeCat ? 'chip active' : 'chip'} onClick={() => setCat('')}>All</button>
          {categories.map((c) => (
            <button
              key={c.id}
              className={activeCat === c.slug ? 'chip active' : 'chip'}
              onClick={() => setCat(c.slug)}
            >
              {c.name}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="empty"><p>Loading…</p></div>
        ) : products.length === 0 ? (
          <div className="empty"><p>No products match your filters.</p></div>
        ) : (
          <div className="grid">
            {products.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        )}
      </section>
    </div>
  );
}

function ProductCard({ product }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const fromVariant = product.variants?.[0];

  return (
    <Link to={`/products/${product.id}`} className="card">
      <div className="card-img">
        {product.image_url
          ? <img src={getImageUrl(product.image_url)} alt={product.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : <span>🧺</span>}
      </div>
      <div className="card-body">
        <h3>{product.name}</h3>
        <p className="muted">{fromVariant ? fromVariant.label : 'No variants'}</p>
        <div className="card-foot">
          <div>
            <strong>{fromVariant ? naira(fromVariant.price) : '—'}</strong>
            {fromVariant && <span className="muted"> / {fromVariant.unit}</span>}
          </div>
          {user ? (
            <button className="add" onClick={(e) => { e.preventDefault(); navigate(`/products/${product.id}`); }}>→</button>
          ) : (
            <span className="signin-hint">Sign in</span>
          )}
        </div>
      </div>
    </Link>
  );
}