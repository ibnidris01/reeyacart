import { BrowserRouter, Routes, Route, Link, NavLink, Navigate, useLocation } from 'react-router-dom';
import VerifyEmail from './pages/VerifyEmail';
import Shop from './pages/Shop';
import Products from './pages/Products';
import ProductDetail from './pages/ProductDetail';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import Login from './pages/Login';
import Register from './pages/Register';
import MyOrders from './pages/MyOrders';
import Profile from './pages/profile';
import Dashboard from './pages/Admin/Dashboard';
import AdminLogin from './pages/Admin/AdminLogin';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider, useCart } from './context/CartContext';

/* ---------- Header ---------- */
function Header() {
  const { user, logout } = useAuth();
  const { count } = useCart();

  const linkCls = ({ isActive }) =>
    isActive ? 'header-nav-link active' : 'header-nav-link';

  return (
    <header className="app-header">
      <Link to="/" className="app-header-logo">
        <span>🛒</span> Riyacart
      </Link>

      <nav className="header-nav">
        <NavLink to="/" end className={linkCls}>Home</NavLink>
        <NavLink to="/products" className={linkCls}>Products</NavLink>
        {user && <NavLink to="/orders" className={linkCls}>My Orders</NavLink>}
        {user && <NavLink to="/profile" className={linkCls}>Profile</NavLink>}
      </nav>

      <div className="app-header-actions">
        <NavLink to="/cart" className="header-cart">
          <span>🛒</span>
          <span className="header-cart-text">Cart</span>
          {count > 0 && <span className="header-cart-badge">{count}</span>}
        </NavLink>

        {user ? (
          <>
            <span className="header-user">Hi, {user.name.split(' ')[0]}</span>
            <button
              type="button"
              className="header-btn header-btn-ghost"
              onClick={logout}
            >
              Logout
            </button>
          </>
        ) : (
          <>
            <Link to="/login" className="header-btn header-btn-ghost">Sign in</Link>
            <Link to="/register" className="header-btn header-btn-solid">
              Create account
            </Link>
          </>
        )}
      </div>
    </header>
  );
}

/* ---------- Bottom tab bar (mobile only, via CSS) ---------- */
function BottomNav() {
  const { user } = useAuth();
  const tabCls = ({ isActive }) => `bottom-tab ${isActive ? 'active' : ''}`;

  return (
    <nav className="bottom-nav">
      <NavLink to="/" end className={tabCls}>
        <span className="bottom-icon">🏠</span>
        <span className="bottom-label">Home</span>
      </NavLink>
      <NavLink to="/products" className={tabCls}>
        <span className="bottom-icon">🥬</span>
        <span className="bottom-label">Products</span>
      </NavLink>
      <NavLink to={user ? '/orders' : '/login'} className={tabCls}>
        <span className="bottom-icon">🧾</span>
        <span className="bottom-label">Orders</span>
      </NavLink>
      <NavLink to={user ? '/profile' : '/login'} className={tabCls}>
        <span className="bottom-icon">👤</span>
        <span className="bottom-label">Profile</span>
      </NavLink>
    </nav>
  );
}

/* ---------- Guards ---------- */
function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

function RequireAdmin({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user || user.role !== 'admin') return <Navigate to="/staff-login" replace />;
  return children;
}

/* ---------- Customer layout ---------- */
function CustomerLayout() {
  return (
    <>
      <Header />
      <main className="app-main">
        <Routes>
          <Route path="/" element={<Shop />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/:id" element={<ProductDetail />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route path="/cart" element={<RequireAuth><Cart /></RequireAuth>} />
          <Route path="/checkout" element={<RequireAuth><Checkout /></RequireAuth>} />
          <Route path="/orders" element={<RequireAuth><MyOrders /></RequireAuth>} />
          <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <BottomNav />
    </>
  );
}

/* ---------- Admin layout ---------- */
function AdminLayout() {
  return (
    <Routes>
      <Route path="/staff-login" element={<AdminLogin />} />
      <Route path="/admin/*" element={<RequireAdmin><Dashboard /></RequireAdmin>} />
    </Routes>
  );
}

/* ---------- Root ---------- */
function Root() {
  const { pathname } = useLocation();
  const isAdminArea = pathname.startsWith('/admin') || pathname.startsWith('/staff-login');
  return isAdminArea ? <AdminLayout /> : <CustomerLayout />;
}

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Root />
        </BrowserRouter>
      </CartProvider>
    </AuthProvider>
  );
}