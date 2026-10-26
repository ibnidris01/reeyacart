import { NavLink, Route, Routes } from 'react-router-dom';
import Overview from './Overview';
import AdminProducts from './Products';
import AdminCategories from './Categories';
import AdminOrders from './Orders';
import './Admin.css';

export default function Dashboard() {
  const linkCls = ({ isActive }) => (isActive ? 'active' : '');

  return (
    <div className="admin-shell">
      <aside className="admin-side">
        <div className="brand">
          <span>🛒</span> Riyacart Admin
        </div>
        <NavLink to="/admin" end className={linkCls}>📊 Overview</NavLink>
        <NavLink to="/admin/products" className={linkCls}>📦 Products</NavLink>
        <NavLink to="/admin/categories" className={linkCls}>🏷️ Categories</NavLink>
        <NavLink to="/admin/orders" className={linkCls}>🧾 Orders</NavLink>

        <div className="spacer" />

        <a href="/" className="foot" style={{ color: '#cbd5c1' }}>🌐 View store</a>
      </aside>

      <main className="admin-main">
        <Routes>
          <Route index element={<Overview />} />
          <Route path="products" element={<AdminProducts />} />
          <Route path="categories" element={<AdminCategories />} />
          <Route path="orders" element={<AdminOrders />} />
        </Routes>
      </main>
    </div>
  );
}