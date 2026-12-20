import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Package,
  Truck,
  ShoppingCart,
  Zap,
  Check,
  ShieldCheck,
  MessageCircle,
  AlertCircle,
} from 'lucide-react';
import { fetchB2BProduct } from '../services/b2bService';
import { resolveProductPackOptions } from '../utils/shipping';
import { useWishlist } from '../context/WishlistContext';
import SeoHead from '../components/SeoHead';
import ExpandableDescription from '../components/ExpandableDescription';
import { buildProductSchema, buildBreadcrumbSchema, truncateDescription } from '../utils/seo';
import './B2BProductDetailPage.css';

export default function B2BProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { addToCart, setIsCartOpen } = useWishlist();

  const [product, setProduct] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedPackIdx, setSelectedPackIdx] = useState(0);
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setActiveImageIdx(0);
    setSelectedPackIdx(0);

    fetchB2BProduct(slug)
      .then((data) => {
        if (isMounted) {
          setProduct(data || null);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (isMounted) {
          setProduct(null);
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [slug]);

  const galleryImages = useMemo(() => {
    if (!product) return [];
    const list =
      Array.isArray(product.images) && product.images.length > 0
        ? product.images.filter((img) => img && !String(img).includes('placeholder'))
        : product.image && !String(product.image).includes('placeholder')
        ? [product.image]
        : [];
    return list.length > 0 ? list : ['/new-images/product-placeholder.jpg'];
  }, [product]);

  const packOptions = useMemo(() => resolveProductPackOptions(product), [product]);
  const selectedPack = packOptions[selectedPackIdx] || packOptions[0] || null;

  const isSelectedPackOutOfStock = selectedPack
    ? !selectedPack.inStock || selectedPack.stock <= 0
    : false;

  const buildCartPayload = () => {
    if (!product || !selectedPack) return null;
    const prodId = product._id || product.id;
    const validVariantId =
      selectedPack._id && !String(selectedPack._id).startsWith('legacy-')
        ? selectedPack._id
        : null;

    return {
      productPayload: {
        id: prodId,
        _id: prodId,
        name: `${product.name} (${selectedPack.label})`,
        productName: product.name,
        slug: product.slug || prodId,
        category: product.category,
        price: selectedPack.packPrice,
        basePrice: selectedPack.packPrice,
        image: galleryImages[0],
        images: galleryImages,
        isWholesale: true,
        variantId: validVariantId,
        variantName: selectedPack.label,
        packQuantity: selectedPack.packQuantity,
        deliveryCharge: selectedPack.deliveryCharge,
      },
      selectedVariant: {
        id: validVariantId,
        label: `${selectedPack.label} (${selectedPack.packQuantity} pcs)`,
        packQuantity: selectedPack.packQuantity,
        deliveryCharge: selectedPack.deliveryCharge,
      },
    };
  };

  const handleAddPackToCart = () => {
    const built = buildCartPayload();
    if (!built || isSelectedPackOutOfStock) return;
    addToCart(built.productPayload, 1, built.selectedVariant);
    setAddedFeedback(true);
    setIsCartOpen(true);
    setTimeout(() => setAddedFeedback(false), 2000);
  };

  const handleBuyPackNow = () => {
    const built = buildCartPayload();
    if (!built || isSelectedPackOutOfStock) return;
    addToCart(built.productPayload, 1, built.selectedVariant);
    navigate('/checkout');
  };

  if (isLoading) {
    return (
      <div className="b2b-pdp-page">
        <div className="b2b-pdp-container">
          <div className="b2b-pdp-loading">
            <div className="b2b-pdp-spinner" />
            <p>Loading wholesale specification…</p>
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="b2b-pdp-page">
        <SeoHead title="Product Not Found – Wholesale | Aai Prints" noindex />
        <div className="b2b-pdp-container">
          <div className="b2b-pdp-not-found">
            <AlertCircle size={40} />
            <h1>Wholesale product not found</h1>
            <p>This listing may have been removed or updated.</p>
            <button
              type="button"
              className="b2b-pdp-back-btn"
              onClick={() => navigate('/b2b')}
            >
              <ArrowLeft size={15} /> Back to Wholesale Store
            </button>
          </div>
        </div>
      </div>
    );
  }

  const canonicalPath = `/b2b/${product.slug || product._id}`;
  const specDims = product.specifications?.Dimensions || product.specifications?.get?.('Dimensions');
  const specMat = product.specifications?.Material || product.specifications?.get?.('Material');

  const packageTotal = selectedPack
    ? Number(selectedPack.packPrice) + Number(selectedPack.deliveryCharge || 0)
    : 0;
  const maxPackQuantity =
    packOptions.length > 0
      ? Math.max(...packOptions.map((p) => Number(p.packQuantity) || 0))
      : 0;
  const customBulkWhatsAppUrl = `https://wa.me/917014945523?text=${encodeURIComponent(
    `Namaste Aai Prints B2B Desk, I want to place an order for more than ${maxPackQuantity} pcs of "${product.name}" (${product.category}). Please share bulk pricing and delivery charges.`
  )}`;

  return (
    <div className="b2b-pdp-page">
      <SeoHead
        title={`${product.name} – Wholesale Pack Options | Aai Prints`}
        description={truncateDescription(
          `${product.name} (${product.category}). ${product.description || ''} ${
            selectedPack
              ? `Starting from ${selectedPack.label} at ₹${selectedPack.packPrice}.`
              : ''
          }`,
          158
        )}
        canonicalPath={canonicalPath}
        type="product"
        image={galleryImages[0]}
        price={selectedPack?.packPrice}
        availability={isSelectedPackOutOfStock ? 'out of stock' : 'in stock'}
        structuredData={[
          buildProductSchema(
            { ...product, category: `${product.category} (Wholesale)` },
            {
              activePrice: selectedPack?.packPrice,
              activeInStock: !isSelectedPackOutOfStock,
              canonicalPath,
            }
          ),
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Wholesale Store', path: '/b2b' },
            { name: product.name, path: canonicalPath },
          ]),
        ]}
      />

      <div className="b2b-pdp-container">
        {/* Minimal Breadcrumb */}
        <nav className="b2b-pdp-breadcrumb" aria-label="Breadcrumb">
          <Link to="/b2b" className="b2b-pdp-back-link">
            <ArrowLeft size={14} /> Wholesale Store
          </Link>
          <span className="b2b-pdp-sep">/</span>
          <span className="b2b-pdp-crumb-cat">{product.category}</span>
          <span className="b2b-pdp-sep">/</span>
          <span className="b2b-pdp-crumb-curr">{product.name}</span>
        </nav>

        <div className="b2b-pdp-layout">
          {/* ── Left: Simple Multi-Image Gallery ── */}
          <div className="b2b-pdp-gallery">
            <div className="b2b-pdp-main-stage">
              <img
                src={galleryImages[activeImageIdx] || galleryImages[0]}
                alt={`${product.name} — view ${activeImageIdx + 1}`}
                className="b2b-pdp-main-img"
                onError={(e) => {
                  e.currentTarget.src = '/new-images/product-placeholder.jpg';
                }}
              />
              {galleryImages.length > 1 && (
                <>
                  <button
                    type="button"
                    className="b2b-pdp-nav prev"
                    aria-label="Previous image"
                    onClick={() =>
                      setActiveImageIdx(
                        (prev) => (prev - 1 + galleryImages.length) % galleryImages.length
                      )
                    }
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    className="b2b-pdp-nav next"
                    aria-label="Next image"
                    onClick={() =>
                      setActiveImageIdx((prev) => (prev + 1) % galleryImages.length)
                    }
                  >
                    <ChevronRight size={18} />
                  </button>
                  <span className="b2b-pdp-img-count">
                    {activeImageIdx + 1} / {galleryImages.length}
                  </span>
                </>
              )}
            </div>

            {galleryImages.length > 1 && (
              <div className="b2b-pdp-thumbs" role="list">
                {galleryImages.map((src, idx) => (
                  <button
                    key={`${src}-${idx}`}
                    type="button"
                    className={`b2b-pdp-thumb ${idx === activeImageIdx ? 'active' : ''}`}
                    onClick={() => setActiveImageIdx(idx)}
                    aria-label={`View image ${idx + 1}`}
                  >
                    <img
                      src={src}
                      alt={`${product.name} thumbnail ${idx + 1}`}
                      onError={(e) => {
                        e.currentTarget.src = '/new-images/product-placeholder.jpg';
                      }}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* ── Right: Description + Pack Option Selector ── */}
          <div className="b2b-pdp-details">
            <div className="b2b-pdp-meta-row">
              <span className="b2b-pdp-cat-tag">{product.category}</span>
              <span className="b2b-pdp-dispatch-tag">Dispatches in 2 Business Days</span>
            </div>

            <h1 className="b2b-pdp-title">{product.name}</h1>

            <ExpandableDescription
              text={product.description}
              resetKey={product._id || product.id || slug}
              className="b2b-pdp-desc"
              wrapperClassName="b2b-pdp-desc-wrap"
              buttonClassName="b2b-pdp-read-more-btn"
            />

            {/* Quick Specifications Table (if provided) */}
            {(specDims || specMat || product.hsnCode) && (
              <div className="b2b-pdp-specs">
                {specDims && (
                  <div className="b2b-pdp-spec-cell">
                    <span>Dimensions</span>
                    <strong>{specDims}</strong>
                  </div>
                )}
                {specMat && (
                  <div className="b2b-pdp-spec-cell">
                    <span>Material / Spec</span>
                    <strong>{specMat}</strong>
                  </div>
                )}
                {product.hsnCode && (
                  <div className="b2b-pdp-spec-cell">
                    <span>HSN Code</span>
                    <strong>{product.hsnCode}</strong>
                  </div>
                )}
              </div>
            )}

            {/* ── Predetermined Pack Options ── */}
            <div className="b2b-pdp-packs-block">
              <div className="b2b-pdp-packs-head">
                <h2>Select Package Option</h2>
                <span>Pre-configured packs with fixed delivery charge</span>
              </div>

              <div className="b2b-pdp-pack-list" role="radiogroup" aria-label="Select Pack Option">
                {packOptions.map((pack, idx) => {
                  const isSelected = idx === selectedPackIdx;
                  const outOfStock = !pack.inStock || pack.stock <= 0;
                  const perUnit =
                    pack.packQuantity > 0
                      ? Math.round((pack.packPrice / pack.packQuantity) * 100) / 100
                      : pack.packPrice;

                  return (
                    <button
                      key={pack._id || idx}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      disabled={outOfStock}
                      onClick={() => setSelectedPackIdx(idx)}
                      className={`b2b-pdp-pack-card ${isSelected ? 'selected' : ''} ${
                        outOfStock ? 'out-of-stock' : ''
                      }`}
                    >
                      <div className="pack-card-left">
                        <div className="pack-radio-dot" aria-hidden="true">
                          {isSelected && <Check size={12} strokeWidth={3} />}
                        </div>
                        <div>
                          <div className="pack-card-title-row">
                            <strong>{pack.label}</strong>
                            <span className="pack-units-pill">
                              <Package size={12} /> {pack.packQuantity} pcs
                            </span>
                            {outOfStock && <span className="pack-oos-pill">Out of stock</span>}
                          </div>
                          <div className="pack-card-sub">
                            <span>₹{perUnit.toLocaleString('en-IN')} / unit</span>
                            <span className="dot">•</span>
                            <span className="pack-delivery-line">
                              <Truck size={12} />{' '}
                              {pack.deliveryCharge > 0
                                ? `₹${Number(pack.deliveryCharge).toLocaleString('en-IN')} delivery`
                                : 'Free delivery'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="pack-card-price">
                        ₹{Number(pack.packPrice).toLocaleString('en-IN')}
                      </div>
                    </button>
                  );
                })}
              </div>

              {maxPackQuantity > 0 && (
                <div className="b2b-pdp-custom-bulk-card">
                  <div className="custom-bulk-copy">
                    <strong>Need more than {maxPackQuantity} pcs?</strong>
                    <span>Place a larger custom bulk order directly with our Wholesale Desk.</span>
                  </div>
                  <a
                    href={customBulkWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="b2b-pdp-wa-bulk-btn"
                  >
                    <MessageCircle size={15} />
                    <span>Contact on WhatsApp</span>
                  </a>
                </div>
              )}
            </div>

            {/* ── Selected Pack Summary Box ── */}
            {selectedPack && (
              <div className="b2b-pdp-summary-box">
                <div className="summary-line">
                  <span>
                    Selected Package ({selectedPack.label} · {selectedPack.packQuantity} pcs)
                  </span>
                  <strong>₹{Number(selectedPack.packPrice).toLocaleString('en-IN')}</strong>
                </div>
                <div className="summary-line">
                  <span>Pack Delivery Charge</span>
                  <strong>
                    {selectedPack.deliveryCharge > 0
                      ? `₹${Number(selectedPack.deliveryCharge).toLocaleString('en-IN')}`
                      : 'Free'}
                  </strong>
                </div>
                <div className="summary-divider" />
                <div className="summary-line total">
                  <span>Total (1 Pack incl. Delivery)</span>
                  <strong>₹{packageTotal.toLocaleString('en-IN')}</strong>
                </div>
              </div>
            )}

            {/* ── Action Buttons ── */}
            <div className="b2b-pdp-actions">
              <button
                type="button"
                className={`b2b-pdp-btn secondary ${addedFeedback ? 'added' : ''}`}
                onClick={handleAddPackToCart}
                disabled={!selectedPack || isSelectedPackOutOfStock}
              >
                {addedFeedback ? (
                  <>
                    <Check size={17} /> Added Pack to Cart
                  </>
                ) : (
                  <>
                    <ShoppingCart size={17} /> Add Pack to Cart
                  </>
                )}
              </button>

              <button
                type="button"
                className="b2b-pdp-btn primary"
                onClick={handleBuyPackNow}
                disabled={!selectedPack || isSelectedPackOutOfStock}
              >
                <Zap size={16} /> Buy Selected Pack
              </button>
            </div>

            {/* Minimal Policy Footer Notes */}
            <div className="b2b-pdp-notes">
              <div className="note-item">
                <ShieldCheck size={15} />
                <span>3-day return/replacement after delivery (uncut unboxing video required).</span>
              </div>
              <div className="note-item">
                <MessageCircle size={15} />
                <span>
                  Need a GST Tax Invoice?{' '}
                  <a
                    href={`https://wa.me/917014945523?text=${encodeURIComponent(
                      `Namaste Aai Prints B2B Desk, I need a GST invoice / bulk assistance for "${product.name}".`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Share GSTIN on WhatsApp (+91 70149 45523)
                  </a>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
