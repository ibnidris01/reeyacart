import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { naira } from '../utils/format';
import './Cart.css';

export default function Cart() {
  const { items, setQty, removeItem, subtotal, count, clear } = useCart();

  if (items.length === 0) {
    return (
      <div className="cart-page">
        <div className="cart-empty">
          <div className="icon">🛒</div>
          <h2>Your cart is empty</h2>
          <p>Add some fresh foodstuff to get started.</p>
          <Link to="/products">Browse products</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="cart-page">
      <div className="cart-head">
        <h1>Your cart</h1>
        <p>{count} item{count === 1 ? '' : 's'}</p>
      </div>

      <div className="cart-layout">
        <div className="cart-list">
          {items.map((item) => (
            <CartRow
              key={item.variantId}
              item={item}
              setQty={setQty}
              removeItem={removeItem}
            />
          ))}

          <div className="cart-actions">
            <Link to="/products" className="continue">← Continue shopping</Link>
            <button className="clear" onClick={clear}>Clear cart</button>
          </div>
        </div>

        <aside className="cart-summary">
          <h2>Order summary</h2>
          <div className="sum-row">
            <span>Subtotal</span>
            <strong>{naira(subtotal)}</strong>
          </div>
          <div className="sum-row muted">
            <span>Delivery</span>
            <span>Calculated at checkout</span>
          </div>
          <div className="sum-row total">
            <span>Total</span>
            <strong>{naira(subtotal)}</strong>
          </div>

          <Link to="/checkout" className="checkout-btn">
            Proceed to checkout
          </Link>
          <p className="checkout-note">
            Secure payment via Paystack · Card, transfer, USSD
          </p>
        </aside>
      </div>
    </div>
  );
}

function CartRow({ item, setQty, removeItem }) {
  const max = item.stock_qty || 999;
  const lineTotal = item.price * item.qty;
  const atMax = item.qty >= max;

  const changeQty = (delta) => {
    const next = item.qty + delta;
    if (next < 1) return;
    if (next > max) return;
    setQty(item.variantId, next);
  };

  const onInputChange = (e) => {
    const v = parseInt(e.target.value, 10);
    if (Number.isNaN(v)) return;
    setQty(item.variantId, Math.max(1, Math.min(v, max)));
  };

  return (
    <div className="cart-row">
      <Link to={`/products/${item.productId}`} className="cart-thumb">
        {item.image_url
          ? <img src={item.image_url} alt={item.name} />
          : '🧺'}
      </Link>

      <div className="cart-info">
        <h3>
          <Link to={`/products/${item.productId}`}>{item.name}</Link>
        </h3>
        <p className="variant">{item.label}</p>
        <p className="unit-price">{naira(item.price)} / {item.unit}</p>
      </div>

      <div className="cart-qty">
        <button
          type="button"
          onClick={() => changeQty(-1)}
          disabled={item.qty <= 1}
          aria-label="Decrease quantity"
        >
          −
        </button>
        <input
          type="number"
          min="1"
          max={max}
          value={item.qty}
          onChange={onInputChange}
          aria-label="Quantity"
        />
        <button
          type="button"
          onClick={() => changeQty(1)}
          disabled={atMax}
          aria-label="Increase quantity"
        >
          +
        </button>
      </div>

      <div className="cart-total">
        <strong>{naira(lineTotal)}</strong>
        <button
          className="remove"
          onClick={() => removeItem(item.variantId)}
        >
          Remove
        </button>
      </div>
    </div>
  );
}