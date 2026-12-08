const B2BProduct = require('../models/b2bProduct.model');
const B2BInquiry = require('../models/b2bInquiry.model');
const ApiError = require('../utils/apiError.util');
const ApiResponse = require('../utils/apiResponse.util');
const slugify = require('../utils/slugify.util');
const { resolveB2BPackOptions } = require('../utils/shipping.util');

const sanitizePackOptionsInput = (rawOptions = []) => {
  if (!Array.isArray(rawOptions)) return [];
  return rawOptions
    .map((opt) => {
      const packQuantity = Math.max(1, parseInt(opt.packQuantity ?? opt.amount ?? opt.units ?? opt.minQty, 10) || 1);
      const packPrice = Math.max(0, Number(opt.packPrice ?? opt.price) || 0);
      const deliveryCharge = Math.max(0, Number(opt.deliveryCharge) || 0);
      const stock = opt.stock != null && opt.stock !== '' ? Math.max(0, parseInt(opt.stock, 10) || 0) : 100;
      const label =
        opt.label && String(opt.label).trim()
          ? String(opt.label).trim()
          : `Pack of ${packQuantity}`;

      const clean = {
        sku: opt.sku ? String(opt.sku).trim() : '',
        label,
        packQuantity,
        packPrice,
        deliveryCharge,
        stock,
        inStock: stock > 0,
      };
      if (opt._id && /^[0-9a-fA-F]{24}$/.test(String(opt._id))) {
        clean._id = opt._id;
      }
      return clean;
    })
    .filter((o) => o.packQuantity >= 1 && o.packPrice >= 0);
};

const normalizeImagesInput = (images, fallbackImage) => {
  const list = Array.isArray(images)
    ? images
    : typeof images === 'string' && images.trim()
    ? [images]
    : fallbackImage
    ? [fallbackImage]
    : [];

  return list
    .map((img) => (typeof img === 'string' ? img.trim() : img?.url ? String(img.url).trim() : ''))
    .filter(Boolean);
};

const formatB2BProductResponse = (doc) => {
  const obj = doc && doc.toObject ? doc.toObject() : { ...doc };
  const packOptions = resolveB2BPackOptions(obj);
  const firstPack = packOptions[0] || null;
  const minPackPrice =
    packOptions.length > 0
      ? Math.min(...packOptions.map((p) => Number(p.packPrice) || 0))
      : Number(obj.price) || 0;

  return {
    ...obj,
    packOptions,
    price: firstPack ? firstPack.packPrice : Number(obj.price) || 0,
    basePrice: firstPack ? firstPack.packPrice : Number(obj.basePrice) || 0,
    startingPackPrice: minPackPrice,
    startingDeliveryCharge: firstPack ? firstPack.deliveryCharge : 0,
    moq: firstPack ? firstPack.packQuantity : Math.max(1, Number(obj.moq) || 10),
    image: (obj.images && obj.images[0]) || obj.image || '',
  };
};

/**
 * @desc    Get all active B2B products with filters & pagination
 * @route   GET /api/v1/b2b/products
 * @access  Public
 */
const getB2BProducts = async (req, res, next) => {
  try {
    const { category, search, minMoq, maxMoq, sort = 'createdAt', page = 1, limit = 50 } = req.query;

    const query = { isActive: true, isDeleted: false };

    if (category && category !== 'All') {
      query.category = category;
    }

    if (search) {
      query.$text = { $search: search };
    }

    if (minMoq || maxMoq) {
      query.moq = {};
      if (minMoq) query.moq.$gte = Number(minMoq);
      if (maxMoq) query.moq.$lte = Number(maxMoq);
    }

    let sortOptions = { createdAt: -1 };
    if (sort === 'moq_asc') sortOptions = { moq: 1 };
    if (sort === 'moq_desc') sortOptions = { moq: -1 };
    if (sort === 'name_asc') sortOptions = { name: 1 };

    const skip = (Number(page) - 1) * Number(limit);

    const [rawProducts, total] = await Promise.all([
      B2BProduct.find(query).sort(sortOptions).skip(skip).limit(Number(limit)),
      B2BProduct.countDocuments(query)
    ]);

    const products = rawProducts.map(formatB2BProductResponse);

    return ApiResponse.send(
      res,
      200,
      { products, total, page: Number(page), pages: Math.ceil(total / Number(limit)) },
      'B2B products fetched successfully'
    );
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single B2B product by Slug or ObjectId
 * @route   GET /api/v1/b2b/products/:idOrSlug
 * @access  Public
 */
const getB2BProductBySlugOrId = async (req, res, next) => {
  try {
    const { idOrSlug } = req.params;
    let product;

    if (idOrSlug.match(/^[0-9a-fA-F]{24}$/)) {
      product = await B2BProduct.findOne({ _id: idOrSlug, isDeleted: false });
    } else {
      product = await B2BProduct.findOne({ slug: idOrSlug.toLowerCase(), isDeleted: false });
    }

    if (!product) {
      return next(new ApiError(404, 'B2B product not found'));
    }

    return ApiResponse.send(
      res,
      200,
      { product: formatB2BProductResponse(product) },
      'B2B product retrieved successfully'
    );
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a new B2B Product
 * @route   POST /api/v1/b2b/products
 * @access  Private (Admin)
 */
const createB2BProduct = async (req, res, next) => {
  try {
    const {
      name,
      description,
      category,
      moq,
      price,
      wholesalePrice,
      packOptions: rawPackOptions,
      specifications,
      images: rawImages,
      image: fallbackImage,
      stock,
      customBrandingAvailable,
      hsnCode,
      gstRate,
      leadTime,
    } = req.body;

    const images = normalizeImagesInput(rawImages, fallbackImage);
    const packOptions = sanitizePackOptionsInput(rawPackOptions);

    if (!name || !description || !category || images.length === 0) {
      return next(
        new ApiError(400, 'Please provide name, description, category, and at least one product image.')
      );
    }

    // Fallback to legacy tierPricing / single price if packOptions wasn't sent
    let resolvedPackOptions = packOptions;
    if (resolvedPackOptions.length === 0) {
      const legacyTiers = Array.isArray(req.body.tierPricing) ? req.body.tierPricing : [];
      if (legacyTiers.length > 0) {
        resolvedPackOptions = sanitizePackOptionsInput(
          legacyTiers.map((t) => ({
            label: `Pack of ${Math.max(1, Number(t.minQty) || 1)}`,
            packQuantity: Math.max(1, Number(t.minQty) || 1),
            packPrice: (Math.max(1, Number(t.minQty) || 1)) * (Number(t.unitPrice) || 0),
            deliveryCharge: Number(t.deliveryCharge) || 0,
            stock: stock != null ? Number(stock) : 100,
          }))
        );
      } else {
        const legacyUnits = Math.max(1, Number(moq) || 10);
        const legacyRate = Number(price ?? wholesalePrice ?? 0);
        if (legacyRate > 0) {
          resolvedPackOptions = [
            {
              label: `Pack of ${legacyUnits}`,
              packQuantity: legacyUnits,
              packPrice: legacyRate,
              deliveryCharge: Math.max(0, Number(req.body.deliveryCharge) || 0),
              stock: stock != null ? Number(stock) : 100,
              inStock: true,
            },
          ];
        }
      }
    }

    if (resolvedPackOptions.length === 0) {
      return next(
        new ApiError(400, 'Please configure at least one wholesale Pack Option with units, price, and delivery charge.')
      );
    }

    const firstPack = resolvedPackOptions[0];
    const totalPackStock = resolvedPackOptions.reduce((sum, p) => sum + (Number(p.stock) || 0), 0);

    let slug = slugify(name);
    const existing = await B2BProduct.findOne({ slug });
    if (existing) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    const newProduct = await B2BProduct.create({
      name,
      slug,
      description,
      category,
      packOptions: resolvedPackOptions,
      price: firstPack.packPrice,
      basePrice: firstPack.packPrice,
      moq: firstPack.packQuantity,
      samplePrice: req.body.samplePrice ? Number(req.body.samplePrice) : null,
      tierPricing: resolvedPackOptions.map((p) => ({
        minQty: p.packQuantity,
        maxQty: null,
        unitPrice: p.packQuantity > 0 ? Math.round((p.packPrice / p.packQuantity) * 100) / 100 : p.packPrice,
      })),
      specifications: specifications || {},
      images,
      stock: stock != null && stock !== '' ? Number(stock) : totalPackStock,
      inStock: totalPackStock > 0,
      customBrandingAvailable: Boolean(customBrandingAvailable),
      hsnCode: hsnCode || '4420',
      gstRate: gstRate != null ? Number(gstRate) : 12,
      leadTime: leadTime || 'Dispatches within 2 Business Days',
      isActive: true
    });

    return ApiResponse.send(
      res,
      201,
      { product: formatB2BProductResponse(newProduct) },
      'Wholesale product created successfully'
    );
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update an existing B2B Product
 * @route   PUT /api/v1/b2b/products/:id
 * @access  Private (Admin)
 */
const updateB2BProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = { ...req.body };

    if (updates.name) {
      let candidateSlug = slugify(updates.name);
      const conflict = await B2BProduct.findOne({ slug: candidateSlug, _id: { $ne: id } }).lean();
      if (conflict) {
        candidateSlug = `${candidateSlug}-${String(id).slice(-4)}`;
      }
      updates.slug = candidateSlug;
    }

    if (updates.images !== undefined) {
      const normalizedImages = normalizeImagesInput(updates.images, updates.image);
      if (normalizedImages.length === 0) {
        return next(new ApiError(400, 'At least one product photo is required'));
      }
      updates.images = normalizedImages;
    }

    if (Array.isArray(updates.packOptions)) {
      const cleanPacks = sanitizePackOptionsInput(updates.packOptions);
      if (cleanPacks.length === 0) {
        return next(new ApiError(400, 'At least one Pack Option is required'));
      }
      updates.packOptions = cleanPacks;
      const firstPack = cleanPacks[0];
      updates.price = firstPack.packPrice;
      updates.basePrice = firstPack.packPrice;
      updates.moq = firstPack.packQuantity;
      updates.tierPricing = cleanPacks.map((p) => ({
        minQty: p.packQuantity,
        maxQty: null,
        unitPrice: p.packQuantity > 0 ? Math.round((p.packPrice / p.packQuantity) * 100) / 100 : p.packPrice,
      }));
      const totalPackStock = cleanPacks.reduce((sum, p) => sum + (Number(p.stock) || 0), 0);
      if (updates.stock == null) {
        updates.stock = totalPackStock;
      }
      updates.inStock = totalPackStock > 0;
    } else if (updates.price != null) {
      updates.price = Number(updates.price);
      updates.basePrice = updates.price;
    }

    const product = await B2BProduct.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true
    });

    if (!product) {
      return next(new ApiError(404, 'Wholesale product not found'));
    }

    return ApiResponse.send(
      res,
      200,
      { product: formatB2BProductResponse(product) },
      'Wholesale product updated successfully'
    );
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Soft-delete a B2B product
 * @route   DELETE /api/v1/b2b/products/:id
 * @access  Private (Admin)
 */
const deleteB2BProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    const product = await B2BProduct.findByIdAndUpdate(
      id,
      { isDeleted: true, isActive: false },
      { new: true }
    );

    if (!product) {
      return next(new ApiError(404, 'B2B product not found'));
    }

    return ApiResponse.send(res, 200, { id: product._id }, 'B2B product deleted successfully');
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Submit a new B2B Quotation / Bulk Inquiry / Sample Request
 * @route   POST /api/v1/b2b/inquiries
 * @access  Public
 */
const createB2BInquiry = async (req, res, next) => {
  try {
    const {
      companyName,
      contactPerson,
      email,
      phone,
      gstin,
      city,
      state,
      inquiryType,
      items,
      targetBudget,
      notes
    } = req.body;

    if (!companyName || !contactPerson || !email || !phone || !city) {
      return next(new ApiError(400, 'Company name, contact person, email, phone, and city are required.'));
    }

    const inquiry = await B2BInquiry.create({
      companyName,
      contactPerson,
      email,
      phone,
      gstin: gstin || '',
      city,
      state: state || '',
      inquiryType: inquiryType || 'bulk_order',
      items: Array.isArray(items) ? items : [],
      targetBudget: targetBudget || '',
      notes: notes || '',
      status: 'new'
    });

    return ApiResponse.send(
      res,
      201,
      { inquiry },
      'Your wholesale inquiry has been submitted. Our enterprise desk will contact you within 24 business hours.'
    );
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all B2B inquiries / RFQs (Admin)
 * @route   GET /api/v1/b2b/inquiries
 * @access  Private (Admin)
 */
const getB2BInquiries = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 50 } = req.query;
    const query = {};

    if (status && status !== 'All') {
      query.status = status;
    }

    const skip = (Number(page) - 1) * Number(limit);

    const [inquiries, total] = await Promise.all([
      B2BInquiry.find(query).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      B2BInquiry.countDocuments(query)
    ]);

    return ApiResponse.send(
      res,
      200,
      { inquiries, total, page: Number(page), pages: Math.ceil(total / Number(limit)) },
      'B2B inquiries fetched successfully'
    );
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update B2B Inquiry status / quote (Admin)
 * @route   PATCH /api/v1/b2b/inquiries/:id/status
 * @access  Private (Admin)
 */
const updateB2BInquiryStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, quotedAmount, adminNotes } = req.body;

    const updates = {};
    if (status) updates.status = status;
    if (quotedAmount !== undefined) updates.quotedAmount = Number(quotedAmount);
    if (adminNotes !== undefined) updates.adminNotes = adminNotes;

    const inquiry = await B2BInquiry.findByIdAndUpdate(id, updates, { new: true });

    if (!inquiry) {
      return next(new ApiError(404, 'B2B inquiry not found'));
    }

    return ApiResponse.send(res, 200, { inquiry }, 'Inquiry status updated successfully');
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get B2B overview statistics (Admin)
 * @route   GET /api/v1/b2b/stats
 * @access  Private (Admin)
 */
const getB2BStats = async (req, res, next) => {
  try {
    const [totalProducts, newInquiries, totalInquiries] = await Promise.all([
      B2BProduct.countDocuments({ isActive: true, isDeleted: false }),
      B2BInquiry.countDocuments({ status: 'new' }),
      B2BInquiry.countDocuments()
    ]);

    return ApiResponse.send(
      res,
      200,
      { totalProducts, newInquiries, totalInquiries },
      'B2B stats retrieved'
    );
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getB2BProducts,
  getB2BProductBySlugOrId,
  createB2BProduct,
  updateB2BProduct,
  deleteB2BProduct,
  createB2BInquiry,
  getB2BInquiries,
  updateB2BInquiryStatus,
  getB2BStats
};
