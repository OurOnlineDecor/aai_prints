import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ShoppingBag, X, Minus, Plus, Trash2, Lock, ShieldCheck } from 'lucide-react';
import { useWishlist } from '../context/WishlistContext';
import { calculateCartTotals, parsePrice } from '../utils/shipping';
import './CartDrawer.css';

export default function CartDrawer({ onSelectProduct, onNavigateShop, onNavigateCart, onNavigateCheckout }) {
  const navigate = useNavigate();
  const {
    cart,
    cartCount,
    isCartOpen,
    setIsCartOpen,
    updateCartQuantity,
    removeFromCart,
    clearCart,
  } = useWishlist();

  // Close drawer on Escape key press
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isCartOpen) {
        setIsCartOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCartOpen, setIsCartOpen]);

  // Lock body scroll when drawer is open
  useEffect(() => {
    if (isCartOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isCartOpen]);

  // Navigate to product detail page on click
  const handleGoToProduct = (item) => {
    setIsCartOpen(false);
    if (onSelectProduct) {
      onSelectProduct(item);
      return;
    }
    const base = item.isWholesale ? '/b2b' : '/product';
    navigate(`${base}/${item.slug || item.id}`);
  };

  // Calculate actual subtotal & delivery (Retail threshold + B2B pack-specific delivery)
  const {
    subtotal,
    shippingFee,
    b2bShippingFee,
    hasRetailItems,
    hasWholesaleItems,
    amountToFreeShipping,
    freeShippingProgress,
  } = calculateCartTotals(cart);

  return createPortal(
    <AnimatePresence>
      {isCartOpen && (
        <motion.div
          key="cart-overlay"
          className="cart-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={() => setIsCartOpen(false)}
          role="presentation"
        >
          <motion.aside
            key="cart-drawer"
            className="cart-drawer"
            role="dialog"
            aria-label="Shopping Cart"
            aria-modal="true"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* ── Drawer Header ── */}
            <div className="cart-header">
              <div className="cart-header-title">
                <ShoppingBag size={20} strokeWidth={2.2} style={{ color: 'var(--teal)' }} />
                <h2>Shopping Cart</h2>
                {cartCount > 0 && (
                  <span className="cart-badge-count">
                    {cartCount}
                  </span>
                )}
              </div>

              <button
                type="button"
                className="cart-close-btn"
                onClick={() => setIsCartOpen(false)}
                aria-label="Close cart"
                title="Close (Esc)"
              >
                <X size={18} strokeWidth={2.4} />
              </button>
            </div>

            {/* ── Free Shipping / Pack Delivery Banner ── */}
            <div className="cart-shipping-banner">
              {hasRetailItems ? (
                <>
                  <div className="cart-shipping-text">
                    {amountToFreeShipping > 0 ? (
                      <span>
                        Add <strong>₹{amountToFreeShipping}</strong> more in retail items for{' '}
                        <strong>FREE Express Shipping</strong>
                      </span>
                    ) : (
                      <span className="cart-shipping-qualified">
                        🎉 Retail items qualify for <strong>FREE Express Shipping</strong>!
                      </span>
                    )}
                  </div>
                  <div className="cart-shipping-meter">
                    <div
                      className="cart-shipping-fill"
                      style={{ width: `${freeShippingProgress}%`, transition: 'width 0.4s ease' }}
                      role="progressbar"
                      aria-valuenow={freeShippingProgress}
                      aria-valuemin="0"
                      aria-valuemax="100"
                    />
                  </div>
                </>
              ) : (
                <div className="cart-shipping-text">
                  <span>
                    B2B Pack Delivery:{' '}
                    <strong>
                      {b2bShippingFee > 0 ? `₹${b2bShippingFee.toLocaleString('en-IN')}` : 'FREE'}
                    </strong>{' '}
                    (per chosen pack option)
                  </span>
                </div>
              )}
            </div>

            {/* ── Drawer Body ── */}
            <div className="cart-body">
              {cart.length === 0 ? (
                <div className="cart-empty">
                  <div className="cart-empty-icon" aria-hidden="true">
                    <ShoppingBag size={48} strokeWidth={1.5} style={{ color: '#b0a89b' }} />
                  </div>
                  <h3 className="cart-empty-title">Your cart is empty</h3>
                  <p className="cart-empty-desc">
                    Explore our illuminated backlit frames,  brass idols, and designer wall art.
                  </p>
                  <button
                    type="button"
                    className="cart-shop-btn"
                    onClick={() => {
                      setIsCartOpen(false);
                      if (onNavigateShop) {
                        onNavigateShop();
                      } else {
                        navigate('/shop');
                      }
                    }}
                  >
                    START SHOPPING
                  </button>
                </div>
              ) : (
                <div className="cart-items-list">
                  {cart.map((item) => {
                    const itemQty = item.quantity || 1;
                    const unitPrice = parsePrice(item.price);
                    const lineTotal = unitPrice * itemQty;
                    const itemKey = item.cartItemId || item.backendItemId || item.id;

                    return (
                      <div
                        key={itemKey}
                        className="cart-item"
                      >
                        {/* Item Image */}
                        <div
                          className="cart-item-img-wrap"
                          onClick={() => handleGoToProduct(item)}
                          title="Click to view product details"
                        >
                          <img
                            src={item.image || '/new-images/product-placeholder.jpg'}
                            alt={item.name}
                            className="cart-item-img"
                            loading="lazy"
                            onError={(e) => {
                              e.currentTarget.src = '/new-images/product-placeholder.jpg';
                            }}
                          />
                        </div>

                        {/* Item Details */}
                        <div className="cart-item-details">
                          <div className="cart-item-top">
                            <h4
                              className="cart-item-name"
                              onClick={() => handleGoToProduct(item)}
                              title={item.name}
                            >
                              {item.name}
                            </h4>
                            <button
                              type="button"
                              className="cart-item-remove-btn"
                              onClick={() => removeFromCart(itemKey)}
                              aria-label={`Remove ${item.name} from cart`}
                              title="Remove item"
                            >
                              <Trash2 size={15} strokeWidth={2} />
                            </button>
                          </div>

                          {/* Variant / Pack tag if present */}
                          {(item.selectedVariant?.label || item.variantName) && (
                            <span className="cart-item-variant">
                              {item.isWholesale ? 'Pack: ' : 'Option: '}
                              {item.selectedVariant?.label || item.variantName}
                            </span>
                          )}
                          {item.isWholesale && (
                            <span className="cart-item-variant" style={{ color: '#0f766e', display: 'block', marginTop: 2 }}>
                              Delivery:{' '}
                              {Number(item.deliveryCharge) > 0
                                ? `₹${Number(item.deliveryCharge).toLocaleString('en-IN')} / pack`
                                : 'Free delivery'}
                            </span>
                          )}

                          <div className="cart-item-bottom">
                            {/* Quantity Stepper */}
                            <div className="cart-item-stepper">
                              <button
                                type="button"
                                className="cart-stepper-btn"
                                onClick={() => updateCartQuantity(itemKey, itemQty - 1)}
                                disabled={itemQty <= 1}
                                aria-label="Decrease quantity"
                              >
                                <Minus size={12} strokeWidth={2.4} />
                              </button>
                              <span className="cart-stepper-qty" aria-live="polite">
                                {itemQty}
                              </span>
                              <button
                                type="button"
                                className="cart-stepper-btn"
                                onClick={() => updateCartQuantity(itemKey, itemQty + 1)}
                                aria-label="Increase quantity"
                              >
                                <Plus size={12} strokeWidth={2.4} />
                              </button>
                            </div>

                            {/* Price */}
                            <div className="cart-item-pricing">
                              <span className="cart-item-total">₹{lineTotal.toLocaleString()}</span>
                              {itemQty > 1 && (
                                <span className="cart-item-unit">₹{unitPrice} each</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ── Drawer Footer ── */}
            {cart.length > 0 && (
              <div className="cart-footer">
                <div className="cart-subtotal-row">
                  <span className="cart-subtotal-label">Subtotal</span>
                  <span className="cart-subtotal-value">₹{subtotal.toLocaleString()}</span>
                </div>
                <div className="cart-subtotal-note">
                  <span>
                    {hasWholesaleItems && !hasRetailItems
                      ? 'Pack Delivery Charges'
                      : 'Delivery Charges'}
                  </span>
                  <span className={shippingFee === 0 ? 'text-free' : ''}>
                    {shippingFee === 0 ? 'FREE' : `₹${shippingFee.toLocaleString('en-IN')}`}
                  </span>
                </div>

                {/* High-Impact Full Cart Navigation Action */}
                <button
                  type="button"
                  className="cart-checkout-btn btn-gold"
                  onClick={() => {
                    setIsCartOpen(false);
                    if (onNavigateCart) {
                      onNavigateCart();
                    } else {
                      navigate('/cart');
                    }
                  }}
                >
                  <ShoppingBag size={16} strokeWidth={2.2} style={{ marginRight: '8px' }} />
                  <span>VIEW FULL CART • ₹{subtotal.toLocaleString('en-IN')}</span>
                </button>

                {/* Trust Assurance Strip */}
                <div className="cart-trust-strip">
                  <span>✦ 256-Bit SSL Encryption</span>
                  <span>✦ Safe Transit Guaranteed</span>
                </div>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
