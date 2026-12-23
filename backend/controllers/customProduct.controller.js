const CustomProduct = require('../models/customProduct.model');
const Category = require('../models/category.model');
const ApiError = require('../utils/apiError.util');
const ApiResponse = require('../utils/apiResponse.util');
const slugify = require('../utils/slugify.util');

const sanitizeCustomVariants = (rawVariants, fallbackPrice = 0) => {
  if (!Array.isArray(rawVariants)) return [];
  return rawVariants
    .filter((v) => v && String(v.name || v.label || '').trim())
    .map((v) => {
      const name = String(v.name || v.label).trim();
      const label = v.label && String(v.label).trim() ? String(v.label).trim() : name;
      const numericPrice =
        v.price != null && v.price !== '' && !isNaN(Number(v.price))
          ? Math.max(0, Number(v.price))
          : Math.max(0, Number(fallbackPrice) || 0);
      const numericOrig =
        v.originalPrice != null && v.originalPrice !== '' && !isNaN(Number(v.originalPrice))
          ? Math.max(0, Number(v.originalPrice))
          : null;
      const stockVal =
        v.stock != null && v.stock !== '' && !isNaN(Number(v.stock))
          ? Math.max(0, parseInt(v.stock, 10))
          : 10;

      const clean = {
        sku: v.sku ? String(v.sku).trim() : '',
        name,
        label,
        attributes: {
          size: v.attributes?.size ?? v.size ?? '',
          finish: v.attributes?.finish ?? v.finish ?? '',
          color: v.attributes?.color ?? v.color ?? '',
          material: v.attributes?.material ?? v.material ?? '',
        },
        price: numericPrice,
        originalPrice: numericOrig,
        stock: stockVal,
        inStock: stockVal > 0,
        image: v.image || null,
      };
      if (v._id && /^[0-9a-fA-F]{24}$/.test(String(v._id))) {
        clean._id = v._id;
      }
      return clean;
    });
};

// Helper to escape user search queries and prevent ReDoS
const escapeRegex = (str) => str.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');

// Helper to resolve an active customizable Category document by ID, slug, or name
const resolveCustomizableCategory = async (categoryInput) => {
  if (!categoryInput) return null;
  const raw = String(categoryInput).trim();
  if (!raw) return null;

  if (raw.match(/^[0-9a-fA-F]{24}$/)) {
    return await Category.findOne({ _id: raw, isCustomizable: true, isActive: true });
  }

  const escaped = escapeRegex(raw);
  return await Category.findOne({
    isCustomizable: true,
    isActive: true,
    $or: [
      { slug: raw.toLowerCase() },
      { name: { $regex: new RegExp(`^${escaped}$`, 'i') } },
    ],
  });
};

/**
 * @desc    Get all active custom products
 * @route   GET /api/v1/custom-products
 * @access  Public
 */
const getCustomProducts = async (req, res, next) => {
  try {
    const { category, search, sort = 'order' } = req.query;
    const query = { isActive: true, isDeleted: false };

    if (category && category !== 'All' && category.toLowerCase() !== 'personalized') {
      const catDoc = await resolveCustomizableCategory(category);
      if (catDoc) {
        query.$or = [
          { categoryRef: catDoc._id },
          { category: { $regex: new RegExp(`^${escapeRegex(catDoc.name)}$`, 'i') } },
        ];
      } else {
        query.category = { $regex: new RegExp(`^${escapeRegex(category.trim())}$`, 'i') };
      }
    }

    if (search && search.trim().length > 0) {
      const sanitized = escapeRegex(search.trim());
      const searchOr = [
        { name: { $regex: sanitized, $options: 'i' } },
        { requirements: { $regex: sanitized, $options: 'i' } },
        { description: { $regex: sanitized, $options: 'i' } },
      ];
      if (query.$or) {
        query.$and = [{ $or: query.$or }, { $or: searchOr }];
        delete query.$or;
      } else {
        query.$or = searchOr;
      }
    }

    let sortOption = { order: 1, createdAt: -1 };
    if (sort === 'price-asc') sortOption = { price: 1 };
    if (sort === 'price-desc') sortOption = { price: -1 };
    if (sort === 'newest') sortOption = { createdAt: -1 };

    const customProducts = await CustomProduct.find(query)
      .populate('categoryRef', 'name slug isCustomizable')
      .sort(sortOption);

    return ApiResponse.send(
      res,
      200,
      { customProducts, count: customProducts.length },
      'Custom products fetched successfully'
    );
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single custom product by slug or ID
 * @route   GET /api/v1/custom-products/:idOrSlug
 * @access  Public
 */
const getCustomProductBySlugOrId = async (req, res, next) => {
  try {
    const { idOrSlug } = req.params;
    let customProduct;

    if (idOrSlug.match(/^[0-9a-fA-F]{24}$/)) {
      customProduct = await CustomProduct.findOne({ _id: idOrSlug, isDeleted: false })
        .populate('categoryRef', 'name slug isCustomizable');
    } else {
      customProduct = await CustomProduct.findOne({ slug: idOrSlug.toLowerCase(), isDeleted: false })
        .populate('categoryRef', 'name slug isCustomizable');
    }

    if (!customProduct) {
      return next(new ApiError(404, 'Customizable product not found'));
    }

    return ApiResponse.send(
      res,
      200,
      { customProduct },
      'Customizable product fetched successfully'
    );
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create new custom product (Admin only)
 * @route   POST /api/v1/custom-products
 * @access  Private (Admin)
 */
const createCustomProduct = async (req, res, next) => {
  try {
    const {
      name,
      images,
      requirements,
      category,
      categoryRef,
      categoryId,
      price,
      originalPrice,
      description,
      whatsappNumber,
      order,
      hasVariants,
      variants,
    } = req.body;

    if (!name || !requirements) {
      return next(new ApiError(400, 'Product name and requirements are required.'));
    }

    const catDoc = await resolveCustomizableCategory(categoryRef || categoryId || category);
    if (!catDoc) {
      return next(
        new ApiError(
          400,
          'Please select a valid customizable category (Mugs, Tshirt, Frames, Wall hanging, Bottle, Fridge Magnet, Acrylic Wedding Favor Tags).'
        )
      );
    }

    let slug = slugify(name);
    const existing = await CustomProduct.findOne({ slug });
    if (existing) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    const baseNumericPrice = Number(price) || 0;
    const cleanVariants = hasVariants === false ? [] : sanitizeCustomVariants(variants, baseNumericPrice);
    const resolvedHasVariants = cleanVariants.length > 0;
    const effectiveBasePrice =
      baseNumericPrice > 0
        ? baseNumericPrice
        : resolvedHasVariants
        ? cleanVariants[0].price
        : 0;

    const customProduct = await CustomProduct.create({
      name,
      slug,
      images: Array.isArray(images) && images.length > 0 ? images : ['/new-images/product-placeholder.jpg'],
      requirements,
      categoryRef: catDoc._id,
      category: catDoc.name,
      price: effectiveBasePrice,
      originalPrice: originalPrice ? Number(originalPrice) : null,
      hasVariants: resolvedHasVariants,
      variants: cleanVariants,
      description: description || '',
      whatsappNumber: whatsappNumber || '917014945523',
      order: Number(order) || 0,
    });

    await customProduct.populate('categoryRef', 'name slug isCustomizable');

    return ApiResponse.send(
      res,
      201,
      { customProduct },
      'Customizable product created successfully'
    );
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update custom product (Admin only)
 * @route   PUT /api/v1/custom-products/:id
 * @access  Private (Admin)
 */
const updateCustomProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = { ...req.body };

    if (updates.name) {
      updates.slug = slugify(updates.name);
    }

    const incomingCat = updates.categoryRef || updates.categoryId || updates.category;
    if (incomingCat) {
      const catDoc = await resolveCustomizableCategory(incomingCat);
      if (!catDoc) {
        return next(
          new ApiError(
            400,
            'Please select a valid customizable category (Mugs, Tshirt, Frames, Wall hanging, Bottle, Fridge Magnet, Acrylic Wedding Favor Tags).'
          )
        );
      }
      updates.categoryRef = catDoc._id;
      updates.category = catDoc.name;
    }

    if (updates.variants !== undefined || updates.hasVariants !== undefined) {
      const cleanVariants =
        updates.hasVariants === false
          ? []
          : sanitizeCustomVariants(updates.variants, updates.price ?? 0);
      updates.variants = cleanVariants;
      updates.hasVariants = cleanVariants.length > 0;
      if ((updates.price == null || Number(updates.price) === 0) && cleanVariants.length > 0) {
        updates.price = cleanVariants[0].price;
      }
    }

    const customProduct = await CustomProduct.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    }).populate('categoryRef', 'name slug isCustomizable');

    if (!customProduct) {
      return next(new ApiError(404, 'Customizable product not found'));
    }

    return ApiResponse.send(
      res,
      200,
      { customProduct },
      'Customizable product updated successfully'
    );
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Soft-delete custom product (Admin only)
 * @route   DELETE /api/v1/custom-products/:id
 * @access  Private (Admin)
 */
const deleteCustomProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    const customProduct = await CustomProduct.findByIdAndUpdate(
      id,
      { isDeleted: true, isActive: false },
      { new: true }
    );

    if (!customProduct) {
      return next(new ApiError(404, 'Customizable product not found'));
    }

    return ApiResponse.send(
      res,
      200,
      { id: customProduct._id },
      'Customizable product removed successfully'
    );
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCustomProducts,
  getCustomProductBySlugOrId,
  createCustomProduct,
  updateCustomProduct,
  deleteCustomProduct,
};
