import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { naira, getImageUrl } from '../utils/format';
import './shop.css';

export default function Shop() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/products'), api.get('/categories')])
      .then(([p, c]) => {
        setProducts(p.data.products || []);
        setCategories(c.data.categories || []);
      })
      .catch((err) => {
        console.error(err);
        setError(err.response?.data?.error || err.message || 'Failed to load products');
      })
      .finally(() => setLoading(false));
  }, []);

  const onSearch = (e) => {
    e.preventDefault();
    const q = search.trim();
    navigate(q ? `/products?q=${encodeURIComponent(q)}` : '/products');
  };

  const featured = products.slice(0, 8);

  return (
    <div className="shop">
      <section className="hero">
        <div className="hero-inner">
          <span className="hero-badge">🚚 Same-day delivery in Lagos</span>
          <h1>Fresh foodstuff, <span>delivered</span> to your door.</h1>
          <p>Buy rice, beans, garri, oils and more at fair market prices.</p>
          <form className="hero-search" onSubmit={onSearch}>
            <input
              type="text"
              placeholder="Search for rice, beans, palm oil…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button type="submit">Search</button>
          </form>
        </div>
      </section>

      {categories.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2>Shop by category</h2>
            <Link to="/products" className="link">See all products →</Link>
          </div>
          <div className="chips">
            {categories.map((c) => (
              <Link key={c.id} to={`/products?cat=${c.slug}`} className="chip">
                {c.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="section">
        <div className="section-head">
          <h2>Featured this week</h2>
          <Link to="/products" className="link">View all →</Link>
        </div>

        {loading ? (
          <div className="empty"><p>Loading…</p></div>
        ) : error ? (
          <div className="empty">
            <p style={{ color: '#b91c1c' }}>{error}</p>
          </div>
        ) : featured.length === 0 ? (
          <div className="empty">
            <p>No products yet. The admin hasn't added any stock.</p>
          </div>
        ) : (
          <div className="grid">
            {featured.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        )}
      </section>

      <section className="trust">
        <div><span>🛒</span><h3>Order online</h3><p>Create an account, pick your items, pay with Paystack.</p></div>
        <div><span>📦</span><h3>We pack fresh</h3><p>Every item is checked and packed on the day of delivery.</p></div>
        <div><span>🚚</span><h3>Delivered fast</h3><p>Same-day in Lagos. Next-day nationwide.</p></div>
      </section>
    </div>
  );
}

function ProductCard({ product }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const fromVariant = product.variants?.[0];
  const priceLabel = fromVariant ? naira(fromVariant.price) : '—';

  return (
    <Link to={`/products/${product.id}`} className="card">
      <div className="card-img">
        {product.image_url ? (
          <img src={getImageUrl(product.image_url)} alt={product.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <span>🧺</span>
        )}
      </div>
      <div className="card-body">
        <h3>{product.name}</h3>
        <p className="muted">
          {product.variants?.length > 1 ? `${product.variants.length} options` : fromVariant?.label || 'No variants'}
        </p>
        <div className="card-foot">
          <div>
            <strong>{priceLabel}</strong>
            {fromVariant && <span className="muted"> / {fromVariant.unit}</span>}
          </div>
          {user ? (
            <button className="add" title="View options" onClick={(e) => { e.preventDefault(); navigate(`/products/${product.id}`); }}>→</button>
          ) : (
            <span className="signin-hint">Sign in</span>
          )}
        </div>
      </div>
    </Link>
  );
}