/**
 * Frontend shipping & B2B pack normalization utilities.
 * Mirrors backend/utils/shipping.util.js for exact cart/checkout calculations.
 */

export const FREE_SHIPPING_THRESHOLD = 499;
export const STANDARD_SHIPPING_FEE = 49;

export function parsePrice(price) {
  if (typeof price === 'number') return Number.isFinite(price) ? price : 0;
  if (!price) return 0;
  const cleaned = String(price).replace(/[^0-9.]/g, '');
  return parseFloat(cleaned) || 0;
}

/**
 * Resolve normalized Pack Options for a B2B product, gracefully supporting legacy tierPricing.
 */
export function resolveProductPackOptions(product) {
  if (!product) return [];

  if (Array.isArray(product.packOptions) && product.packOptions.length > 0) {
    return product.packOptions.map((opt, idx) => {
      const packQuantity = Math.max(1, Number(opt.packQuantity) || 1);
      const packPrice = Math.max(0, Number(opt.packPrice) || 0);
      const deliveryCharge = Math.max(0, Number(opt.deliveryCharge) || 0);
      const stock = opt.stock != null ? Math.max(0, Number(opt.stock)) : 100;
      return {
        _id: opt._id || opt.id || `pack-${idx}`,
        sku: opt.sku || '',
        label: opt.label || `Pack of ${packQuantity}`,
        packQuantity,
        packPrice,
        deliveryCharge,
        stock,
        inStock: opt.inStock !== false && stock > 0,
      };
    });
  }

  if (Array.isArray(product.tierPricing) && product.tierPricing.length > 0) {
    return product.tierPricing.map((t, idx) => {
      const units = Math.max(1, Number(t.minQty) || 1);
      const unitRate = Math.max(0, Number(t.unitPrice) || 0);
      return {
        _id: `legacy-${idx}`,
        sku: '',
        label: `Pack of ${units}`,
        packQuantity: units,
        packPrice: units * unitRate,
        deliveryCharge: 0,
        stock: product.stock != null ? Number(product.stock) : 500,
        inStock: product.inStock !== false,
      };
    });
  }

  const fallbackUnits = Math.max(1, Number(product.moq) || 10);
  const fallbackRate = Math.max(0, Number(product.price || product.basePrice) || 0);
  if (fallbackRate > 0) {
    return [
      {
        _id: 'legacy-0',
        sku: '',
        label: `Pack of ${fallbackUnits}`,
        packQuantity: fallbackUnits,
        packPrice: fallbackUnits * fallbackRate,
        deliveryCharge: 0,
        stock: product.stock != null ? Number(product.stock) : 500,
        inStock: product.inStock !== false,
      },
    ];
  }

  return [];
}

/**
 * Computes cart subtotal, retail shipping fee, B2B pack delivery fee, and combined total.
 */
export function calculateCartTotals(cart = []) {
  let retailSubtotal = 0;
  let b2bSubtotal = 0;
  let originalTotal = 0;
  let b2bShippingFee = 0;
  let hasRetailItems = false;
  let hasWholesaleItems = false;

  for (const item of cart) {
    const qty = Math.max(1, Number(item.quantity) || 1);
    const unitPrice = parsePrice(item.price);
    const origPrice = item.originalPrice ? parsePrice(item.originalPrice) : unitPrice;
    const lineSubtotal = unitPrice * qty;

    originalTotal += origPrice * qty;

    if (item.isWholesale) {
      hasWholesaleItems = true;
      b2bSubtotal += lineSubtotal;
      const itemDelivery = Math.max(0, Number(item.deliveryCharge) || 0);
      b2bShippingFee += itemDelivery * qty;
    } else {
      hasRetailItems = true;
      retailSubtotal += lineSubtotal;
    }
  }

  const subtotal = retailSubtotal + b2bSubtotal;
  const totalSavings = originalTotal > subtotal ? originalTotal - subtotal : 0;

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
  const freeShippingProgress = hasRetailItems
    ? Math.min(100, Math.round((retailSubtotal / FREE_SHIPPING_THRESHOLD) * 100))
    : 100;

  return {
    subtotal,
    retailSubtotal,
    b2bSubtotal,
    originalTotal,
    totalSavings,
    retailShippingFee,
    b2bShippingFee,
    shippingFee,
    hasRetailItems,
    hasWholesaleItems,
    amountToFreeShipping,
    freeShippingProgress,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    isFreeRetailShipping: hasRetailItems && retailSubtotal >= FREE_SHIPPING_THRESHOLD,
  };
}
