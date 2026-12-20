import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import {
  Building2,
  Package,
  Search,
  X,
  Phone,
  Mail,
  MessageCircle,
  ArrowRight,
  CheckCircle2,
  Send,
  Truck,
} from 'lucide-react';
import { fetchB2BProducts, B2B_CATEGORIES } from '../services/b2bService';
import { resolveProductPackOptions } from '../utils/shipping';
import { useAuth } from '../context/AuthContext';
import SeoHead from '../components/SeoHead';
import FaqSection from '../components/FaqSection';
import { buildBreadcrumbSchema, buildCollectionSchema, buildFaqSchema } from '../utils/seo';
import { B2B_FAQS } from '../data/faqData';
import './B2BPortalPage.css';

/**
 * Wholesale Catalog Preview Card (Navigates to clean B2B Product Page for Pack Option choice)
 */
function WholesaleProductCard({ product, onOpenProduct }) {
  const packOptions = useMemo(() => resolveProductPackOptions(product), [product]);
  const images =
    Array.isArray(product.images) && product.images.length > 0
      ? product.images.filter(Boolean)
      : product.image
      ? [product.image]
      : [];
  const primaryImg = images[0] || '/new-images/product-placeholder.jpg';
  const starterPack = packOptions[0] || null;
  const slugOrId = product.slug || product._id || product.id;

  return (
    <article className="wholesale-card">
      <a
        href={`/b2b/${encodeURIComponent(slugOrId)}`}
        className="wholesale-card-img-wrap"
        onClick={(e) => {
          e.preventDefault();
          onOpenProduct(product);
        }}
      >
        <img
          src={primaryImg}
          alt={product.name}
          className="wholesale-card-img"
          loading="lazy"
          onError={(e) => {
            e.currentTarget.src = '/new-images/product-placeholder.jpg';
          }}
        />
        {starterPack && (
          <span className="wholesale-moq-pill">
            From {starterPack.packQuantity} pcs
          </span>
        )}
        {images.length > 1 && (
          <span className="wholesale-photo-badge">{images.length} photos</span>
        )}
      </a>

      <div className="wholesale-card-body">
        <span className="wholesale-card-category">{product.category}</span>
        <h3 className="wholesale-card-title">
          <a
            href={`/b2b/${encodeURIComponent(slugOrId)}`}
            onClick={(e) => {
              e.preventDefault();
              onOpenProduct(product);
            }}
            style={{ color: 'inherit', textDecoration: 'none' }}
          >
            {product.name}
          </a>
        </h3>
        <p className="wholesale-card-desc">{product.description}</p>

        {/* Starting Package Summary */}
        {starterPack && (
          <div className="wholesale-price-strip">
            <div className="wholesale-unit-price">
              <span className="price-label">Starting Package ({starterPack.label})</span>
              <span className="price-amount">
                ₹{Number(starterPack.packPrice).toLocaleString('en-IN')}{' '}
                <small className="price-unit">/ {starterPack.packQuantity} pcs</small>
              </span>
            </div>
            <div className="wholesale-pack-meta">
              <span>{packOptions.length} Pack Option{packOptions.length !== 1 ? 's' : ''}</span>
            </div>
          </div>
        )}

        {/* Pack Options Preview Chips (Read-only summary; chosen on product page) */}
        {packOptions.length > 0 && (
          <div className="wholesale-tiers-box">
            <span className="tiers-box-label">Available Pack Options:</span>
            <div className="tiers-chips-list">
              {packOptions.slice(0, 3).map((pk, idx) => (
                <div key={pk._id || idx} className="tier-chip">
                  <span className="tier-chip-range">
                    {pk.label} ({pk.packQuantity} pcs)
                  </span>
                  <strong className="tier-chip-price">
                    ₹{Number(pk.packPrice).toLocaleString('en-IN')}
                  </strong>
                  <small style={{ color: '#0f766e', fontSize: 10.5, fontWeight: 600 }}>
                    <Truck size={10} style={{ verticalAlign: 'middle', marginRight: 2 }} />
                    {pk.deliveryCharge > 0 ? `+₹${pk.deliveryCharge} del` : 'Free del'}
                  </small>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="wholesale-card-cta-wrap" style={{ marginTop: 'auto', paddingTop: 12 }}>
          <button
            type="button"
            className="wholesale-btn wholesale-btn-buy"
            style={{ width: '100%' }}
            onClick={() => onOpenProduct(product)}
          >
            <span>View Details &amp; Select Pack</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </article>
  );
}

/**
 * Wholesale Storefront Main Page
 */
export default function B2BPortalPage({
  onNavigateAdminB2B,
  isAdmin: propIsAdmin,
}) {
  const navigate = useNavigate();
  const handleAdminB2B = onNavigateAdminB2B || (() => navigate('/admin/b2b'));

  const { user, isAuthenticated } = useAuth();
  const isAdmin = propIsAdmin || (isAuthenticated && user?.role === 'admin');

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSubmitted, setContactSubmitted] = useState(false);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    fetchB2BProducts().then((data) => {
      if (isMounted) {
        setProducts(data);
        setLoading(false);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = p.name?.toLowerCase()?.includes(q);
        const matchDesc = p.description?.toLowerCase()?.includes(q);
        const matchCat = p.category?.toLowerCase()?.includes(q);
        if (!matchName && !matchDesc && !matchCat) return false;
      }
      return true;
    });
  }, [products, selectedCategory, searchQuery]);

  const handleOpenProduct = (product) => {
    const slugOrId = product.slug || product._id || product.id;
    navigate(`/b2b/${encodeURIComponent(slugOrId)}`);
  };

  const handleContactSubmit = (e) => {
    e.preventDefault();
    setContactSubmitted(true);
    setTimeout(() => {
      setContactSubmitted(false);
      setIsContactModalOpen(false);
      setContactName('');
      setContactEmail('');
      setContactPhone('');
      setContactMessage('');
    }, 2500);
  };

  return (
    <div className="wholesale-store-page">
      <SeoHead
        title="Wholesale & Bulk Store – Corporate Gifting, Corrugated Box, Fresh Wrap & MDF Board | Aai Prints"
        description="Factory-direct wholesale & bulk pack options on devotional decor, corporate gifting, corrugated boxes, fresh wrap, fridge magnets, and MDF boards across India."
        canonicalPath="/b2b"
        image={products[0]?.images?.[0] || products[0]?.image || '/new-images/cat-gift-combos.jpg'}
        structuredData={[
          buildCollectionSchema({
            name: 'Wholesale & Bulk Store | Aai Prints',
            description: 'Factory-direct wholesale pack options with fixed delivery charges. Share GST details on WhatsApp.',
            path: '/b2b',
            products: filteredProducts.map((p) => ({ ...p, isWholesale: true })),
          }),
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Wholesale / Bulk Store', path: '/b2b' },
          ]),
          buildFaqSchema(B2B_FAQS),
        ]}
      />

      <header className="wholesale-hero">
        <div className="wholesale-hero-wrap">
          <div className="wholesale-hero-content">
            <span className="wholesale-pill-badge">WHOLESALE / BULK STORE</span>
            <h1 className="wholesale-hero-title">Factory-Direct Wholesale Store</h1>
            <p className="wholesale-hero-subtitle">
              Choose ready-made Pack Options across devotional wall hangings, corporate gifting, corrugated boxes, fresh wrap, fridge magnets, and MDF boards — each with transparent package pricing, fixed delivery charges, 2-day dispatch, and GST invoicing via WhatsApp (+91 70149 45523).
            </p>

            <div className="wholesale-hero-actions">
              <button
                type="button"
                className="wholesale-contact-btn"
                onClick={() => setIsContactModalOpen(true)}
              >
                <Phone size={15} /> Contact Us
              </button>

              {isAdmin && (
                <button
                  type="button"
                  className="wholesale-admin-btn"
                  onClick={handleAdminB2B}
                >
                  <Building2 size={15} /> Manage Wholesale Catalog
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <section className="wholesale-catalog-section">
        <div className="wholesale-container">
          <div className="wholesale-section-top">
            <div>
              <span className="sec-eyebrow">CATALOG</span>
              <h2 className="sec-title">Wholesale Products</h2>
            </div>

            <div className="wholesale-search-bar">
              <Search size={16} className="search-icon" />
              <input
                type="text"
                placeholder="Search wholesale items..."
                className="search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="search-clear"
                  onClick={() => setSearchQuery('')}
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          <div className="wholesale-category-tabs">
            {B2B_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`wholesale-cat-tab ${selectedCategory === cat ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="wholesale-count-strip">
            <span>
              Showing <strong>{filteredProducts.length}</strong> wholesale products
            </span>
          </div>

          {loading ? (
            <div className="wholesale-loading-box">
              <div className="wholesale-spinner" />
              <p>Loading wholesale catalog...</p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="wholesale-empty-box">
              <Package size={48} strokeWidth={1.5} style={{ color: 'var(--teal)' }} />
              <h3>No Wholesale Products Found</h3>
              <p>
                {searchQuery || selectedCategory !== 'All'
                  ? 'Try selecting a different category or clearing the search.'
                  : 'No wholesale items in catalog yet. Admins can add products via the Wholesale Admin portal.'}
              </p>
              {(searchQuery || selectedCategory !== 'All') && (
                <button
                  type="button"
                  className="wholesale-btn-reset"
                  onClick={() => {
                    setSelectedCategory('All');
                    setSearchQuery('');
                  }}
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className="wholesale-grid">
              {filteredProducts.map((p) => (
                <WholesaleProductCard
                  key={p.id || p._id}
                  product={p}
                  onOpenProduct={handleOpenProduct}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      <FaqSection
        sectionId="b2b-faq"
        variant="b2b"
        eyebrow="WHOLESALE & B2B FAQS"
        title="Bulk Ordering, Pack Options & GST Invoicing"
        subtitle="Predetermined package tiers, pack-specific delivery charges, 2-day dispatch, 3-day replacement with unboxing video, and WhatsApp GST support."
        faqs={B2B_FAQS}
      />

      {isContactModalOpen && createPortal(
        <div
          className="wholesale-modal-overlay"
          onClick={() => setIsContactModalOpen(false)}
        >
          <div
            className="wholesale-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="wholesale-modal-header">
              <div>
                <h3>Contact Wholesale Desk</h3>
                <p>Have bulk questions or need a GST invoice? Reach our team directly.</p>
              </div>
              <button
                type="button"
                className="wholesale-modal-close"
                onClick={() => setIsContactModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="wholesale-contact-channels">
              <a href="tel:+917014945523" className="contact-channel-pill">
                <Phone size={15} />
                <span>+91 70149 45523</span>
              </a>
              <a
                href="https://wa.me/917014945523?text=Namaste%20Aai%20Prints%20Wholesale%20Team,%20I%20have%20an%20inquiry%20regarding%20bulk%20orders."
                target="_blank"
                rel="noreferrer"
                className="contact-channel-pill whatsapp"
              >
                <MessageCircle size={15} />
                <span>Chat on WhatsApp</span>
              </a>
              <a href="mailto:ouronlinedecor@aaiprints.com" className="contact-channel-pill">
                <Mail size={15} />
                <span>ouronlinedecor@aaiprints.com</span>
              </a>
            </div>

            {contactSubmitted ? (
              <div className="wholesale-contact-success">
                <CheckCircle2 size={36} style={{ color: '#059669' }} />
                <h4>Message Sent Successfully!</h4>
                <p>Our wholesale team has received your message and will contact you shortly.</p>
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} className="wholesale-contact-form">
                <div className="form-field">
                  <label>Your Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Enter your name"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                  />
                </div>

                <div className="form-row">
                  <div className="form-field">
                    <label>Phone Number *</label>
                    <input
                      type="tel"
                      required
                      placeholder="e.g. +91 70149 45523"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <label>Email Address</label>
                    <input
                      type="email"
                      placeholder="name@company.com"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-field">
                  <label>Your Message / Requirement *</label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Tell us what you are looking for..."
                    value={contactMessage}
                    onChange={(e) => setContactMessage(e.target.value)}
                  />
                </div>

                <button type="submit" className="wholesale-contact-submit">
                  <Send size={15} /> Send Message
                </button>
              </form>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
