/**
 * Returns the product's authentic review count when > 0, or a varied
 * pseudo-random count in [min, max] (default 10–40) seeded from the product
 * identifier so counts stay consistent across Homepage, Shop, and PDP.
 */
export function getDisplayReviewCount(product, min = 10, max = 40) {
  const realCount = Number(product?.reviews ?? product?.reviewCount ?? 0);
  if (realCount > 0) return realCount;

  const seed = String(product?._id || product?.id || product?.slug || product?.name || 'aai');
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const span = Math.max(1, max - min + 1);
  return min + ((hash >>> 0) % span);
}
