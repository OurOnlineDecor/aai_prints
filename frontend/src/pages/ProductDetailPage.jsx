import { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Star,
  Heart,
  ShoppingBag,
  Truck,
  ShieldCheck,
  Package,
  ZoomIn,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  X,
  Check,
  ArrowRight,
} from 'lucide-react';
import { useWishlist } from '../context/WishlistContext';
import {
  normalizeProduct,
  fetchProductBySlug,
  getProductBySlugOrId,
  getRelatedProducts
} from '../services/productService';
import SeoHead from '../components/SeoHead';
import ExpandableDescription from '../components/ExpandableDescription';
import { buildBreadcrumbSchema, buildProductSchema } from '../utils/seo';
import { getDisplayReviewCount } from '../utils/reviews';
import './ProductDetailPage.css';

// Helper to safely parse numeric price
const parseNumericPrice = (val) => {
  if (val == null || val === '') return null;
  const num = typeof val === 'number' ? val : parseFloat(String(val).replace(/,/g, ''));
  return isNaN(num) ? null : num;
};

// Helper to format price with Indian numeric separators
const formatPriceDisplay = (val) => {
  const num = parseNumericPrice(val);
  if (num == null) return String(val || '0');
  return num.toLocaleString('en-IN');
};

function StarRating({ rating, count }) {
  const stars = [];
  for (let i = 1; i <= 5; i++) {
    const fill =
      i <= Math.floor(rating)
        ? 'full'
        : i - rating < 1 && i > Math.floor(rating)
          ? 'half'
          : 'empty';
    stars.push(
      <span key={i} className={`star star-${fill}`}>★</span>
    );
  }
  return (
    <div className="star-row" aria-label={`${rating} out of 5 stars, ${count} reviews`}>
      <span className="stars">{stars}</span>
      {count !== undefined && (
        <span className="review-count">
          {rating.toFixed(1)} ({count} customer {count === 1 ? 'review' : 'reviews'})
        </span>
      )}
    </div>
  );
}

export default function ProductDetailPage({
  product: initialProduct,
  allProducts = [],
  onNavigateHome,
  onNavigateShop,
  onSelectProduct,
}) {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { isInWishlist, toggleWishlist, addToCart } = useWishlist();

  // Load product: prefer initialProduct prop, fallback to URL slug fetch
  const initialResolved = initialProduct || getProductBySlugOrId(slug);
  const [product, setProduct] = useState(() => initialResolved);
  const [isLoading, setIsLoading] = useState(() => !initialResolved && Boolean(slug));

  useEffect(() => {
    if (initialProduct) {
      setProduct(initialProduct);
      setIsLoading(false);
      return;
    }

    if (slug) {
      let isMounted = true;
      if (!initialResolved) {
        setIsLoading(true);
      }
      fetchProductBySlug(slug)
        .then((live) => {
          if (isMounted) {
            if (live) setProduct(live);
            setIsLoading(false);
          }
        })
        .catch(() => {
          if (isMounted) setIsLoading(false);
        });
      return () => {
        isMounted = false;
      };
    }
  }, [initialProduct, slug]);

  const handleNavigateHome = () => (onNavigateHome ? onNavigateHome() : navigate('/'));
  const handleNavigateShop = (cat) =>
    onNavigateShop
      ? onNavigateShop(cat)
      : navigate(cat && cat !== 'All' ? `/shop?category=${encodeURIComponent(cat)}` : '/shop');
  const handleSelectProduct = (prod) => {
    if (!prod) return;
    const targetSlug = prod.slug || String(prod.id || prod._id);
    if (onSelectProduct) {
      onSelectProduct(prod);
    } else {
      navigate(`/product/${targetSlug}`);
    }
  };

  // Selected quantity
  const [quantity, setQuantity] = useState(1);

  // Selected variant
  const [selectedVariant, setSelectedVariant] = useState(() => {
    return product?.variants && product.variants.length > 0 ? product.variants[0] : null;
  });

  // Active gallery image index
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  // Accordion active tab
  const [openAccordion, setOpenAccordion] = useState('description');

  // Add to Cart visual feedback state (10s "Go to Cart" window)
  const [addedToast, setAddedToast] = useState(false);
  const cartTimerRef = useRef(null);

  // Zoom modal state
  const [isZoomOpen, setIsZoomOpen] = useState(false);

  // Touch swipe support for gallery on mobile
  const [touchStartX, setTouchStartX] = useState(null);
  const [touchStartY, setTouchStartY] = useState(null);
  const [isSwiping, setIsSwiping] = useState(false);

  const handleGalleryTouchStart = (e) => {
    setTouchStartX(e.touches[0].clientX);
    setTouchStartY(e.touches[0].clientY);
    setIsSwiping(false);
  };

  const handleGalleryTouchMove = (e) => {
    if (touchStartX === null || touchStartY === null) return;
    const diffX = touchStartX - e.touches[0].clientX;
    const diffY = touchStartY - e.touches[0].clientY;
    if (Math.abs(diffX) > 10 && Math.abs(diffX) > Math.abs(diffY)) {
      setIsSwiping(true);
    }
  };

  const handleGalleryTouchEnd = (e) => {
    if (touchStartX === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const diffX = touchStartX - touchEndX;
    const minSwipe = 35;
    if (Math.abs(diffX) >= minSwipe) {
      if (diffX > 0) {
        handleNextImage();
      } else {
        handlePrevImage();
      }
    }
    setTouchStartX(null);
    setTouchStartY(null);
    setTimeout(() => setIsSwiping(false), 60);
  };

  // Lock body scroll and listen for Escape key when zoom modal is open
  useEffect(() => {
    if (isZoomOpen) {
      document.body.style.overflow = 'hidden';
      const handleKeyDown = (e) => {
        if (e.key === 'Escape') {
          setIsZoomOpen(false);
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        document.body.style.overflow = '';
        window.removeEventListener('keydown', handleKeyDown);
      };
    } else {
      document.body.style.overflow = '';
    }
  }, [isZoomOpen]);

  // Reset state when product changes
  useEffect(() => {
    setActiveImageIndex(0);
    setQuantity(1);
    setAddedToast(false);
    if (product?.variants && product.variants.length > 0) {
      setSelectedVariant(product.variants[0]);
    } else {
      setSelectedVariant(null);
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [product?.id]);

  // Clean gallery images array: exclude placeholder pictures
  const galleryImages = useMemo(() => {
    if (!product) return [];
    const rawList = Array.isArray(product.images) && product.images.length > 0
      ? product.images
      : product.image
        ? [product.image]
        : [];
    // Filter out any placeholder picture references
    return rawList.filter((img) => img && !img.includes('placeholder'));
  }, [product]);

  // Related products (same category or others, excluding current product)
  const relatedProducts = useMemo(() => {
    if (!product) return [];
    if (allProducts && allProducts.length > 0) {
      const sameCategory = allProducts.filter(
        (p) => p.id !== product.id && p.category === product.category
      );
      const others = allProducts.filter(
        (p) => p.id !== product.id && p.category !== product.category
      );
      return [...sameCategory, ...others].slice(0, 4);
    }
    return getRelatedProducts(product, 4);
  }, [product, allProducts]);

  // Active price: variant price if selected and valid, otherwise product base price
  const activePriceNum = useMemo(() => {
    if (selectedVariant?.price != null) {
      const vPrice = parseNumericPrice(selectedVariant.price);
      if (vPrice != null && vPrice > 0) return vPrice;
    }
    const pPrice = parseNumericPrice(product?.price);
    return pPrice != null ? pPrice : 0;
  }, [product?.price, selectedVariant?.price]);

  // Active original price (MRP): variant originalPrice if valid, otherwise product originalPrice
  const activeOriginalPriceNum = useMemo(() => {
    if (selectedVariant?.originalPrice != null) {
      const vOrig = parseNumericPrice(selectedVariant.originalPrice);
      if (vOrig != null && vOrig > 0) return vOrig;
    }
    const pOrig = parseNumericPrice(product?.originalPrice);
    return pOrig != null ? pOrig : null;
  }, [product?.originalPrice, selectedVariant?.originalPrice]);

  // Calculate discount percentage based on active price & active original price
  const discountPercent = useMemo(() => {
    if (activeOriginalPriceNum && activePriceNum && activeOriginalPriceNum > activePriceNum) {
      return Math.round(((activeOriginalPriceNum - activePriceNum) / activeOriginalPriceNum) * 100);
    }
    return null;
  }, [activePriceNum, activeOriginalPriceNum]);

  // Active stock status (checks variant stock if selected)
  const isVariantOutOfStock = useMemo(() => {
    if (selectedVariant) {
      if (selectedVariant.inStock === false) return true;
      if (selectedVariant.stock != null && Number(selectedVariant.stock) <= 0) return true;
      return false;
    }
    return product?.availability === 'out_of_stock' || product?.inStock === false;
  }, [product?.availability, product?.inStock, selectedVariant]);

  if (isLoading && !product) {
    return (
      <div className="pdp-loading" style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '60px 20px', background: 'var(--bg-primary, #FFFCF5)' }}>
        <div style={{ textAlign: 'center' }}>
          <span style={{ fontFamily: 'Cinzel, serif', fontSize: '11px', letterSpacing: '2px', color: 'var(--gold, #D2B98C)', textTransform: 'uppercase' }}>AAI PRINTS</span>
          <h2 style={{ fontFamily: 'Cormorant, serif', fontStyle: 'italic', fontSize: '28px', color: 'var(--espresso, #39332E)', margin: '8px 0' }}>Loading Art Piece...</h2>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="pdp-not-found" style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '60px 20px', background: 'var(--bg-primary, #FFFCF5)' }}>
        <SeoHead title="Product Not Found | Aai Prints" noindex />
        <div className="pdp-container" style={{ textAlign: 'center' }}>
          <h2 style={{ fontFamily: 'Cormorant, serif', fontStyle: 'italic', fontSize: '32px', color: 'var(--espresso, #39332E)', marginBottom: '8px' }}>Product Not Found</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: '20px' }}>We couldn't find the product you're looking for.</p>
          <button type="button" className="btn-view-more" onClick={() => handleNavigateShop('All')}>
            Back to Shop
          </button>
        </div>
      </div>
    );
  }

  const isFav = isInWishlist(product.id);

  const handlePrevImage = () => {
    if (galleryImages.length <= 1) return;
    setActiveImageIndex((prev) => (prev - 1 + galleryImages.length) % galleryImages.length);
  };

  const handleNextImage = () => {
    if (galleryImages.length <= 1) return;
    setActiveImageIndex((prev) => (prev + 1) % galleryImages.length);
  };

  const handleQuantityChange = (delta) => {
    setQuantity((prev) => Math.max(1, prev + delta));
  };

  // Add to Cart: shows "GO TO CART →" for 10 seconds; clicking again redirects to full cart
  const handleAddToCart = () => {
    if (addedToast) {
      navigate('/cart');
      return;
    }

    if (isVariantOutOfStock) return;

    const itemToAdd = selectedVariant
      ? {
        ...product,
        price: activePriceNum,
        originalPrice: activeOriginalPriceNum,
        variant: selectedVariant.label || selectedVariant.name,
        variantId: selectedVariant.id || selectedVariant._id,
        selectedVariant: selectedVariant,
      }
      : {
        ...product,
        price: activePriceNum,
        originalPrice: activeOriginalPriceNum,
      };

    addToCart(itemToAdd, quantity, selectedVariant);
    setAddedToast(true);

    if (cartTimerRef.current) clearTimeout(cartTimerRef.current);
    cartTimerRef.current = setTimeout(() => {
      setAddedToast(false);
    }, 10000);
  };

  const toggleAccordionSection = (sectionKey) => {
    setOpenAccordion((prev) => (prev === sectionKey ? null : sectionKey));
  };

  const hasGalleryImages = galleryImages.length > 0;
  const currentImageSrc = hasGalleryImages ? galleryImages[activeImageIndex] : null;
  const canonicalProductPath = `/product/${product.slug || slug || product.id}`;
  const productSeoTitle = `${product.name}${selectedVariant?.label ? ` (${selectedVariant.label})` : ''} – Buy Online | Aai Prints`;
  const productBreadcrumbs = [
    { name: 'Home', path: '/' },
    ...(product.category
      ? [{ name: product.category, path: `/shop?category=${encodeURIComponent(product.category)}` }]
      : [{ name: 'Shop', path: '/shop' }]),
    { name: product.name, path: canonicalProductPath },
  ];

  return (
    <div className="pdp-page">
      <SeoHead
        title={productSeoTitle}
        description={
          product.description ||
          `Buy ${product.name} handcrafted by Aai Prints (OurOnlineDecor). Premium finish, safe packaging & pan-India delivery.`
        }
        canonicalPath={canonicalProductPath}
        image={galleryImages[0] || product.image}
        imageAlt={product.name}
        type="product"
        price={activePriceNum}
        structuredData={[
          buildProductSchema(product, {
            activePrice: activePriceNum,
            activeInStock: !isVariantOutOfStock,
            canonicalPath: canonicalProductPath,
          }),
          buildBreadcrumbSchema(productBreadcrumbs),
        ]}
      />
      {/* ── 1. Breadcrumbs ── */}
      <nav className="pdp-breadcrumb" aria-label="Breadcrumb">
        <div className="pdp-container">
          <button type="button" className="breadcrumb-link" onClick={onNavigateHome}>
            Home
          </button>
          <span className="breadcrumb-separator">/</span>
          <button
            type="button"
            className="breadcrumb-link"
            onClick={() => onNavigateShop && onNavigateShop('All')}
          >
            Shop
          </button>
          {product.category && (
            <>
              <span className="breadcrumb-separator">/</span>
              <button
                type="button"
                className="breadcrumb-link"
                onClick={() => onNavigateShop && onNavigateShop(product.category)}
              >
                {product.category}
              </button>
            </>
          )}
          <span className="breadcrumb-separator">/</span>
          <span className="breadcrumb-current">{product.name}</span>
        </div>
      </nav>

      {/* ── 2. Main Product Section (2-Column Desktop Layout) ── */}
      <section className="pdp-main-section">
        <div className="pdp-container">
          <div className="pdp-grid">

            {/* ── LEFT COLUMN: Product Gallery ── */}
            <div className="pdp-gallery-wrap">
              {/* Thumbnails (vertical on desktop, horizontal on mobile) */}
              {galleryImages.length > 1 && (
                <div className="pdp-thumbnails" role="tablist" aria-label="Product thumbnails">
                  {galleryImages.map((imgSrc, idx) => (
                    <motion.button
                      whileHover={{ scale: 1.06 }}
                      whileTap={{ scale: 0.94 }}
                      key={idx}
                      type="button"
                      className={`pdp-thumb-btn ${idx === activeImageIndex ? 'active' : ''}`}
                      onClick={() => setActiveImageIndex(idx)}
                      role="tab"
                      aria-selected={idx === activeImageIndex}
                      aria-label={`Thumbnail ${idx + 1}`}
                    >
                      <img
                        src={imgSrc}
                        alt=""
                        className="pdp-thumb-img"
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    </motion.button>
                  ))}
                </div>
              )}

              {/* Main Stage Image */}
              <div className="pdp-main-image-box">
                {product.tag && (
                  <div className={`pdp-badge pdp-badge--${product.tag.replace(/\s+/g, '-').toLowerCase()}`}>
                    {product.tag}
                  </div>
                )}

                {galleryImages.length > 1 && (
                  <button
                    type="button"
                    className="pdp-gallery-arrow pdp-arrow-prev"
                    onClick={handlePrevImage}
                    aria-label="Previous image"
                  >
                    <ChevronLeft size={20} strokeWidth={2.5} />
                  </button>
                )}

                {galleryImages.length > 1 && (
                  <button
                    type="button"
                    className="pdp-gallery-arrow pdp-arrow-next"
                    onClick={handleNextImage}
                    aria-label="Next image"
                  >
                    <ChevronRight size={20} strokeWidth={2.5} />
                  </button>
                )}

                <div
                  className="pdp-main-image-container"
                  onTouchStart={handleGalleryTouchStart}
                  onTouchMove={handleGalleryTouchMove}
                  onTouchEnd={handleGalleryTouchEnd}
                  onClick={() => {
                    if (isSwiping) return;
                    if (currentImageSrc) setIsZoomOpen(true);
                  }}
                  title={currentImageSrc ? "Click to view full image (swipe to browse photos)" : ""}
                  role={currentImageSrc ? "button" : undefined}
                  tabIndex={currentImageSrc ? 0 : undefined}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && currentImageSrc) {
                      e.preventDefault();
                      setIsZoomOpen(true);
                    }
                  }}
                >
                  {currentImageSrc ? (
                    <>
                      <AnimatePresence mode="wait">
                        <motion.img
                          key={activeImageIndex}
                          src={currentImageSrc}
                          alt={product.name}
                          className="pdp-main-img"
                          loading="eager"
                          initial={{ opacity: 0, scale: 0.98 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.98 }}
                          transition={{ duration: 0.22, ease: 'easeOut' }}
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      </AnimatePresence>
                      <span className="pdp-zoom-hint">
                        <ZoomIn size={14} />
                        Click to Zoom
                      </span>
                    </>
                  ) : (
                    <div className="pdp-main-image-empty" aria-hidden="true" />
                  )}
                </div>
              </div>
            </div>

            {/* ── RIGHT COLUMN: Product Information & Purchase ── */}
            <div className="pdp-info-wrap">
              {product.category && (
                <span className="pdp-category-tag">{product.category}</span>
              )}

              <h1 className="pdp-title">{product.name}</h1>

              {/* Rating (rendered only when authentic review data exists) */}
              {product.rating !== undefined && product.rating !== null && (
                <div className="pdp-rating-row">
                  <StarRating rating={product.rating} count={getDisplayReviewCount(product)} />
                </div>
              )}

              {/* Price Presentation */}
              <div className="pdp-price-box">
                <span className="pdp-price">₹{formatPriceDisplay(activePriceNum)}</span>
                {activeOriginalPriceNum && activeOriginalPriceNum > activePriceNum && (
                  <span className="pdp-price-original">₹{formatPriceDisplay(activeOriginalPriceNum)}</span>
                )}
                {discountPercent && (
                  <span className="pdp-discount-badge">{discountPercent}% OFF</span>
                )}
                <span className="pdp-tax-note">Inclusive of all taxes</span>
              </div>

              {/* Stock / Dispatch status */}
              <div className={`pdp-status-badge ${isVariantOutOfStock ? 'out-of-stock' : ''}`}>
                <span className="pdp-status-dot" />
                <span>
                  {isVariantOutOfStock
                    ? 'Out of Stock – Selected option currently unavailable'
                    : product.availability === 'in_stock'
                    ? 'In Stock – Ready to Dispatch within 24–48 Hours'
                    : 'Available – on order'}
                </span>
              </div>

              {/* Variants Selector (only rendered when real options exist) */}
              {product.variants && product.variants.length > 0 && (
                <div className="pdp-variants-section">
                  <div className="pdp-variants-header">
                    <label className="pdp-variants-label">Available Options / Sizes:</label>
                    {selectedVariant && (
                      <span className="pdp-variants-selected-hint">
                        Selected: <strong>{selectedVariant.label || selectedVariant.name}</strong>
                        {selectedVariant.price != null && !isNaN(Number(selectedVariant.price)) && (
                          <span className="pdp-variants-selected-price">
                            {' '}— ₹{formatPriceDisplay(selectedVariant.price)}
                          </span>
                        )}
                      </span>
                    )}
                  </div>
                  <div className="pdp-variants-list" role="radiogroup" aria-label="Product options">
                    {product.variants.map((v) => {
                      const vId = v.id || v._id;
                      const selId = selectedVariant?.id || selectedVariant?._id;
                      const isSelected = selId ? String(vId) === String(selId) : selectedVariant?.label === v.label;
                      const vPrice = parseNumericPrice(v.price);
                      const hasPrice = vPrice != null && vPrice > 0;

                      return (
                        <motion.button
                          whileHover={{ scale: 1.03 }}
                          whileTap={{ scale: 0.97 }}
                          key={vId || v.label}
                          type="button"
                          className={`pdp-variant-chip ${isSelected ? 'active' : ''}`}
                          onClick={() => {
                            setSelectedVariant(v);
                            if (v.image && galleryImages.length > 0) {
                              const foundIdx = galleryImages.findIndex((img) => img === v.image);
                              if (foundIdx > -1) setActiveImageIndex(foundIdx);
                            }
                          }}
                          role="radio"
                          aria-checked={isSelected}
                        >
                          <span className="pdp-variant-chip-label">{v.label || v.name}</span>
                          {hasPrice && (
                            <span className="pdp-variant-chip-price">
                              ₹{formatPriceDisplay(vPrice)}
                            </span>
                          )}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Quantity Selector */}
              <div className="pdp-qty-section">
                <label htmlFor="pdp-qty-input" className="pdp-qty-label">Quantity:</label>
                <div className="pdp-qty-control">
                  <motion.button
                    whileTap={{ scale: 0.85 }}
                    type="button"
                    className="pdp-qty-btn"
                    onClick={() => handleQuantityChange(-1)}
                    disabled={quantity <= 1}
                    aria-label="Decrease quantity"
                  >
                    <Minus size={14} strokeWidth={2.5} />
                  </motion.button>
                  <input
                    id="pdp-qty-input"
                    type="number"
                    className="pdp-qty-input"
                    value={quantity}
                    min="1"
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!isNaN(val) && val >= 1) setQuantity(val);
                    }}
                    aria-label="Product quantity"
                  />
                  <motion.button
                    whileTap={{ scale: 0.85 }}
                    type="button"
                    className="pdp-qty-btn"
                    onClick={() => handleQuantityChange(1)}
                    aria-label="Increase quantity"
                  >
                    <Plus size={14} strokeWidth={2.5} />
                  </motion.button>
                </div>
              </div>

              {/* Primary Action Buttons */}
              <div className="pdp-actions">
                <motion.button
                  whileHover={!isVariantOutOfStock ? { scale: 1.02, y: -2 } : {}}
                  whileTap={!isVariantOutOfStock ? { scale: 0.97 } : {}}
                  type="button"
                  className={`pdp-btn-add-cart ${addedToast ? 'added' : ''} ${isVariantOutOfStock ? 'disabled' : ''}`}
                  onClick={handleAddToCart}
                  disabled={isVariantOutOfStock}
                  aria-label={isVariantOutOfStock ? "Selected option is out of stock" : addedToast ? "Go to cart" : "Add product to cart"}
                >
                  {isVariantOutOfStock ? (
                    <span>OUT OF STOCK</span>
                  ) : addedToast ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                      <ShoppingBag size={18} /> GO TO CART →
                    </span>
                  ) : (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                      <ShoppingBag size={18} /> ADD TO CART
                    </span>
                  )}
                </motion.button>

                <motion.button
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.95 }}
                  type="button"
                  className={`pdp-btn-wishlist ${isFav ? 'active' : ''}`}
                  onClick={() => toggleWishlist(product)}
                  aria-label={isFav ? 'Remove from wishlist' : 'Add to wishlist'}
                >
                  <Heart
                    size={18}
                    fill={isFav ? '#e53935' : 'none'}
                    stroke={isFav ? '#e53935' : 'currentColor'}
                    strokeWidth={2}
                  />
                  {isFav ? 'In Wishlist' : 'Wishlist'}
                </motion.button>
              </div>

              {/* Description */}
              <ExpandableDescription
                text={
                  product.description ||
                  'Thoughtfully designed by OurOnlineDecor. Perfect for prayer rooms, living rooms, work desks, and car dashboards.'
                }
                resetKey={product.id || product._id || slug}
                className="pdp-short-desc"
                wrapperClassName="pdp-short-desc-wrap"
                buttonClassName="pdp-read-more-btn"
              />

              {/* Value Highlights */}
              <div className="pdp-value-points">
                <div className="pdp-value-point">
                  <Truck size={18} />
                  <div>
                    <strong>Standard Dispatch</strong>
                    <span> and dispatched within 24–48 hours</span>
                  </div>
                </div>

                <div className="pdp-value-point">
                  <ShieldCheck size={18} />
                  <div>
                    <strong>Secure Packaging</strong>
                    <span>Shipped in reinforced multi-layer protective packaging</span>
                  </div>
                </div>

                <div className="pdp-value-point">
                  <Package size={18} />
                  <div>
                    <strong>Gift-Ready Presentation</strong>
                    <span>Premium packaging suitable for gifting</span>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </div>
      </section>

      {/* ── 3. Expandable Accordions: Details, Specifications, Delivery ── */}
      <section className="pdp-accordions-section">
        <div className="pdp-container">
          <div className="pdp-accordions-card">

            {/* 1. Description */}
            <div className="pdp-accordion-item">
              <button
                type="button"
                className={`pdp-accordion-header ${openAccordion === 'description' ? 'active' : ''}`}
                onClick={() => toggleAccordionSection('description')}
                aria-expanded={openAccordion === 'description'}
              >
                <span>Description &amp; Artistic Craftsmanship</span>
                <span className="pdp-accordion-icon">
                  {openAccordion === 'description' ? <Minus size={14} /> : <Plus size={14} />}
                </span>
              </button>
              <AnimatePresence>
                {openAccordion === 'description' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.25, ease: 'easeOut' }}
                    className="pdp-accordion-content"
                    style={{ overflow: 'hidden' }}
                  >
                    <p>
                      Experience the timeless beauty of the <strong>{product.name}</strong> from Aai Prints.
                      Each piece is thoughtfully produced using high-precision craftsmanship and durable finishes.
                    </p>
                    <p>
                      {product.description ||
                        'Designed to infuse serene spiritual aura and aesthetic elegance into temples, living rooms, and office entrances.'}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* 2. Specifications Table */}
            <div className="pdp-accordion-item">
              <button
                type="button"
                className={`pdp-accordion-header ${openAccordion === 'specs' ? 'active' : ''}`}
                onClick={() => toggleAccordionSection('specs')}
                aria-expanded={openAccordion === 'specs'}
              >
                <span>Specifications &amp; Dimensions</span>
                <span className="pdp-accordion-icon">
                  {openAccordion === 'specs' ? <Minus size={14} /> : <Plus size={14} />}
                </span>
              </button>
              <AnimatePresence>
                {openAccordion === 'specs' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.25, ease: 'easeOut' }}
                    className="pdp-accordion-content"
                    style={{ overflow: 'hidden' }}
                  >
                    <table className="pdp-specs-table">
                      <tbody>
                        <tr>
                          <th>Brand</th>
                          <td>OurOnlineDecor</td>
                        </tr>
                        <tr>
                          <th>Product ID</th>
                          <td>AAP-{String(product.id).padStart(4, '0')}</td>
                        </tr>
                        {product.category && (
                          <tr>
                            <th>Category</th>
                            <td>{product.category}</td>
                          </tr>
                        )}
                        {product.subcategory && (
                          <tr>
                            <th>Subcategory</th>
                            <td>{product.subcategory}</td>
                          </tr>
                        )}
                        {product.specifications &&
                          Object.entries(product.specifications).map(([key, val]) => (
                            <tr key={key}>
                              <th style={{ textTransform: 'capitalize' }}>
                                {key.replace(/([A-Z])/g, ' $1')}
                              </th>
                              <td>{val}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* 3. Delivery & Dispatch Area */}
            <div className="pdp-accordion-item">
              <button
                type="button"
                className={`pdp-accordion-header ${openAccordion === 'delivery' ? 'active' : ''}`}
                onClick={() => toggleAccordionSection('delivery')}
                aria-expanded={openAccordion === 'delivery'}
              >
                <span>Delivery &amp; Packaging Details</span>
                <span className="pdp-accordion-icon">
                  {openAccordion === 'delivery' ? <Minus size={14} /> : <Plus size={14} />}
                </span>
              </button>
              <AnimatePresence>
                {openAccordion === 'delivery' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.25, ease: 'easeOut' }}
                    className="pdp-accordion-content"
                    style={{ overflow: 'hidden' }}
                  >
                    <p>
                      <strong>Dispatch:</strong> Orders are packaged and dispatched within 2 business days.
                    </p>
                    <p>
                      <strong>Return &amp; Replacement:</strong> Eligible within 3 days after delivery for transit damage or defects (continuous uncut unboxing video required).
                    </p>
                    <p>
                      <strong>Protective Packaging:</strong> Items are encased in corner-protected, shock-absorbent packaging to ensure safe transit.
                    </p>
                    <p>
                      <strong>Tracking:</strong> A live shipment tracking link is shared via SMS and Email once the order is handed to the delivery courier.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

          </div>
        </div>
      </section>

      {/* ── 4. Related Products Section ── */}
      {relatedProducts.length > 0 && (
        <section className="pdp-related-section">
          <div className="pdp-container">
            <h2 className="pdp-related-title">You May Also Like</h2>
            <p className="pdp-related-subtitle">Carefully matched pieces from our  decor collection</p>

            <div className="pdp-related-grid">
              {relatedProducts.map((rel) => {
                const relFav = isInWishlist(rel.id);
                const relHasImg = Boolean(rel.image && !rel.image.includes('placeholder'));

                return (
                  <article key={rel.id} className="pdp-rel-card">
                    {rel.tag && (
                      <div className={`prod-tag prod-tag--${rel.tag.replace(/\s+/g, '-').toLowerCase()}`}>
                        {rel.tag}
                      </div>
                    )}

                    {/* Wishlist Button */}
                    <button
                      type="button"
                      className={`prod-wishlist-btn ${relFav ? 'is-active' : ''}`}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        toggleWishlist(rel);
                      }}
                      aria-label={relFav ? 'Remove from wishlist' : 'Add to wishlist'}
                    >
                      <Heart
                        size={18}
                        fill={relFav ? '#e53935' : 'none'}
                        stroke={relFav ? '#e53935' : '#444'}
                        strokeWidth={2}
                      />
                    </button>

                    {/* Related Image Area */}
                    <div
                      className="pdp-rel-img-wrap"
                      onClick={() => onSelectProduct && onSelectProduct(rel)}
                      title={rel.name}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectProduct && onSelectProduct(rel);
                        }
                      }}
                    >
                      {relHasImg ? (
                        <img
                          src={rel.image}
                          alt={rel.name}
                          className="pdp-rel-img"
                          loading="lazy"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="pdp-rel-img-empty" aria-hidden="true" />
                      )}
                    </div>

                    <div className="pdp-rel-info">
                      <span className="pdp-rel-cat">{rel.category}</span>
                      <h3
                        className="pdp-rel-name"
                        onClick={() => onSelectProduct && onSelectProduct(rel)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelectProduct && onSelectProduct(rel);
                          }
                        }}
                      >
                        {rel.name}
                      </h3>
                      <div className="pdp-rel-price">₹{rel.price}</div>
                      <button
                        type="button"
                        className="pdp-rel-view-btn"
                        onClick={() => onSelectProduct && onSelectProduct(rel)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      >
                        <span>View Product</span>
                        <ArrowRight size={14} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ── 5. Zoom Modal (Portaled to document.body to guarantee 100vw/100vh viewport coverage) ── */}
      {isZoomOpen && currentImageSrc && createPortal(
        <div className="pdp-zoom-overlay" onClick={() => setIsZoomOpen(false)}>
          <div
            className="pdp-zoom-content"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={handleGalleryTouchStart}
            onTouchEnd={handleGalleryTouchEnd}
          >
            <button
              type="button"
              className="pdp-zoom-close"
              onClick={() => setIsZoomOpen(false)}
              aria-label="Close zoomed view"
            >
              <X size={20} strokeWidth={2} />
            </button>
            <img
              src={currentImageSrc}
              alt={product.name}
              className="pdp-zoom-img"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <p className="pdp-zoom-caption">{product.name}</p>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
