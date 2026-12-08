/**
 * Shared shipping & B2B pack normalization helpers for Cart & Order controllers.
 */

const FREE_SHIPPING_THRESHOLD = 499;
const STANDARD_SHIPPING_FEE = 49;

/**
 * Derive clean packOptions for a B2B product doc, gracefully falling back to
 * legacy tierPricing/price/moq records if packOptions hasn't been saved yet.
 */
function resolveB2BPackOptions(productDoc) {
  if (!productDoc) return [];
  const rawPacks = Array.isArray(productDoc.packOptions) ? productDoc.packOptions : [];
  if (rawPacks.length > 0) {
    return rawPacks.map((opt) => ({
      _id: opt._id,
      sku: opt.sku || '',
      label: opt.label || `Pack of ${opt.packQuantity || 1}`,
      packQuantity: Math.max(1, Number(opt.packQuantity) || 1),
      packPrice: Math.max(0, Number(opt.packPrice) || 0),
      deliveryCharge: Math.max(0, Number(opt.deliveryCharge) || 0),
      stock: opt.stock != null ? Math.max(0, Number(opt.stock)) : 100,
      inStock: opt.inStock !== false && (opt.stock == null || Number(opt.stock) > 0),
    }));
  }

  // Graceful fallback for legacy tierPricing records in DB
  const tiers = Array.isArray(productDoc.tierPricing) ? productDoc.tierPricing : [];
  if (tiers.length > 0) {
    return tiers.map((t, idx) => {
      const units = Math.max(1, Number(t.minQty) || 1);
      const unitRate = Math.max(0, Number(t.unitPrice) || 0);
      return {
        _id: `legacy-${idx}`,
        sku: '',
        label: `Pack of ${units}`,
        packQuantity: units,
        packPrice: units * unitRate,
        deliveryCharge: 0,
        stock: productDoc.stock != null ? Number(productDoc.stock) : 500,
        inStock: productDoc.inStock !== false,
      };
    });
  }

  const fallbackUnits = Math.max(1, Number(productDoc.moq) || 10);
  const fallbackUnitPrice = Math.max(0, Number(productDoc.price || productDoc.basePrice) || 0);
  if (fallbackUnitPrice > 0) {
    return [
      {
        _id: 'legacy-0',
        sku: '',
        label: `Pack of ${fallbackUnits}`,
        packQuantity: fallbackUnits,
        packPrice: fallbackUnits * fallbackUnitPrice,
        deliveryCharge: 0,
        stock: productDoc.stock != null ? Number(productDoc.stock) : 500,
        inStock: productDoc.inStock !== false,
      },
    ];
  }

  return [];
}

/**
 * Compute authoritative shipping fees given validated cart/order items:
 * - Retail items use the standard threshold rule (>= ₹499 free, else ₹49).
 * - B2B items ALWAYS use the chosen Pack Option's deliveryCharge * quantity (number of packs).
 */
function calculateOrderShipping(validatedItems = []) {
  let retailSubtotal = 0;
  let b2bSubtotal = 0;
  let b2bShippingFee = 0;
  let hasRetailItems = false;
  let hasWholesaleItems = false;

  for (const item of validatedItems) {
    const qty = Math.max(1, Number(item.quantity) || 1);
    const lineTotal =
      item.itemTotal != null
        ? Number(item.itemTotal)
        : (Number(item.price != null ? item.price : item.unitPrice) || 0) * qty;

    if (item.isWholesale) {
      hasWholesaleItems = true;
      b2bSubtotal += lineTotal;
      b2bShippingFee += Math.max(0, Number(item.deliveryCharge) || 0) * qty;
    } else {
      hasRetailItems = true;
      retailSubtotal += lineTotal;
    }
  }

  const retailShippingFee =
    hasRetailItems && retailSubtotal > 0
      ? retailSubtotal >= FREE_SHIPPING_THRESHOLD
        ? 0
        : STANDARD_SHIPPING_FEE
      : 0;

  const shippingFee = retailShippingFee + b2bShippingFee;
  const amountToFreeShipping = hasRetailItems
    ? Math.max(0, FREE_SHIPPING_THRESHOLD - retailSubtotal)
    : 0;

  return {
    subtotal: retailSubtotal + b2bSubtotal,
    retailSubtotal,
    b2bSubtotal,
    retailShippingFee,
    b2bShippingFee,
    shippingFee,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    isFreeShippingEligible: hasRetailItems ? retailSubtotal >= FREE_SHIPPING_THRESHOLD : b2bShippingFee === 0,
    amountToFreeShipping,
    hasRetailItems,
    hasWholesaleItems,
  };
}

/**
 * Resolve authoritative unit price, stock, variant/pack metadata, and delivery charge
 * for either a retail Product or wholesale B2BProduct.
 */
function resolveLineItemDetails(product, { variantId = null, itemModel = null } = {}) {
  if (!product) return { error: 'Product not found' };

  const isB2B =
    itemModel === 'B2BProduct' ||
    Boolean(product.packOptions && product.packOptions.length > 0) ||
    Boolean(product.moq != null && product.variants === undefined);

  if (isB2B) {
    const packOptions = resolveB2BPackOptions(product);
    if (packOptions.length > 0) {
      let chosen = null;
      if (variantId) {
        chosen = packOptions.find((p) => String(p._id) === String(variantId)) || null;
        if (!chosen) {
          return { error: `Selected package option for "${product.name}" is no longer available.` };
        }
      } else {
        chosen = packOptions[0];
      }

      const validObjId = chosen._id && /^[0-9a-fA-F]{24}$/.test(String(chosen._id)) ? chosen._id : null;
      return {
        isWholesale: true,
        itemModel: 'B2BProduct',
        variantId: validObjId,
        variantName: chosen.label || `Pack of ${chosen.packQuantity}`,
        packQuantity: chosen.packQuantity,
        unitPrice: chosen.packPrice,
        originalPrice: null,
        deliveryCharge: chosen.deliveryCharge,
        availableStock: chosen.stock,
      };
    }

    return {
      isWholesale: true,
      itemModel: 'B2BProduct',
      variantId: null,
      variantName: `Pack of ${Math.max(1, Number(product.moq) || 1)}`,
      packQuantity: Math.max(1, Number(product.moq) || 1),
      unitPrice: Number(product.price || product.basePrice || 0),
      originalPrice: null,
      deliveryCharge: 0,
      availableStock: product.stock != null ? Number(product.stock) : 500,
    };
  }

  // Retail Product
  let unitPrice = product.basePrice != null ? product.basePrice : product.price || 0;
  let originalPrice = product.originalPrice || null;
  let variantName = null;
  let availableStock = product.stock;
  let resolvedVariantId = variantId || null;

  if (variantId && product.variants && product.variants.length > 0) {
    const variant =
      typeof product.variants.id === 'function'
        ? product.variants.id(variantId)
        : product.variants.find((v) => String(v._id) === String(variantId));

    if (!variant) {
      return { error: `Selected option for "${product.name}" is no longer available.` };
    }
    unitPrice = variant.price;
    originalPrice = variant.originalPrice || null;
    variantName = variant.name;
    availableStock = variant.stock;
    resolvedVariantId = variant._id;
  }

  return {
    isWholesale: false,
    itemModel: 'Product',
    variantId: resolvedVariantId,
    variantName,
    packQuantity: null,
    unitPrice,
    originalPrice,
    deliveryCharge: 0,
    availableStock,
  };
}

module.exports = {
  FREE_SHIPPING_THRESHOLD,
  STANDARD_SHIPPING_FEE,
  resolveB2BPackOptions,
  resolveLineItemDetails,
  calculateOrderShipping,
};
