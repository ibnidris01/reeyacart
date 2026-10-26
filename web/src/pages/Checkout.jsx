import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { usePaystackPayment } from 'react-paystack';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { naira } from '../utils/format';
import './Checkout.css';

export default function Checkout() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { items, subtotal, clear } = useCart();

  const [deliveryType, setDeliveryType] = useState('delivery');
  const [address, setAddress] = useState(user?.address || '');
  const [coords, setCoords] = useState({
    latitude: user?.latitude ?? null,
    longitude: user?.longitude ?? null,
  });
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [paymentConfig, setPaymentConfig] = useState(null);

  const deliveryFee = deliveryType === 'pickup' ? 0 : 50000;
  const total = subtotal + deliveryFee;

  useEffect(() => {
    if (items.length === 0 && !paymentConfig) navigate('/cart', { replace: true });
  }, [items.length, paymentConfig, navigate]);

  const useMyLocation = () => {
    setGeoError('');
    if (!navigator.geolocation) {
      setGeoError('Location is not available on this device.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        setGeoError(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission denied.'
            : 'Could not get location.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const summaryRows = useMemo(
    () => items.map((i) => ({ ...i, lineTotal: i.price * i.qty })),
    [items]
  );

  const onPay = async () => {
    setError('');
    if (deliveryType === 'delivery' && !address.trim()) {
      setError('Please enter a delivery address.');
      return;
    }

    const publicKey = import.meta.env.VITE_PAYSTACK_PUBLIC_KEY;
    if (!publicKey || !publicKey.startsWith('pk_')) {
      setError('Paystack public key is missing or invalid. Check web/.env.');
      return;
    }

    setBusy(true);
    try {
      const { data } = await api.post('/orders', {
        items: items.map((i) => ({ variantId: i.variantId, qty: i.qty })),
        deliveryType,
        address: address.trim() || null,
        latitude: coords.latitude,
        longitude: coords.longitude,
      });

      setPaymentConfig({
        publicKey,
        email: user.email,
        amount: data.total,
        reference: data.reference,
        access_code: data.access_code,
      });
    } catch (err) {
      setError(err.response?.data?.error || 'Could not start checkout.');
      setBusy(false);
    }
  };

  if (items.length === 0 && !paymentConfig) return null;

  return (
    <div className="checkout-page">
      <h1>Checkout</h1>

      <div className="checkout-layout">
        <div className="checkout-main">
          {error && <div className="alert">{error}</div>}

          <section className="checkout-card">
            <h2>Delivery method</h2>
            <div className="radio-row">
              <label className={deliveryType === 'delivery' ? 'radio active' : 'radio'}>
                <input
                  type="radio"
                  checked={deliveryType === 'delivery'}
                  onChange={() => setDeliveryType('delivery')}
                />
                <div>
                  <strong>🚚 Delivery</strong>
                  <span>Delivered to your address — ₦500</span>
                </div>
              </label>
              <label className={deliveryType === 'pickup' ? 'radio active' : 'radio'}>
                <input
                  type="radio"
                  checked={deliveryType === 'pickup'}
                  onChange={() => setDeliveryType('pickup')}
                />
                <div>
                  <strong>🏬 Pickup</strong>
                  <span>Pick up at our hub — free</span>
                </div>
              </label>
            </div>
          </section>

          {deliveryType === 'delivery' && (
            <section className="checkout-card">
              <h2>Delivery address</h2>

              <div className="field">
                <label>Street, building, apartment, landmark</label>
                <textarea
                  rows={3}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Flat 3, 12 Broad Street, Lagos Island, Lagos"
                />
              </div>

              <div className="loc-row">
                <button
                  type="button"
                  className="btn-outline"
                  onClick={useMyLocation}
                  disabled={locating}
                >
                  {locating ? 'Getting location…' : '📍 Use my current location'}
                </button>
                {coords.latitude != null && (
                  <span className="loc-badge">
                    ✓ Location saved ({coords.latitude.toFixed(4)}, {coords.longitude.toFixed(4)})
                  </span>
                )}
              </div>
              {geoError && <p className="error-text">{geoError}</p>}
            </section>
          )}

          <section className="checkout-card">
            <h2>Payment</h2>
            <p className="muted">
              You'll be redirected to Paystack to pay with card, bank transfer, or USSD.
            </p>
            <div className="paystack-badges">
              <span>💳 Card</span>
              <span>🏦 Transfer</span>
              <span>📱 USSD</span>
            </div>
          </section>
        </div>

        <aside className="checkout-summary">
          <h2>Your order</h2>

          <ul className="summary-items">
            {summaryRows.map((i) => (
              <li key={i.variantId}>
                <div>
                  <strong>{i.name}</strong>
                  <span className="muted"> · {i.label}</span>
                  <div className="muted small">
                    {i.qty} × {naira(i.price)}
                  </div>
                </div>
                <span>{naira(i.lineTotal)}</span>
              </li>
            ))}
          </ul>

          <div className="sum-row">
            <span>Subtotal</span>
            <strong>{naira(subtotal)}</strong>
          </div>
          <div className="sum-row">
            <span>Delivery</span>
            <strong>{naira(deliveryFee)}</strong>
          </div>
          <div className="sum-row total">
            <span>Total</span>
            <strong>{naira(total)}</strong>
          </div>

          {paymentConfig ? (
            <PaystackLauncher
              config={paymentConfig}
              onSuccess={() => {
                clear();
                navigate(
                  `/checkout/success?reference=${paymentConfig.reference}`,
                  { replace: true }
                );
              }}
              onClose={() => {
                setPaymentConfig(null);
                setBusy(false);
                setError(
                  'Payment cancelled. Your order is saved — you can retry from My Orders.'
                );
              }}
            />
          ) : (
            <button className="pay-btn" onClick={onPay} disabled={busy}>
              {busy ? 'Starting payment…' : `Pay ${naira(total)}`}
            </button>
          )}

          <Link to="/cart" className="back-link">← Back to cart</Link>
        </aside>
      </div>
    </div>
  );
}

/* ------------------- Isolated Paystack launcher -------------------
   Only mounted once we have a real public key + reference.
   This prevents react-paystack from crashing on a placeholder config.
----------------------------------------------------------------- */
function PaystackLauncher({ config, onSuccess, onClose }) {
  const initializePayment = usePaystackPayment(config);

  useEffect(() => {
    initializePayment({ onSuccess, onClose });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="pay-loading">
      <div className="spinner" />
      <p>Opening Paystack…</p>
    </div>
  );
}