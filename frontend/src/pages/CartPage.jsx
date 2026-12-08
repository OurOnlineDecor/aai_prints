import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ShoppingBag, Trash2, Plus, Minus, Lock, ShieldCheck, CreditCard } from 'lucide-react';
import { useWishlist } from '../context/WishlistContext';
import { calculateCartTotals, parsePrice } from '../utils/shipping';
import SeoHead from '../components/SeoHead';
import './CartPage.css';

export default function CartPage({
  onNavigateHome,
  onNavigateShop,
  onNavigateCheckout,
  onSelectProduct,
}) {
  const navigate = useNavigate();
  const handleHome = onNavigateHome || (() => navigate('/'));
  const handleShop = onNavigateShop || (() => navigate('/shop'));
  const handleCheckout = onNavigateCheckout || (() => navigate('/checkout'));
  const handleProductSelect = onSelectProduct || ((item) => {
    if (!item) return;
    const slug = item.slug || String(item.id || item._id);
    navigate(`${item.isWholesale ? '/b2b' : '/product'}/${slug}`);
  });

  const {
    cart,
    cartCount,
    updateCartQuantity,
    removeFromCart,
    clearCart,
  } = useWishlist();

  // Clear Cart confirmation dialog state
  const [showClearModal, setShowClearModal] = useState(false);

  // Frontend-only Checkout notice state
  const [showCheckoutNotice, setShowCheckoutNotice] = useState(false);

  // Calculations based strictly on actual product data & pack-specific delivery rules
  const {
    subtotal,
    totalSavings,
    retailShippingFee,
    b2bShippingFee,
    shippingFee,
    hasRetailItems,
    hasWholesaleItems,
    isFreeRetailShipping,
  } = calculateCartTotals(cart);

  const finalTotal = subtotal + shippingFee;

  const handleDecrease = (item) => {
    const currentQty = item.quantity || 1;
    if (currentQty > 1) {
      updateCartQuantity(item.cartItemId || item.id, currentQty - 1);
    }
  };

  const handleIncrease = (item) => {
    const currentQty = item.quantity || 1;
    updateCartQuantity(item.cartItemId || item.id, currentQty + 1);
  };

  const handleManualQty = (item, val) => {
    const parsed = parseInt(val, 10);
    if (!isNaN(parsed) && parsed >= 1) {
      updateCartQuantity(item.cartItemId || item.id, parsed);
    }
  };

  const handleRemove = (item) => {
    removeFromCart(item.cartItemId || item.id);
  };

  const handleConfirmClear = () => {
    clearCart();
    setShowClearModal(false);
  };

  const handleGoToProduct = (item) => {
    handleProductSelect(item);
  };

  return (
    <div className="cart-page">
      <SeoHead title="Shopping Cart | Aai Prints" noindex />
      {/* ── 1. Breadcrumbs ── */}
      <nav className="cart-breadcrumb" aria-label="Breadcrumb">
        <div className="cart-container">
          <button type="button" className="breadcrumb-link" onClick={handleHome}>
            Home
          </button>
          <span className="breadcrumb-separator">/</span>
          <button type="button" className="breadcrumb-link" onClick={handleShop}>
            Shop
          </button>
          <span className="breadcrumb-separator">/</span>
          <span className="breadcrumb-current">Shopping Cart</span>
        </div>
      </nav>

      <div className="cart-container">
        {/* ── 2. Page Header ── */}
        <header className="cart-page-header">
          <div className="cart-page-header-text">
            <h1 className="cart-page-title">Shopping Cart</h1>
            <span className="cart-page-count-badge">
              {cartCount} {cartCount === 1 ? 'item' : 'items'}
            </span>
          </div>

          {cart.length > 0 && (
            <button
              type="button"
              className="cart-clear-trigger-btn"
              onClick={() => setShowClearModal(true)}
              aria-label="Clear all items from cart"
            >
              Clear Cart
            </button>
          )}
        </header>

        {/* ── 3. Content Area ── */}
        {cart.length === 0 ? (
          /* Empty Cart State */
          <div className="cart-empty-card">
            <div className="cart-empty-icon" aria-hidden="true">
              <ShoppingBag size={44} strokeWidth={1.5} />
            </div>
            <h2 className="cart-empty-title">Your Cart Is Empty</h2>
            <p className="cart-empty-desc">
              You haven't added any home decor pieces to your cart yet. Explore our spiritual idols, illuminated frames, and designer wall art.
            </p>
            <button
              type="button"
              className="cart-empty-cta-btn"
              onClick={handleShop}
            >
              Continue Shopping
            </button>
          </div>
        ) : (
          /* Cart Grid: Items (Left) + Order Summary (Right) */
          <div className="cart-page-layout">

            {/* Left: Cart Items List */}
            <div className="cart-items-section">
              <div className="cart-items-list">
                <AnimatePresence initial={false}>
                  {cart.map((item) => {
                    const qty = item.quantity || 1;
                    const unitPrice = parsePrice(item.price);
                    const itemSubtotal = unitPrice * qty;
                    const itemKey = item.cartItemId || (item.variantId ? `${item.id}-${item.variantId}` : String(item.id));
                    const hasImage = Boolean(item.image && !item.image.includes('placeholder'));

                    // Discount calculation if originalPrice exists
                    let itemDiscountPercent = null;
                    if (item.originalPrice && item.price) {
                      const orig = parsePrice(item.originalPrice);
                      if (orig > unitPrice) {
                        itemDiscountPercent = Math.round(((orig - unitPrice) / orig) * 100);
                      }
                    }

                    return (
                      <motion.article
                        key={itemKey}
                        className="cart-item-card"
                        aria-label={item.name}
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: 30, transition: { duration: 0.2 } }}
                        transition={{ duration: 0.2 }}
                      >
                        {/* Product Image */}
                        <div
                          className="cart-item-img-wrap"
                          onClick={() => handleGoToProduct(item)}
                          role="button"
                          tabIndex={0}
                          aria-label={`View ${item.name}`}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleGoToProduct(item);
                            }
                          }}
                        >
                          {hasImage ? (
                            <img
                              src={item.image}
                              alt={item.name}
                              className="cart-item-img"
                              loading="lazy"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                          ) : (
                            <div className="cart-item-img-empty" aria-hidden="true" />
                          )}
                        </div>

                        {/* Product Details */}
                        <div className="cart-item-details">
                          <div className="cart-item-main-info">
                            {item.category && (
                              <span className="cart-item-cat">{item.category}</span>
                            )}
                            <h3
                              className="cart-item-name"
                              onClick={() => handleGoToProduct(item)}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  handleGoToProduct(item);
                                }
                              }}
                            >
                              {item.name}
                            </h3>

                            {(item.selectedVariant?.label || item.variantName || item.variant) && (
                              <div className="cart-item-variant">
                                {item.isWholesale ? 'Pack: ' : 'Option: '}
                                <strong>{item.selectedVariant?.label || item.variantName || item.variant}</strong>
                              </div>
                            )}
                            {item.isWholesale && (
                              <div className="cart-item-variant" style={{ color: '#0f766e' }}>
                                Pack Delivery:{' '}
                                <strong>
                                  {Number(item.deliveryCharge) > 0
                                    ? `₹${Number(item.deliveryCharge).toLocaleString('en-IN')} / pack`
                                    : 'Free'}
                                </strong>
                              </div>
                            )}

                            <div className="cart-item-price-row">
                              <span className="cart-item-unit-price">₹{item.price}</span>
                              {item.originalPrice && (
                                <span className="cart-item-orig-price">₹{item.originalPrice}</span>
                              )}
                              {itemDiscountPercent && (
                                <span className="cart-item-discount">{itemDiscountPercent}% OFF</span>
                              )}
                            </div>
                          </div>

                          {/* Controls & Subtotal */}
                          <div className="cart-item-actions-row">
                            <div className="cart-item-qty-control" aria-label="Quantity selector">
                              <button
                                type="button"
                                className="cart-qty-btn"
                                onClick={() => handleDecrease(item)}
                                disabled={qty <= 1}
                                aria-label={`Decrease quantity of ${item.name}`}
                              >
                                <Minus size={13} strokeWidth={2.5} />
                              </button>
                              <input
                                type="number"
                                className="cart-qty-input"
                                value={qty}
                                min="1"
                                onChange={(e) => handleManualQty(item, e.target.value)}
                                aria-label="Item quantity"
                              />
                              <button
                                type="button"
                                className="cart-qty-btn"
                                onClick={() => handleIncrease(item)}
                                aria-label={`Increase quantity of ${item.name}`}
                              >
                                <Plus size={13} strokeWidth={2.5} />
                              </button>
                            </div>

                            <div className="cart-item-subtotal-box">
                              <span className="cart-subtotal-label">Subtotal:</span>
                              <span className="cart-subtotal-val">
                                ₹{itemSubtotal.toLocaleString('en-IN')}
                              </span>
                            </div>

                            <motion.button
                              whileHover={{ scale: 1.12 }}
                              whileTap={{ scale: 0.88 }}
                              type="button"
                              className="cart-item-remove-btn"
                              onClick={() => handleRemove(item)}
                              aria-label={`Remove ${item.name} from cart`}
                              title="Remove item"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                            >
                              <Trash2 size={14} />
                              <span>Remove</span>
                            </motion.button>
                          </div>
                        </div>
                      </motion.article>
                    );
                  })}
                </AnimatePresence>
              </div>

              <div className="cart-items-footer-nav">
                <button
                  type="button"
                  className="cart-continue-link"
                  onClick={handleShop}
                >
                  ← Continue Shopping
                </button>
              </div>
            </div>

            {/* Right: Order Summary */}
            <aside className="cart-summary-section" aria-label="Order summary">
              <div className="cart-summary-card">
                <h2 className="cart-summary-heading">Order Summary</h2>

                <div className="cart-summary-rows">
                  <div className="cart-summary-row">
                    <span className="cart-summary-label">Items Subtotal</span>
                    <span className="cart-summary-val">₹{subtotal.toLocaleString('en-IN')}</span>
                  </div>

                  {totalSavings > 0 && (
                    <div className="cart-summary-row cart-savings-row">
                      <span className="cart-summary-label">Promotional Savings</span>
                      <span className="cart-summary-val">−₹{totalSavings.toLocaleString('en-IN')}</span>
                    </div>
                  )}

                  {hasRetailItems && (
                    <div className="cart-summary-row">
                      <span className="cart-summary-label">
                        {hasWholesaleItems ? 'Retail Shipping' : 'Shipping'}
                      </span>
                      <span className="cart-summary-val">
                        {retailShippingFee === 0 ? 'FREE' : `₹${retailShippingFee.toLocaleString('en-IN')}`}
                      </span>
                    </div>
                  )}

                  {hasWholesaleItems && (
                    <div className="cart-summary-row">
                      <span className="cart-summary-label">B2B Pack Delivery</span>
                      <span className="cart-summary-val">
                        {b2bShippingFee === 0 ? 'FREE' : `₹${b2bShippingFee.toLocaleString('en-IN')}`}
                      </span>
                    </div>
                  )}

                  {isFreeRetailShipping && (
                    <div className="cart-free-shipping-badge">
                      <ShieldCheck size={16} />
                      <span>Eligible for Free Retail Standard Delivery</span>
                    </div>
                  )}

                  <div className="cart-summary-divider" />

                  <div className="cart-summary-row cart-total-row">
                    <span className="cart-total-label">Estimated Total</span>
                    <span className="cart-total-val">₹{finalTotal.toLocaleString('en-IN')}</span>
                  </div>

                  <p className="cart-tax-notice">
                    Inclusive of all applicable taxes
                  </p>
                </div>

                <motion.button
                  whileHover={{ scale: 1.02, y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  className="cart-checkout-cta"
                  onClick={handleCheckout}
                  aria-label={`Proceed to checkout with total amount ₹${finalTotal.toLocaleString('en-IN')}`}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                >
                  <Lock size={16} />
                  <span>PROCEED TO CHECKOUT • ₹{finalTotal.toLocaleString('en-IN')}</span>
                </motion.button>

                {/* Trust Badges */}
                <div className="cart-trust-badges">
                  <div className="cart-trust-item">
                    <Lock size={15} />
                    <span>Secure &amp; Encrypted Ordering</span>
                  </div>
                  <div className="cart-trust-item">
                    <ShieldCheck size={15} />
                    <span>Premium Quality Guarantee</span>
                  </div>
                </div>
              </div>
            </aside>

          </div>
        )}
      </div>

      {/* ── 4. Confirmation Dialog: Clear Entire Cart (Portaled to document.body) ── */}
      {showClearModal && createPortal(
        <div className="cart-modal-overlay" onClick={() => setShowClearModal(false)}>
          <div
            className="cart-modal-box"
            onClick={(e) => e.stopPropagation()}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="clear-cart-title"
          >
            <h3 id="clear-cart-title" className="cart-modal-title">Clear Entire Cart?</h3>
            <p className="cart-modal-msg">
              Are you sure you want to remove all <strong>{cartCount}</strong> {cartCount === 1 ? 'item' : 'items'} from your shopping cart?
            </p>
            <div className="cart-modal-actions">
              <button
                type="button"
                className="cart-modal-btn cart-modal-btn--cancel"
                onClick={() => setShowClearModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="cart-modal-btn cart-modal-btn--confirm"
                onClick={handleConfirmClear}
              >
                Yes, Clear Cart
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── 5. Customer Notice: Proceed to Checkout (Portaled to document.body) ── */}
      {showCheckoutNotice && createPortal(
        <div className="cart-modal-overlay" onClick={() => setShowCheckoutNotice(false)}>
          <div
            className="cart-modal-box"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="checkout-notice-title"
          >
            <div className="cart-checkout-notice-icon">
              <CreditCard size={32} style={{ color: 'var(--teal)' }} />
            </div>
            <h3 id="checkout-notice-title" className="cart-modal-title">Customer Support Order</h3>
            <p className="cart-modal-msg">
              We are currently coordinating custom orders, fast delivery, and payments directly through our dedicated customer support team.
              Your cart with <strong>{cartCount} {cartCount === 1 ? 'item' : 'items'}</strong> (Total: <strong>₹{finalTotal.toLocaleString('en-IN')}</strong>) is safely reserved.
            </p>
            <div className="cart-modal-actions">
              <button
                type="button"
                className="cart-modal-btn cart-modal-btn--primary"
                onClick={() => setShowCheckoutNotice(false)}
              >
                Understood
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

