import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import { naira } from '../../utils/format';
import './Admin.css';

export default function Overview() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/admin/stats')
      .then((r) => setStats(r.data))
      .catch((err) => setError(err.response?.data?.error || 'Failed to load stats'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p>Loading…</p>;
  if (error) return <div className="alert">{error}</div>;

  return (
    <>
      <div className="admin-page-head">
        <div>
          <h1>Overview</h1>
          <p>Snapshot of your store.</p>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat">
          <h4>Revenue (paid)</h4>
          <strong>{naira(stats.revenuePaid)}</strong>
          <div className="delta">All-time paid orders</div>
        </div>
        <div className="stat">
          <h4>Orders today</h4>
          <strong>{stats.ordersToday}</strong>
          <div className="delta">{stats.ordersAll} total</div>
        </div>
        <div className="stat">
          <h4>Pending orders</h4>
          <strong>{stats.pending}</strong>
          <div className="delta">Awaiting confirmation</div>
        </div>
        <div className="stat">
          <h4>Products</h4>
          <strong>{stats.products}</strong>
          <div className="delta">{stats.activeProducts} active</div>
        </div>
        {stats.lowStock > 0 && (
          <div className="stat warn">
            <h4>Low stock</h4>
            <strong>{stats.lowStock}</strong>
            <div className="delta">Variants with ≤ 5 units</div>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <Link to="/admin/products" className="btn">📦 Manage products</Link>
        <Link to="/admin/categories" className="btn secondary">🏷️ Manage categories</Link>
        <Link to="/admin/orders" className="btn secondary">🧾 View orders</Link>
      </div>
    </>
  );
}