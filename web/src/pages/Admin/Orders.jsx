import { useEffect, useState } from 'react';
import api from '../../api/client';
import { naira } from '../../utils/format';
import './Admin.css';

const FILTERS = [
  { label: 'All', value: '' },
  { label: 'Pending', value: 'pending' },
  { label: 'Confirmed', value: 'confirmed' },
  { label: 'Packed', value: 'packed' },
  { label: 'Out for delivery', value: 'out_for_delivery' },
  { label: 'Delivered', value: 'delivered' },
  { label: 'Cancelled', value: 'cancelled' },
];

export default function AdminOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');

  const load = () => {
    setLoading(true);
    api.get('/admin/orders', { params: filter ? { status: filter } : {} })
      .then((r) => setOrders(r.data.orders || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [filter]);

  // Function to update the status via the API
  const updateStatus = async (id, newStatus) => {
    try {
      // Update the UI instantly for a snappy feel
      setOrders((prev) =>
        prev.map((o) => (o.id === id ? { ...o, status: newStatus } : o))
      );
      
      // Send the update to the backend
      await api.patch(`/admin/orders/${id}`, { status: newStatus });
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to update status');
      load(); // Revert if it fails
    }
  };

  return (
    <>
      <div className="admin-page-head">
        <div>
          <h1>Orders</h1>
          <p>Track customer orders and update their status.</p>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 18, flexWrap: 'wrap' }}>
        {FILTERS.map((f) => (
          <button
            key={f.value}
            className={filter === f.value ? 'btn sm' : 'btn ghost sm'}
            onClick={() => setFilter(f.value)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p>Loading…</p>
      ) : orders.length === 0 ? (
        <div className="empty">
          <h3>No orders {filter ? `with status "${filter}"` : 'yet'}</h3>
          <p>New orders will appear here after customers check out.</p>
        </div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>#</th>
              <th>Customer</th>
              <th>Total</th>
              <th>Payment</th>
              <th>Current Status</th>
              <th>Update Status</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td><strong>#{o.id}</strong></td>
                <td>{o.customer_name}</td>
                <td className="num">{naira(o.total)}</td>
                <td>
                  <span className={o.payment_status === 'paid' ? 'badge paid' : 'badge unpaid'}>
                    {o.payment_status}
                  </span>
                </td>
                <td>
                  <span className={`badge ${o.status}`}>
                    {o.status.replace('_', ' ')}
                  </span>
                </td>
                <td>
                  <select
                    value={o.status}
                    onChange={(e) => updateStatus(o.id, e.target.value)}
                    style={{
                      padding: '6px 10px',
                      borderRadius: '8px',
                      border: '1px solid #e8ece9',
                      fontSize: '13px',
                      background: '#fff',
                      cursor: 'pointer',
                    }}
                  >
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="packed">Packed</option>
                    <option value="out_for_delivery">Out for delivery</option>
                    <option value="delivered">Delivered</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </td>
                <td style={{ fontSize: 12, color: '#6b7a72' }}>
                  {new Date(o.created_at).toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}