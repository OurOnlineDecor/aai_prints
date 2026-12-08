const Cart = require('../models/cart.model');
const Product = require('../models/product.model');
const B2BProduct = require('../models/b2bProduct.model');
const ApiError = require('../utils/apiError.util');
const ApiResponse = require('../utils/apiResponse.util');
const { resolveLineItemDetails, calculateOrderShipping } = require('../utils/shipping.util');

const PRODUCT_POPULATE_SELECT =
  'name slug basePrice price originalPrice images stock variants packOptions tierPricing moq isActive isDeleted';

// Helper to compute cart totals with live prices, variants, B2B pack options & delivery charges
const formatCartResponse = (cart) => {
  const rawItems = cart?.items || [];
  let totalItemsCount = 0;

  const formattedItems = rawItems
    .filter((item) => item.product && !item.product.isDeleted && item.product.isActive)
    .map((item) => {
      const product = item.product;
      const resolved = resolveLineItemDetails(product, {
        variantId: item.variantId,
        itemModel: item.itemModel,
      });

      const unitPrice = resolved.error ? (product.basePrice ?? product.price ?? 0) : resolved.unitPrice;
      const originalPrice = resolved.error ? (product.originalPrice || null) : resolved.originalPrice;
      const variantName = resolved.error ? null : resolved.variantName;
      const availableStock = resolved.error ? (product.stock ?? 0) : resolved.availableStock;
      const isWholesale = Boolean(resolved.isWholesale);
      const packQuantity = resolved.packQuantity || null;
      const deliveryCharge = resolved.deliveryCharge || 0;

      const itemTotal = unitPrice * item.quantity;
      totalItemsCount += item.quantity;

      return {
        _id: item._id,
        product: {
          _id: product._id,
          name: product.name,
          slug: product.slug,
          image: (product.images && product.images[0]) || null
        },
        itemModel: resolved.itemModel || item.itemModel || 'Product',
        isWholesale,
        variantId: resolved.variantId || item.variantId,
        variantName,
        packQuantity,
        deliveryCharge,
        quantity: item.quantity,
        unitPrice,
        originalPrice,
        itemTotal,
        inStock: availableStock >= item.quantity,
        availableStock
      };
    });

  const shippingSummary = calculateOrderShipping(formattedItems);
  const total = shippingSummary.subtotal + shippingSummary.shippingFee;

  return {
    _id: cart?._id || null,
    items: formattedItems,
    summary: {
      ...shippingSummary,
      total,
      totalItemsCount
    }
  };
};

// @desc    Get user's cart
// @route   GET /api/v1/cart
// @access  Private
const getCart = async (req, res, next) => {
  try {
    let cart = await Cart.findOne({ user: req.user._id }).populate({
      path: 'items.product',
      select: PRODUCT_POPULATE_SELECT
    });

    if (!cart) {
      cart = await Cart.create({ user: req.user._id, items: [] });
    }

    // Auto-prune any items whose product was deleted or inactivated from DB
    const initialItemCount = cart.items.length;
    cart.items = cart.items.filter(
      (item) => item.product && !item.product.isDeleted && item.product.isActive
    );
    if (cart.items.length !== initialItemCount) {
      await cart.save();
    }

    const formatted = formatCartResponse(cart);
    return ApiResponse.send(res, 200, { cart: formatted });
  } catch (error) {
    next(error);
  }
};

// @desc    Add item to cart (with variant or B2B pack option selection)
// @route   POST /api/v1/cart/items
// @access  Private
const addItemToCart = async (req, res, next) => {
  try {
    const { productId, variantId = null, quantity = 1 } = req.body;

    if (!productId) {
      return next(new ApiError(400, 'Product ID is required'));
    }

    const qty = parseInt(quantity, 10);
    if (isNaN(qty) || qty < 1) {
      return next(new ApiError(400, 'Quantity must be at least 1'));
    }

    // Verify product exists and is active (supports retail Product or wholesale B2BProduct)
    let product = await Product.findOne({ _id: productId, isActive: true, isDeleted: false });
    let itemModel = 'Product';

    if (!product) {
      product = await B2BProduct.findOne({ _id: productId, isActive: true, isDeleted: false });
      if (product) {
        itemModel = 'B2BProduct';
      }
    }

    if (!product) {
      return next(new ApiError(404, 'Product not found or currently unavailable'));
    }

    let requestedVariantId = variantId;
    if (itemModel === 'Product' && !requestedVariantId && product.hasVariants && product.variants?.length > 0) {
      requestedVariantId = product.defaultVariantId || product.variants[0]._id;
    }

    const resolved = resolveLineItemDetails(product, { variantId: requestedVariantId, itemModel });
    if (resolved.error) {
      return next(new ApiError(404, resolved.error));
    }

    if (resolved.availableStock < qty) {
      return next(new ApiError(400, `Only ${resolved.availableStock} available for this option`));
    }

    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      cart = new Cart({ user: req.user._id, items: [] });
    }

    const targetVariantId = resolved.variantId ? resolved.variantId.toString() : null;

    const existingIndex = cart.items.findIndex(
      (item) =>
        item.product.toString() === String(productId) &&
        (item.variantId ? item.variantId.toString() : null) === targetVariantId
    );

    if (existingIndex > -1) {
      cart.items[existingIndex].quantity += qty;
    } else {
      cart.items.push({
        product: productId,
        itemModel,
        variantId: targetVariantId || null,
        quantity: qty
      });
    }

    await cart.save();

    await cart.populate({
      path: 'items.product',
      select: PRODUCT_POPULATE_SELECT
    });

    const formatted = formatCartResponse(cart);
    return ApiResponse.send(res, 200, { cart: formatted }, 'Item added to cart');
  } catch (error) {
    next(error);
  }
};

// @desc    Update quantity of a cart item
// @route   PUT /api/v1/cart/items/:itemId
// @access  Private
const updateCartItemQuantity = async (req, res, next) => {
  try {
    const { itemId } = req.params;
    const { quantity } = req.body;

    const qty = parseInt(quantity, 10);
    if (isNaN(qty)) {
      return next(new ApiError(400, 'Invalid quantity provided'));
    }

    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      return next(new ApiError(404, 'Cart not found'));
    }

    const itemIndex = cart.items.findIndex((item) => item._id.toString() === itemId);
    if (itemIndex === -1) {
      return next(new ApiError(404, 'Cart item not found'));
    }

    if (qty <= 0) {
      cart.items.splice(itemIndex, 1);
    } else {
      cart.items[itemIndex].quantity = qty;
    }

    await cart.save();

    await cart.populate({
      path: 'items.product',
      select: PRODUCT_POPULATE_SELECT
    });

    const formatted = formatCartResponse(cart);
    return ApiResponse.send(res, 200, { cart: formatted }, 'Cart updated');
  } catch (error) {
    next(error);
  }
};

// @desc    Remove single item from cart
// @route   DELETE /api/v1/cart/items/:itemId
// @access  Private
const removeCartItem = async (req, res, next) => {
  try {
    const { itemId } = req.params;

    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      return next(new ApiError(404, 'Cart not found'));
    }

    cart.items = cart.items.filter((item) => item._id.toString() !== itemId);
    await cart.save();

    await cart.populate({
      path: 'items.product',
      select: PRODUCT_POPULATE_SELECT
    });

    const formatted = formatCartResponse(cart);
    return ApiResponse.send(res, 200, { cart: formatted }, 'Item removed from cart');
  } catch (error) {
    next(error);
  }
};

// @desc    Clear all items in cart
// @route   DELETE /api/v1/cart
// @access  Private
const clearCart = async (req, res, next) => {
  try {
    const cart = await Cart.findOneAndUpdate(
      { user: req.user._id },
      { $set: { items: [] } },
      { new: true }
    );

    const formatted = formatCartResponse(cart);
    return ApiResponse.send(res, 200, { cart: formatted }, 'Cart cleared');
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCart,
  addItemToCart,
  updateCartItemQuantity,
  removeCartItem,
  clearCart
};
