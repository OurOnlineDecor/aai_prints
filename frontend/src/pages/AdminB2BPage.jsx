import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import {
  Building2,
  PackagePlus,
  Layers,
  Trash2,
  Plus,
  CheckCircle2,
  AlertCircle,
  UploadCloud,
  X,
  Loader2,
  Pencil,
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Save,
  Sparkles,
  Package,
  Image as ImageIcon,
  Truck,
  Star,
} from 'lucide-react';
import { api } from '../services/api';
import {
  fetchB2BProducts,
  createB2BProduct,
  updateB2BProduct,
  deleteB2BProduct,
  B2B_CATEGORIES,
} from '../services/b2bService';
import { resolveProductPackOptions } from '../utils/shipping';
import SeoHead from '../components/SeoHead';
import './AdminB2BPage.css';

function createDefaultPackOption(packQuantity = 10, packPrice = 450, deliveryCharge = 0) {
  return {
    label: `Pack of ${packQuantity}`,
    packQuantity,
    packPrice,
    deliveryCharge,
    stock: 100,
  };
}

/**
 * Reusable Pack Options Editor (Amount, Package Price, Delivery Charge, Stock)
 */
function PackOptionsEditor({
  entries,
  onAdd,
  onUpdate,
  onRemove,
  inputClassName = 'admin-b2b-input',
}) {
  return (
    <div className="b2b-tier-pricing-wrap">
      <div className="admin-price-entries-list">
        {entries.map((entry, idx) => {
          const qty = Math.max(1, Number(entry.packQuantity) || 1);
          const price = Number(entry.packPrice) || 0;
          const perUnit = price > 0 ? Math.round((price / qty) * 100) / 100 : 0;

          return (
            <div key={idx} className="admin-pack-entry-row">
              <div className="entry-col">
                <label>Pack Name / Label</label>
                <input
                  type="text"
                  className={inputClassName}
                  value={entry.label}
                  onChange={(e) => onUpdate(idx, 'label', e.target.value)}
                  placeholder={`e.g. Pack of ${qty}`}
                />
              </div>

              <div className="entry-col">
                <label>Items in Pack *</label>
                <input
                  type="number"
                  min="1"
                  className={inputClassName}
                  value={entry.packQuantity}
                  onChange={(e) => onUpdate(idx, 'packQuantity', e.target.value)}
                  placeholder="e.g. 10"
                  required
                />
              </div>

              <div className="entry-col">
                <label>
                  Package Price (₹) *{' '}
                  {perUnit > 0 && (
                    <span className="b2b-pack-per-unit" style={{ display: 'inline', marginLeft: 4 }}>
                      (₹{perUnit}/pc)
                    </span>
                  )}
                </label>
                <input
                  type="number"
                  min="1"
                  className={inputClassName}
                  value={entry.packPrice}
                  onChange={(e) => onUpdate(idx, 'packPrice', e.target.value)}
                  placeholder="e.g. 1500"
                  required
                />
              </div>

              <div className="entry-col">
                <label>Delivery Charge (₹) *</label>
                <input
                  type="number"
                  min="0"
                  className={inputClassName}
                  value={entry.deliveryCharge}
                  onChange={(e) => onUpdate(idx, 'deliveryCharge', e.target.value)}
                  placeholder="0 for Free"
                  required
                />
              </div>

              <div className="entry-col">
                <label>Packs in Stock</label>
                <input
                  type="number"
                  min="0"
                  className={inputClassName}
                  value={entry.stock}
                  onChange={(e) => onUpdate(idx, 'stock', e.target.value)}
                  placeholder="100"
                />
              </div>

              <button
                type="button"
                className="entry-del-btn"
                onClick={() => onRemove(idx)}
                disabled={entries.length <= 1}
                title="Remove pack option"
              >
                <Trash2 size={16} />
              </button>
            </div>
          );
        })}
      </div>

      <div className="add-tier-action-row" style={{ marginTop: 12 }}>
        <button type="button" className="admin-b2b-btn-secondary" onClick={onAdd}>
          <Plus size={14} /> Add Another Pack Option
        </button>
      </div>
    </div>
  );
}

/**
 * Reusable Multi-Image Uploader & Gallery Grid
 */
function MultiImageUploader({
  images,
  onUploadFiles,
  onRemove,
  onMove,
  isUploading,
  uploadError,
  isDragging,
  setIsDragging,
  fileInputRef,
  showManualUrl,
  setShowManualUrl,
  manualUrlInput,
  setManualUrlInput,
  onAddManualUrl,
}) {
  return (
    <div>
      <div
        className={`admin-b2b-upload-dropzone ${isDragging ? 'dragging' : ''} ${
          isUploading ? 'uploading' : ''
        }`}
        onClick={() => !isUploading && fileInputRef.current && fileInputRef.current.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const files = Array.from(e.dataTransfer.files || []);
          if (files.length > 0) onUploadFiles(files);
        }}
      >
        {isUploading ? (
          <div className="admin-b2b-upload-content">
            <Loader2 size={26} className="admin-b2b-spin" style={{ color: 'var(--teal)' }} />
            <strong>Uploading Images to Cloudinary...</strong>
            <small>Generating CDN links</small>
          </div>
        ) : (
          <div className="admin-b2b-upload-content">
            <div className="admin-b2b-upload-icon-circle">
              <UploadCloud size={22} style={{ color: 'var(--teal)' }} />
            </div>
            <strong>Click to upload product photos (Multiple allowed)</strong>
            <small>or drag &amp; drop up to 8 images at once (JPG, PNG, WEBP up to 10MB each)</small>
            <span className="admin-b2b-upload-btn-chip">Choose Photos</span>
          </div>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/gif"
        style={{ display: 'none' }}
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          if (files.length > 0) onUploadFiles(files);
        }}
        disabled={isUploading}
      />

      {uploadError && (
        <div className="admin-b2b-upload-error">
          <AlertCircle size={14} />
          <span>{uploadError}</span>
        </div>
      )}

      {images.length > 0 && (
        <div className="admin-b2b-gallery-grid">
          {images.map((url, idx) => (
            <div key={`${url}-${idx}`} className="admin-b2b-gallery-card">
              <div className="admin-b2b-gallery-img-wrap">
                <img
                  src={url}
                  alt={`Wholesale asset ${idx + 1}`}
                  onError={(e) => {
                    e.currentTarget.src = '/new-images/product-placeholder.jpg';
                  }}
                />
                {idx === 0 && <span className="admin-b2b-primary-pill">Primary</span>}
              </div>
              <div className="admin-b2b-gallery-actions">
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    type="button"
                    className="gallery-mini-btn"
                    onClick={() => onMove(idx, idx - 1)}
                    disabled={idx === 0}
                    title="Move left"
                  >
                    <ArrowLeft size={12} />
                  </button>
                  <button
                    type="button"
                    className="gallery-mini-btn"
                    onClick={() => onMove(idx, idx + 1)}
                    disabled={idx === images.length - 1}
                    title="Move right"
                  >
                    <ArrowRight size={12} />
                  </button>
                  {idx > 0 && (
                    <button
                      type="button"
                      className="gallery-mini-btn"
                      onClick={() => onMove(idx, 0)}
                      title="Make primary cover"
                    >
                      <Star size={11} />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  className="gallery-mini-btn danger"
                  onClick={() => onRemove(idx)}
                  title="Remove photo"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="admin-b2b-manual-toggle">
        <button
          type="button"
          className="admin-b2b-link-toggle"
          onClick={() => setShowManualUrl(!showManualUrl)}
        >
          {showManualUrl ? '− Hide image URL input' : '+ Or add photo via direct URL'}
        </button>
        {showManualUrl && (
          <div className="admin-b2b-manual-url-row">
            <input
              type="text"
              className="admin-b2b-input"
              placeholder="https://... or /new-images/..."
              value={manualUrlInput}
              onChange={(e) => setManualUrlInput(e.target.value)}
            />
            <button
              type="button"
              className="admin-b2b-btn-secondary"
              onClick={onAddManualUrl}
            >
              Add URL
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminB2BPage({ onNavigateHome, onNavigateB2BPortal }) {
  const navigate = useNavigate();
  const handleHome = onNavigateHome || (() => navigate('/'));
  const handlePortal = onNavigateB2BPortal || (() => navigate('/b2b'));

  const [activeTab, setActiveTab] = useState('products');
  const [b2bProducts, setB2bProducts] = useState([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // ── Add Wholesale Product Form State ──
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Corrugated Box');
  const [description, setDescription] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [material, setMaterial] = useState('');
  const [images, setImages] = useState([]);
  const [manualUrlInput, setManualUrlInput] = useState('');
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showManualUrl, setShowManualUrl] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  const [packEntries, setPackEntries] = useState([
    createDefaultPackOption(10, 450, 80),
  ]);

  // ── Edit Wholesale Product Modal State ──
  const [editingProduct, setEditingProduct] = useState(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState('Corrugated Box');
  const [editDescription, setEditDescription] = useState('');
  const [editDimensions, setEditDimensions] = useState('');
  const [editMaterial, setEditMaterial] = useState('');
  const [editImages, setEditImages] = useState([]);
  const [editManualUrlInput, setEditManualUrlInput] = useState('');
  const [isUploadingEditImage, setIsUploadingEditImage] = useState(false);
  const [editUploadError, setEditUploadError] = useState(null);
  const [showEditManualUrl, setShowEditManualUrl] = useState(false);
  const [isUpdatingProduct, setIsUpdatingProduct] = useState(false);
  const [isEditDragging, setIsEditDragging] = useState(false);
  const editFileInputRef = useRef(null);
  const [editPackEntries, setEditPackEntries] = useState([]);

  useEffect(() => {
    if (!editingProduct) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setEditingProduct(null);
      } else if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        const form = document.getElementById('admin-b2b-edit-form');
        if (form) form.requestSubmit();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editingProduct]);

  const scrollToEditSection = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const loadProducts = async () => {
    setIsLoadingProducts(true);
    const prods = await fetchB2BProducts();
    setB2bProducts(prods);
    setIsLoadingProducts(false);
  };

  useEffect(() => {
    loadProducts();
  }, []);

  // ── Shared Pack Entry Mutations ──
  const addPackRow = (setter) => {
    setter((prev) => {
      const last = prev[prev.length - 1];
      const nextQty = last ? Math.max(1, Number(last.packQuantity) + 15) : 10;
      const nextPrice = last ? Math.max(50, Math.round(Number(last.packPrice) * 2)) : 900;
      const nextDel = last ? Number(last.deliveryCharge) || 0 : 0;
      return [...prev, createDefaultPackOption(nextQty, nextPrice, nextDel)];
    });
  };

  const updatePackRow = (setter, idx, field, val) => {
    setter((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const updated = { ...row, [field]: val };
        if (field === 'packQuantity' && (!row.label || row.label === `Pack of ${row.packQuantity}`)) {
          updated.label = `Pack of ${val || 1}`;
        }
        return updated;
      })
    );
  };

  const removePackRow = (setter, idx) => {
    setter((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  };

  // ── Shared Multi-Image Upload & Gallery Handlers ──
  const uploadMultipleFiles = async (files, setImagesFn, setLoadingFn, setErrFn, inputRef) => {
    const validFiles = files.filter((f) => f.type.startsWith('image/') && f.size <= 10 * 1024 * 1024);
    if (validFiles.length === 0) {
      setErrFn('Please select valid image files (PNG, JPG, WEBP) under 10MB each.');
      return;
    }

    try {
      setLoadingFn(true);
      setErrFn(null);

      const formData = new FormData();
      validFiles.slice(0, 8).forEach((f) => formData.append('images', f));
      formData.append('folder', 'aai_prints/wholesale');

      const res = await api.post('/media/upload-multiple', formData);
      const uploadedUrls = (res.data?.assets || [])
        .map((a) => a.url || a.secureUrl)
        .filter(Boolean);

      if (uploadedUrls.length > 0) {
        setImagesFn((prev) => [...prev, ...uploadedUrls]);
      } else {
        throw new Error('Images uploaded but failed to retrieve CDN URLs.');
      }
    } catch (err) {
      console.error('Wholesale multi-image upload error:', err);
      setErrFn(err.data?.message || err.message || 'Image upload failed. You can also add URLs directly.');
    } finally {
      setLoadingFn(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const addManualImageUrl = (rawVal, setManualFn, setImagesFn, setErrFn) => {
    const trimmed = rawVal.trim();
    if (!trimmed) return;
    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://') && !trimmed.startsWith('/')) {
      setErrFn('Please enter a valid HTTP/HTTPS or local image path.');
      return;
    }
    setImagesFn((prev) => [...prev, trimmed]);
    setManualFn('');
    setErrFn(null);
  };

  const removeImageAt = async (idx, list, setImagesFn) => {
    const targetUrl = list[idx];
    setImagesFn((prev) => prev.filter((_, i) => i !== idx));
    if (targetUrl && targetUrl.includes('cloudinary.com')) {
      api.delete(`/media?url=${encodeURIComponent(targetUrl)}`).catch(() => null);
    }
  };

  const moveImageAt = (fromIdx, toIdx, setImagesFn) => {
    setImagesFn((prev) => {
      if (toIdx < 0 || toIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    });
  };

  const buildSanitizedPackPayload = (entries, setErrFn) => {
    if (!entries || entries.length === 0) {
      setErrFn('Please add at least one Pack Option.');
      return null;
    }
    const sanitized = [];
    for (const entry of entries) {
      const packQuantity = parseInt(entry.packQuantity, 10);
      const packPrice = Number(entry.packPrice);
      const deliveryCharge = Number(entry.deliveryCharge);
      const stock = entry.stock !== '' && entry.stock != null ? Math.max(0, parseInt(entry.stock, 10) || 0) : 100;

      if (isNaN(packQuantity) || packQuantity < 1) {
        setErrFn('Each Pack Option must specify at least 1 item.');
        return null;
      }
      if (isNaN(packPrice) || packPrice <= 0) {
        setErrFn('Each Pack Option must have a valid package price (₹).');
        return null;
      }
      if (isNaN(deliveryCharge) || deliveryCharge < 0) {
        setErrFn('Delivery charge must be 0 or greater.');
        return null;
      }
      const clean = {
        label: entry.label && entry.label.trim() ? entry.label.trim() : `Pack of ${packQuantity}`,
        packQuantity,
        packPrice,
        deliveryCharge,
        stock,
        inStock: stock > 0,
      };
      if (entry._id && /^[0-9a-fA-F]{24}$/.test(String(entry._id))) {
        clean._id = entry._id;
      }
      sanitized.push(clean);
    }
    return sanitized;
  };

  // ── Create Wholesale Product ──
  const handleCreateProduct = async (e) => {
    e.preventDefault();
    setFeedback(null);
    setUploadError(null);

    if (images.length === 0) {
      setUploadError('Please upload at least 1 product photo or add an image URL.');
      setFeedback({ type: 'error', message: 'At least 1 product photo is required.' });
      return;
    }

    const formattedPacks = buildSanitizedPackPayload(packEntries, (msg) =>
      setFeedback({ type: 'error', message: msg })
    );
    if (!formattedPacks) return;

    const totalPackStock = formattedPacks.reduce((sum, p) => sum + p.stock, 0);
    setIsSubmitting(true);

    const payload = {
      name: name.trim(),
      category,
      description: description.trim(),
      packOptions: formattedPacks,
      stock: totalPackStock,
      images,
      specifications: {
        Dimensions: dimensions.trim(),
        Material: material.trim(),
      },
    };

    try {
      await createB2BProduct(payload);
      setFeedback({
        type: 'success',
        message: `Wholesale product "${name}" added with ${formattedPacks.length} pack option(s) and ${images.length} photo(s)!`,
      });
      setName('');
      setDescription('');
      setPackEntries([createDefaultPackOption(10, 450, 80)]);
      setDimensions('');
      setMaterial('');
      setImages([]);
      setManualUrlInput('');
      setShowManualUrl(false);
      loadProducts();
      setActiveTab('products');
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.data?.message || err.message || 'Failed to create wholesale product.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Edit Modal Handlers ──
  const handleOpenEditModal = (p) => {
    setEditingProduct(p);
    setEditName(p.name || '');
    setEditCategory(p.category || 'Corrugated Box');
    setEditDescription(p.description || '');
    setEditDimensions(p.specifications?.Dimensions || '');
    setEditMaterial(p.specifications?.Material || '');
    setEditImages(
      Array.isArray(p.images) && p.images.length > 0
        ? p.images.filter(Boolean)
        : p.image
        ? [p.image]
        : []
    );
    setEditManualUrlInput('');
    setEditUploadError(null);
    setShowEditManualUrl(false);

    const resolvedPacks = resolveProductPackOptions(p);
    setEditPackEntries(
      resolvedPacks.length > 0
        ? resolvedPacks.map((pk) => ({
            _id: pk._id,
            label: pk.label,
            packQuantity: pk.packQuantity,
            packPrice: pk.packPrice,
            deliveryCharge: pk.deliveryCharge,
            stock: pk.stock ?? 100,
          }))
        : [createDefaultPackOption(10, 450, 80)]
    );
  };

  const handleSaveEditProduct = async (e) => {
    e.preventDefault();
    if (!editingProduct) return;

    if (editImages.length === 0) {
      setEditUploadError('Please keep or upload at least 1 product image.');
      return;
    }

    const formattedPacks = buildSanitizedPackPayload(editPackEntries, setEditUploadError);
    if (!formattedPacks) return;

    const totalPackStock = formattedPacks.reduce((sum, p) => sum + p.stock, 0);
    setIsUpdatingProduct(true);

    const updatePayload = {
      name: editName.trim(),
      category: editCategory,
      description: editDescription.trim(),
      packOptions: formattedPacks,
      stock: totalPackStock,
      images: editImages,
      specifications: {
        Dimensions: editDimensions.trim(),
        Material: editMaterial.trim(),
      },
    };

    try {
      const prodId = editingProduct._id || editingProduct.id;
      await updateB2BProduct(prodId, updatePayload);
      setFeedback({
        type: 'success',
        message: `Wholesale product "${editName}" updated successfully!`,
      });
      setEditingProduct(null);
      loadProducts();
    } catch (err) {
      setEditUploadError(err.data?.message || err.message || 'Failed to update product.');
    } finally {
      setIsUpdatingProduct(false);
    }
  };

  const handleDeleteProduct = async (id, prodName) => {
    if (!window.confirm(`Permanently remove "${prodName}" from the Wholesale catalog?`)) {
      return;
    }
    try {
      await deleteB2BProduct(id);
      setB2bProducts((prev) => prev.filter((p) => p.id !== id && p._id !== id));
      setFeedback({
        type: 'success',
        message: `Wholesale product "${prodName}" removed from catalog.`,
      });
      if (editingProduct && (editingProduct._id || editingProduct.id) === id) {
        setEditingProduct(null);
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.data?.message || err.message || 'Delete failed.',
      });
    }
  };

  const totalPacksAcrossCatalog = b2bProducts.reduce(
    (sum, p) => sum + resolveProductPackOptions(p).length,
    0
  );

  return (
    <div className="admin-b2b-page">
      <SeoHead title="Wholesale Admin Studio | Aai Prints" noindex />
      {/* ── Top Header ── */}
      <header className="admin-b2b-header">
        <div className="admin-b2b-header-wrap">
          <div className="admin-b2b-breadcrumbs">
            <button type="button" onClick={handleHome} className="admin-b2b-crumb-btn">
              <ArrowLeft size={14} /> Main Store
            </button>
            <span className="crumb-sep">/</span>
            <span className="crumb-current">Admin Wholesale Catalog</span>
          </div>

          <div className="admin-b2b-header-main">
            <div>
              <span className="admin-b2b-tag">WHOLESALE MANAGEMENT</span>
              <h1 className="admin-b2b-title">Wholesale Store Manager</h1>
              <p className="admin-b2b-sub">
                Create and manage B2B products with multiple photos and predetermined Pack Options (items count, package price, and pack delivery charge).
              </p>
            </div>

            <div className="admin-b2b-header-actions">
              <button
                type="button"
                className="admin-b2b-btn-secondary"
                onClick={handlePortal}
                title="View Live Wholesale Store"
              >
                <ExternalLink size={14} /> View Wholesale Store
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* ── Stats Strip ── */}
      <div className="admin-b2b-container">
        <div className="admin-b2b-stats-grid">
          <div className="admin-b2b-stat-card">
            <span className="admin-b2b-stat-label">Active Wholesale Products</span>
            <span className="admin-b2b-stat-value">{b2bProducts.length}</span>
            <span className="admin-b2b-stat-sub">Live in wholesale catalog</span>
          </div>

          <div className="admin-b2b-stat-card">
            <span className="admin-b2b-stat-label">Configured Pack Options</span>
            <span className="admin-b2b-stat-value">{totalPacksAcrossCatalog}</span>
            <span className="admin-b2b-stat-sub">Predetermined packs with per-pack delivery</span>
          </div>
        </div>

        {/* ── Tabs Navigation ── */}
        <div className="admin-b2b-tabs">
          <button
            type="button"
            className={`admin-b2b-tab ${activeTab === 'products' ? 'active' : ''}`}
            onClick={() => setActiveTab('products')}
          >
            <Layers size={16} />
            Wholesale Catalog ({b2bProducts.length})
          </button>
          <button
            type="button"
            className={`admin-b2b-tab ${activeTab === 'add' ? 'active' : ''}`}
            onClick={() => setActiveTab('add')}
          >
            <PackagePlus size={16} />
            + Add Wholesale Product
          </button>
        </div>

        {/* ── Feedback Banner ── */}
        {feedback && (
          <div className={`admin-b2b-feedback ${feedback.type}`}>
            {feedback.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{feedback.message}</span>
            <button type="button" onClick={() => setFeedback(null)} className="feedback-close">
              ×
            </button>
          </div>
        )}

        {/* ════ TAB 1: ADD WHOLESALE PRODUCT ════ */}
        {activeTab === 'add' && (
          <div className="admin-b2b-card">
            <div className="admin-b2b-card-header">
              <h2>Add Product to Wholesale Store</h2>
              <p>
                Pre-configure fixed Pack Options (units per pack, package price, and specific delivery charge) and upload multiple product photos.
              </p>
            </div>

            <form onSubmit={handleCreateProduct} className="admin-b2b-form">
              <div className="admin-b2b-form-grid">
                <div className="admin-b2b-field">
                  <label>Product Title *</label>
                  <input
                    type="text"
                    className="admin-b2b-input"
                    placeholder="e.g. 3-Ply Corrugated Mailer Box (10x8x4 in)"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>

                <div className="admin-b2b-field">
                  <label>Wholesale Category *</label>
                  <select
                    className="admin-b2b-input"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    required
                  >
                    {B2B_CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="admin-b2b-field">
                <label>Description *</label>
                <textarea
                  rows={3}
                  className="admin-b2b-input"
                  placeholder="Describe dimensions, ply strength, materials, GSM, and packaging details..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                />
              </div>

              {/* ── Pack Options Builder ── */}
              <div className="admin-b2b-section-box">
                <div className="section-box-header">
                  <div>
                    <h3 className="section-box-title">Pack Options (Amount, Price &amp; Delivery) *</h3>
                    <p className="section-box-sub">
                      Buyers choose directly from these pre-set package options. Each option carries its own package price and delivery charge.
                    </p>
                  </div>
                </div>

                <PackOptionsEditor
                  entries={packEntries}
                  onAdd={() => addPackRow(setPackEntries)}
                  onUpdate={(idx, field, val) => updatePackRow(setPackEntries, idx, field, val)}
                  onRemove={(idx) => removePackRow(setPackEntries, idx)}
                />
              </div>

              {/* Specifications */}
              <div className="admin-b2b-form-grid">
                <div className="admin-b2b-field">
                  <label>Product Dimensions (Optional)</label>
                  <input
                    type="text"
                    className="admin-b2b-input"
                    placeholder="e.g. 10 x 8 x 4 inches"
                    value={dimensions}
                    onChange={(e) => setDimensions(e.target.value)}
                  />
                </div>

                <div className="admin-b2b-field">
                  <label>Materials / Finish (Optional)</label>
                  <input
                    type="text"
                    className="admin-b2b-input"
                    placeholder="e.g. Kraft 3-Ply Corrugated / Food-Grade Wrap"
                    value={material}
                    onChange={(e) => setMaterial(e.target.value)}
                  />
                </div>
              </div>

              {/* Multi-Image Upload */}
              <div className="admin-b2b-field">
                <div className="admin-b2b-field-header">
                  <label>Product Photographs ({images.length} selected) *</label>
                  <span className="admin-b2b-field-sub">Upload 1 or more product photos (first image is cover)</span>
                </div>

                <MultiImageUploader
                  images={images}
                  onUploadFiles={(files) =>
                    uploadMultipleFiles(files, setImages, setIsUploadingImage, setUploadError, fileInputRef)
                  }
                  onRemove={(idx) => removeImageAt(idx, images, setImages)}
                  onMove={(from, to) => moveImageAt(from, to, setImages)}
                  isUploading={isUploadingImage}
                  uploadError={uploadError}
                  isDragging={isDragging}
                  setIsDragging={setIsDragging}
                  fileInputRef={fileInputRef}
                  showManualUrl={showManualUrl}
                  setShowManualUrl={setShowManualUrl}
                  manualUrlInput={manualUrlInput}
                  setManualUrlInput={setManualUrlInput}
                  onAddManualUrl={() =>
                    addManualImageUrl(manualUrlInput, setManualUrlInput, setImages, setUploadError)
                  }
                />
              </div>

              <div className="admin-b2b-actions">
                <button
                  type="submit"
                  className="admin-b2b-submit-btn"
                  disabled={isSubmitting || isUploadingImage}
                >
                  {isSubmitting ? 'Publishing Product...' : 'Add Product to Wholesale Store'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ════ TAB 2: WHOLESALE CATALOG ════ */}
        {activeTab === 'products' && (
          <div className="admin-b2b-card">
            <div className="admin-b2b-card-header">
              <h2>Active Wholesale Catalog Items ({b2bProducts.length})</h2>
              <p>Manage wholesale product photos, Pack Options, package prices, and per-pack delivery charges.</p>
            </div>

            {isLoadingProducts ? (
              <div className="admin-b2b-loading">Loading wholesale catalog...</div>
            ) : b2bProducts.length === 0 ? (
              <div className="admin-b2b-empty">
                No wholesale products created yet. Add your first item in the Add tab above.
              </div>
            ) : (
              <div className="admin-b2b-table-wrap">
                <table className="admin-b2b-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Category</th>
                      <th>Pack Options &amp; Delivery</th>
                      <th>Pack Stock</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {b2bProducts.map((p) => {
                      const imgs = Array.isArray(p.images) && p.images.length > 0 ? p.images : p.image ? [p.image] : [];
                      const primaryImg = imgs[0] || '/new-images/product-placeholder.jpg';
                      const packs = resolveProductPackOptions(p);
                      const totalPackStock = packs.reduce((sum, pk) => sum + (Number(pk.stock) || 0), 0);

                      return (
                        <tr key={p.id || p._id}>
                          <td className="product-col">
                            <div className="thumb-wrap-admin">
                              <img
                                src={primaryImg}
                                alt={p.name}
                                className="table-thumb"
                                onError={(e) => {
                                  e.currentTarget.src = '/new-images/product-placeholder.jpg';
                                }}
                              />
                              {imgs.length > 1 && (
                                <span className="thumb-count-badge">+{imgs.length - 1}</span>
                              )}
                            </div>
                            <div>
                              <strong>{p.name}</strong>
                              <small>/b2b/{p.slug}</small>
                            </div>
                          </td>
                          <td>
                            <span className="b2b-cat-pill">{p.category}</span>
                          </td>
                          <td>
                            <div className="admin-rates-list">
                              {packs.map((pk, idx) => (
                                <span key={pk._id || idx} className="admin-rate-chip">
                                  {pk.label} ({pk.packQuantity} pcs):{' '}
                                  <strong>₹{Number(pk.packPrice).toLocaleString('en-IN')}</strong>
                                  {' · '}
                                  {pk.deliveryCharge > 0 ? `+₹${pk.deliveryCharge} del` : 'Free del'}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td>
                            <span>{totalPackStock} packs</span>
                          </td>
                          <td>
                            <div className="table-actions-cell">
                              <a
                                href={`/b2b/${encodeURIComponent(p.slug || p._id)}`}
                                className="admin-edit-btn"
                                title="Open B2B Product Page"
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <ExternalLink size={14} />
                              </a>
                              <button
                                type="button"
                                className="admin-edit-btn"
                                onClick={() => handleOpenEditModal(p)}
                                title="Edit Product, Packs & Images"
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                type="button"
                                className="admin-del-btn"
                                onClick={() => handleDeleteProduct(p.id || p._id, p.name)}
                                title="Delete Product"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ════ EDIT WHOLESALE PRODUCT MODAL ════ */}
        {editingProduct && createPortal(
          <div className="admin-b2b-modal-overlay" onClick={() => setEditingProduct(null)} role="presentation">
            <div
              className="admin-b2b-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="b2b-modal-edit-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="admin-b2b-modal-header">
                <div className="admin-b2b-modal-header-left">
                  <div className="admin-b2b-modal-thumb">
                    {editImages[0] ? (
                      <img
                        src={editImages[0]}
                        alt={editName || 'Wholesale Product'}
                        onError={(e) => {
                          e.currentTarget.src = '/new-images/product-placeholder.jpg';
                        }}
                      />
                    ) : (
                      <div className="thumb-placeholder">
                        <Building2 size={22} />
                      </div>
                    )}
                  </div>
                  <div className="admin-b2b-modal-header-titles">
                    <div className="admin-b2b-modal-header-meta">
                      <span className="admin-b2b-modal-tag">WHOLESALE HUB</span>
                      <span className="admin-b2b-modal-cat-chip">{editCategory}</span>
                      <span className="admin-b2b-modal-moq-chip">
                        {editPackEntries.length} Pack Option{editPackEntries.length !== 1 ? 's' : ''}
                      </span>
                      <span className="admin-b2b-modal-stock-chip">
                        {editImages.length} Photo{editImages.length !== 1 ? 's' : ''}
                      </span>
                    </div>
                    <h2 id="b2b-modal-edit-title" className="admin-b2b-modal-title">
                      {editName || 'Edit Wholesale Product'}
                    </h2>
                    <div className="admin-b2b-modal-subtitle">
                      <span>Wholesale Catalog</span>
                      <span className="meta-sep">•</span>
                      <span className="modal-id-text">
                        ID: {String(editingProduct._id || editingProduct.id).slice(-6)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="admin-b2b-modal-header-right">
                  <button
                    type="button"
                    className="admin-b2b-modal-close"
                    onClick={() => setEditingProduct(null)}
                    aria-label="Close modal"
                    title="Close (Esc)"
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>

              <div className="admin-b2b-modal-quicknav">
                <span className="quicknav-label">Jump to:</span>
                <div className="quicknav-links">
                  <button type="button" className="quicknav-btn" onClick={() => scrollToEditSection('b2b-sec-general')}>
                    <Package size={13} />
                    <span>General Info</span>
                  </button>
                  <button type="button" className="quicknav-btn" onClick={() => scrollToEditSection('b2b-sec-pricing')}>
                    <Truck size={13} />
                    <span>Pack Options ({editPackEntries.length})</span>
                  </button>
                  <button type="button" className="quicknav-btn" onClick={() => scrollToEditSection('b2b-sec-specs')}>
                    <Layers size={13} />
                    <span>Specifications</span>
                  </button>
                  <button type="button" className="quicknav-btn" onClick={() => scrollToEditSection('b2b-sec-media')}>
                    <ImageIcon size={13} />
                    <span>Photos ({editImages.length})</span>
                  </button>
                </div>
              </div>

              <div className="admin-b2b-modal-body">
                {editUploadError && (
                  <div className="admin-modal-alert-error" role="alert">
                    <AlertCircle size={18} />
                    <div className="alert-text">
                      <strong>Attention:</strong> {editUploadError}
                    </div>
                    <button type="button" className="alert-dismiss" onClick={() => setEditUploadError(null)}>
                      ✕
                    </button>
                  </div>
                )}

                <form id="admin-b2b-edit-form" onSubmit={handleSaveEditProduct} className="admin-single-page-form">
                  <div id="b2b-sec-general" className="admin-pane-card">
                    <div className="card-section-header">
                      <div className="section-title-wrap">
                        <Sparkles size={16} className="text-gold" />
                        <h4>Wholesale Product Overview</h4>
                      </div>
                      <span className="card-hint">Essential catalog details for B2B buyers</span>
                    </div>

                    <div className="admin-modal-grid-2">
                      <div className="admin-form-group">
                        <label htmlFor="b2b-edit-name">
                          Product Title <span className="required">*</span>
                        </label>
                        <input
                          id="b2b-edit-name"
                          type="text"
                          className="admin-modal-input"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          required
                        />
                      </div>

                      <div className="admin-form-group">
                        <label htmlFor="b2b-edit-category">
                          Wholesale Category <span className="required">*</span>
                        </label>
                        <select
                          id="b2b-edit-category"
                          className="admin-modal-select"
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value)}
                          required
                        >
                          {B2B_CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="admin-form-group full-width" style={{ marginTop: '16px' }}>
                      <div className="label-with-counter">
                        <label htmlFor="b2b-edit-desc">
                          Description &amp; Specifications <span className="required">*</span>
                        </label>
                        <span className="char-counter">{editDescription.length} chars</span>
                      </div>
                      <textarea
                        id="b2b-edit-desc"
                        rows={3}
                        className="admin-modal-textarea"
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div id="b2b-sec-pricing" className="admin-pane-card">
                    <div className="card-section-header">
                      <div className="section-title-wrap">
                        <Truck size={16} className="text-gold" />
                        <h4>Pack Options (Amount, Price &amp; Delivery)</h4>
                      </div>
                      <span className="card-hint">
                        Set predetermined quantities, package prices, and per-pack delivery charges.
                      </span>
                    </div>

                    <PackOptionsEditor
                      entries={editPackEntries}
                      onAdd={() => addPackRow(setEditPackEntries)}
                      onUpdate={(idx, field, val) => updatePackRow(setEditPackEntries, idx, field, val)}
                      onRemove={(idx) => removePackRow(setEditPackEntries, idx)}
                      inputClassName="admin-modal-input"
                    />
                  </div>

                  <div id="b2b-sec-specs" className="admin-pane-card">
                    <div className="card-section-header">
                      <div className="section-title-wrap">
                        <Layers size={16} className="text-gold" />
                        <h4>Technical Specifications</h4>
                      </div>
                      <span className="card-hint">Dimensions and materials shown on the B2B product page</span>
                    </div>

                    <div className="admin-modal-grid-2">
                      <div className="admin-form-group">
                        <label htmlFor="b2b-edit-dims">Dimensions</label>
                        <input
                          id="b2b-edit-dims"
                          type="text"
                          className="admin-modal-input"
                          value={editDimensions}
                          onChange={(e) => setEditDimensions(e.target.value)}
                          placeholder="e.g. 10 x 8 x 4 inches"
                        />
                      </div>

                      <div className="admin-form-group">
                        <label htmlFor="b2b-edit-mat">Materials</label>
                        <input
                          id="b2b-edit-mat"
                          type="text"
                          className="admin-modal-input"
                          value={editMaterial}
                          onChange={(e) => setEditMaterial(e.target.value)}
                          placeholder="e.g. Kraft 3-Ply Corrugated"
                        />
                      </div>
                    </div>
                  </div>

                  <div id="b2b-sec-media" className="admin-pane-card">
                    <div className="card-section-header">
                      <div className="section-title-wrap">
                        <ImageIcon size={16} className="text-gold" />
                        <h4>Product Photographs ({editImages.length})</h4>
                      </div>
                      <span className="card-hint">Upload multiple images; first image is the primary cover</span>
                    </div>

                    <MultiImageUploader
                      images={editImages}
                      onUploadFiles={(files) =>
                        uploadMultipleFiles(
                          files,
                          setEditImages,
                          setIsUploadingEditImage,
                          setEditUploadError,
                          editFileInputRef
                        )
                      }
                      onRemove={(idx) => removeImageAt(idx, editImages, setEditImages)}
                      onMove={(from, to) => moveImageAt(from, to, setEditImages)}
                      isUploading={isUploadingEditImage}
                      uploadError={editUploadError}
                      isDragging={isEditDragging}
                      setIsDragging={setIsEditDragging}
                      fileInputRef={editFileInputRef}
                      showManualUrl={showEditManualUrl}
                      setShowManualUrl={setShowEditManualUrl}
                      manualUrlInput={editManualUrlInput}
                      setManualUrlInput={setEditManualUrlInput}
                      onAddManualUrl={() =>
                        addManualImageUrl(
                          editManualUrlInput,
                          setEditManualUrlInput,
                          setEditImages,
                          setEditUploadError
                        )
                      }
                    />
                  </div>
                </form>
              </div>

              <div className="admin-b2b-modal-footer">
                <div className="admin-b2b-modal-footer-left">
                  <button
                    type="button"
                    className="admin-modal-btn-danger"
                    onClick={() => handleDeleteProduct(editingProduct._id || editingProduct.id, editingProduct.name)}
                    disabled={isUpdatingProduct}
                  >
                    <Trash2 size={15} />
                    <span>Delete Product</span>
                  </button>
                </div>

                <div className="admin-b2b-modal-footer-right">
                  <button
                    type="button"
                    className="admin-modal-btn-cancel"
                    onClick={() => setEditingProduct(null)}
                    disabled={isUpdatingProduct}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    form="admin-b2b-edit-form"
                    className="admin-modal-btn-save"
                    disabled={isUpdatingProduct || isUploadingEditImage}
                    title="Save Changes (Ctrl+S)"
                  >
                    <Save size={16} />
                    <span>{isUpdatingProduct ? 'Saving Changes...' : 'Save Product Changes'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
      </div>
    </div>
  );
}
