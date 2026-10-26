import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { naira } from '../utils/format';
import './Shop.css';

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addItem } = useCart();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [variantId, setVariantId] = useState(null);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    setLoading(true);
    api.get(`/products/${id}`)
      .then((r) => {
        setProduct(r.data.product);
        setVariantId(r.data.product.variants[0]?.id || null);
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="page-wrap"><p>Loading…</p></div>;
  if (!product) {
    return (
      <div className="page-wrap">
        <h2>Product not found</h2>
        <Link to="/products" className="link">← Back to products</Link>
      </div>
    );
  }

  const variant = product.variants.find((v) => v.id === variantId);

  const onAdd = () => {
    if (!user) return navigate('/login');
    if (!variant) return;
    addItem(product, variant, qty);
    navigate('/cart');
  };

  return (
    <div className="shop">
      <div className="page-wrap" style={{ paddingTop: 28 }}>
        <Link to="/products" className="link">← Back to products</Link>

        <div className="product-detail">
          <div className="product-visual">
            {product.image_url ? (
              <img
                src={product.image_url}
                alt={product.name}
                style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 20 }}
              />
            ) : (
              <span>🧺</span>
            )}
          </div>

          <div className="product-info">
            <h1>{product.name}</h1>
            {product.description && <p className="product-desc">{product.description}</p>}

            <div className="product-price">
              {variant ? naira(variant.price) : '—'}
              {variant && <span className="muted"> / {variant.unit}</span>}
            </div>

            {product.variants.length > 1 && (
              <div style={{ marginBottom: 18 }}>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 8 }}>
                  Size / option
                </label>
                <div className="chips">
                  {product.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      className={v.id === variantId ? 'chip active' : 'chip'}
                      onClick={() => setVariantId(v.id)}
                    >
                      {v.label} — {naira(v.price)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <p className="stock-note">
              {variant?.stock_qty > 0
                ? `In stock — ${variant.stock_qty} available`
                : 'Out of stock'}
            </p>

            {user ? (
              <>
                <div className="qty-row">
                  <span>Quantity</span>
                  <div className="qty">
                    <button onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
                    <input
                      type="number"
                      value={qty}
                      min={1}
                      onChange={(e) => setQty(Math.max(1, +e.target.value || 1))}
                    />
                    <button onClick={() => setQty((q) => q + 1)}>+</button>
                  </div>
                </div>
                <button
                  className="btn-primary"
                  style={{ maxWidth: 320 }}
                  onClick={onAdd}
                  disabled={!variant?.stock_qty}
                >
                  {variant?.stock_qty ? `Add ${qty} to cart` : 'Out of stock'}
                </button>
              </>
            ) : (
              <div className="signin-box">
                <p>Sign in to add items to your cart and place an order.</p>
                <div style={{ display: 'flex', gap: 10 }}>
                  <Link to="/login" className="btn-primary" style={{ textAlign: 'center', maxWidth: 160 }}>
                    Sign in
                  </Link>
                  <Link to="/register" className="btn-outline" style={{ maxWidth: 160 }}>
                    Create account
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}