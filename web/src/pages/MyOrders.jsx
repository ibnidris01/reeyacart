import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { naira } from '../utils/format';
import './MyOrders.css';

const STATUS_STEPS = ['pending', 'confirmed', 'packed', 'out_for_delivery', 'delivered'];

const STATUS_LABEL = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  packed: 'Packed',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export default function MyOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState(null);

  const loadOrders = () => {
    setLoading(true);
    api.get('/orders')
      .then((r) => setOrders(r.data.orders || []))
      .catch((err) => setError(err.response?.data?.error || 'Failed to load orders'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOrders();
  }, []);

  if (loading && orders.length === 0) return <div className="page-wrap"><p>Loading your orders…</p></div>;
  if (error) return <div className="page-wrap"><div className="alert">{error}</div></div>;

  if (orders.length === 0) {
    return (
      <div className="page-wrap">
        <h1>My orders</h1>
        <div className="empty-orders">
          <div className="empty-icon">🧾</div>
          <h3>No orders yet</h3>
          <p>Once you place an order, it will show up here.</p>
          <Link to="/products" className="btn-primary">Start shopping</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page-wrap">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1>My orders</h1>
          <p className="sub">{orders.length} order{orders.length === 1 ? '' : 's'}</p>
        </div>
        <button className="btn-outline" onClick={loadOrders} disabled={loading}>
          {loading ? 'Refreshing…' : '↻ Refresh'}
        </button>
      </div>

      <div className="orders-list">
        {orders.map((o) => (
          <OrderCard
            key={o.id}
            order={o}
            open={openId === o.id}
            onToggle={() => setOpenId(openId === o.id ? null : o.id)}
          />
        ))}
      </div>
    </div>
  );
}

function OrderCard({ order, open, onToggle }) {
  const itemsSummary = order.items.reduce((s, i) => s + i.qty, 0);
  
  // Find the index of the current status to highlight the timeline
  const currentStepIndex = STATUS_STEPS.indexOf(order.status);
  const isCancelled = order.status === 'cancelled';

  return (
    <article className={`order-card ${open ? 'open' : ''}`}>
      <button className="order-head" onClick={onToggle} type="button">
        <div className="order-head-left">
          <div className="order-id">Order #{order.id}</div>
          <div className="order-date">
            {new Date(order.created_at).toLocaleDateString('en-NG', {
              day: 'numeric', month: 'short', year: 'numeric',
            })}
          </div>
        </div>

        <div className="order-head-mid">
          <span className={`badge ${order.status}`}>
            {STATUS_LABEL[order.status] || order.status}
          </span>
          <span className={`badge ${order.payment_status === 'paid' ? 'paid' : 'unpaid'}`}>
            {order.payment_status}
          </span>
        </div>

        <div className="order-head-right">
          <div className="order-total">{naira(order.total)}</div>
          <div className="order-items-count">{itemsSummary} item{itemsSummary === 1 ? '' : 's'}</div>
        </div>

        <span className="order-chevron" aria-hidden>{open ? '▴' : '▾'}</span>
      </button>

      {open && (
        <div className="order-body">
          {/* Status Timeline */}
          {!isCancelled && (
            <div className="order-timeline">
              {STATUS_STEPS.map((step, index) => {
                const isCompleted = index <= currentStepIndex;
                const isCurrent = index === currentStepIndex;
                return (
                  <div key={step} className={`timeline-step ${isCompleted ? 'completed' : ''} ${isCurrent ? 'current' : ''}`}>
                    <div className="timeline-dot" />
                    <div className="timeline-label">{STATUS_LABEL[step]}</div>
                    {index < STATUS_STEPS.length - 1 && <div className="timeline-line" />}
                  </div>
                );
              })}
            </div>
          )}

          <div className="order-meta">
            <div>
              <span className="muted-label">
                {order.delivery_type === 'pickup' ? 'Pickup' : 'Delivery to'}
              </span>
              <div>{order.address || '—'}</div>
            </div>
            {order.payment_reference && (
              <div>
                <span className="muted-label">Reference</span>
                <div className="mono">{order.payment_reference}</div>
              </div>
            )}
          </div>

          <div className="order-items">
            {order.items.map((it, i) => (
              <div key={i} className="order-item">
                <div className="order-item-info">
                  <strong>{it.product_name}</strong>
                  <div className="muted">{it.variant_label}</div>
                </div>
                <div className="order-item-qty">{it.qty} × {naira(it.unit_price)}</div>
                <div className="order-item-sub">{naira(it.subtotal)}</div>
              </div>
            ))}
          </div>

          <div className="order-foot">
            <div className="sum-row">
              <span>Delivery</span>
              <span>{naira(order.delivery_fee || 0)}</span>
            </div>
            <div className="sum-row total">
              <span>Total</span>
              <strong>{naira(order.total)}</strong>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}