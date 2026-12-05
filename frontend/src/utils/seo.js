/**
 * ─────────────────────────────────────────────────────────────
 * Aai Prints — SEO & Schema.org Structured Data Utilities
 * ─────────────────────────────────────────────────────────────
 */

export const SITE_NAME = 'Aai Prints | OurOnlineDecor';
export const DEFAULT_IMAGE = '/new-images/hero-devotional.jpg';

export function getSiteUrl() {
  const configured = import.meta.env.VITE_SITE_URL;
  if (configured && typeof configured === 'string' && configured.trim()) {
    return configured.trim().replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return 'https://aaiprints.com';
}

export function toAbsoluteUrl(url) {
  const base = getSiteUrl();
  if (!url || typeof url !== 'string') return `${base}${DEFAULT_IMAGE}`;
  const trimmed = url.trim();
  if (!trimmed || trimmed.includes('placeholder')) return `${base}${DEFAULT_IMAGE}`;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `${base}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

export function truncateDescription(text, maxLen = 158) {
  if (!text || typeof text !== 'string') return '';
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  const sliced = cleaned.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

export function buildOrganizationSchema(siteUrl = getSiteUrl()) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Store',
    name: 'Aai Prints (OurOnlineDecor)',
    alternateName: 'OurOnlineDecor',
    url: siteUrl,
    logo: toAbsoluteUrl('/new-images/logo.png'),
    image: toAbsoluteUrl(DEFAULT_IMAGE),
    telephone: '+91-7014945523',
    email: 'ouronlinedecor@aaiprints.com',
    priceRange: '₹₹',
    currenciesAccepted: 'INR',
    paymentAccepted: 'UPI, Credit Card, Debit Card, Net Banking, Razorpay',
    address: {
      '@type': 'PostalAddress',
      addressCountry: 'IN',
    },
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: '+91-7014945523',
      contactType: 'customer service',
      areaServed: 'IN',
      availableLanguage: ['English', 'Hindi'],
    },
  };
}

export function buildWebsiteSchema(siteUrl = getSiteUrl()) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Aai Prints',
    alternateName: 'OurOnlineDecor',
    url: siteUrl,
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${siteUrl}/shop?search={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function buildBreadcrumbSchema(items = [], siteUrl = getSiteUrl()) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.path ? `${siteUrl}${item.path.startsWith('/') ? '' : '/'}${item.path}` : undefined,
    })),
  };
}

export function buildProductSchema(
  product,
  { activePrice, activeInStock = true, canonicalPath, isCustom = false } = {}
) {
  if (!product) return null;
  const siteUrl = getSiteUrl();
  const url = `${siteUrl}${canonicalPath || (isCustom ? `/custom/${product.slug}` : `/product/${product.slug}`)}`;

  const rawImages = Array.isArray(product.images) && product.images.length > 0
    ? product.images
    : product.image
    ? [product.image]
    : [DEFAULT_IMAGE];

  const images = rawImages
    .filter((img) => img && !String(img).includes('placeholder'))
    .map((img) => toAbsoluteUrl(img));

  const numericPrice =
    activePrice != null && !isNaN(Number(activePrice))
      ? Number(activePrice)
      : Number(String(product.price || product.basePrice || 0).replace(/,/g, '')) || 0;

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: truncateDescription(
      product.description ||
        product.requirements ||
        `Buy ${product.name} handcrafted by Aai Prints (OurOnlineDecor). Pan-India delivery.`,
      300
    ),
    image: images.length > 0 ? images : [toAbsoluteUrl(DEFAULT_IMAGE)],
    sku: String(product.sku || product.slug || product._id || product.id || ''),
    brand: {
      '@type': 'Brand',
      name: 'Aai Prints',
    },
    category: product.category || (isCustom ? 'Personalized Decor' : 'Home & Devotional Decor'),
    url,
  };

  if (numericPrice > 0) {
    schema.offers = {
      '@type': 'Offer',
      url,
      priceCurrency: 'INR',
      price: numericPrice.toFixed(2),
      availability: activeInStock
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: {
        '@type': 'Organization',
        name: 'Aai Prints (OurOnlineDecor)',
      },
    };
  }

  const reviewCount = Number(product.reviews ?? product.reviewCount ?? 0);
  const ratingValue = Number(product.rating ?? product.ratingAverage ?? 0);
  if (reviewCount > 0 && ratingValue >= 1 && ratingValue <= 5) {
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: ratingValue.toFixed(1),
      reviewCount,
    };
  }

  return schema;
}

export function buildCollectionSchema({ name, description, path, products = [] } = {}) {
  const siteUrl = getSiteUrl();
  const url = `${siteUrl}${path || '/shop'}`;
  const listItems = (products || [])
    .slice(0, 20)
    .map((p, index) => {
      const slug = p.slug || p.id || p._id;
      const itemPath = p.isCustomProduct
        ? `/custom/${slug}`
        : p.isWholesale
        ? '/b2b'
        : `/product/${slug}`;
      return {
        '@type': 'ListItem',
        position: index + 1,
        url: `${siteUrl}${itemPath}`,
        name: p.name,
      };
    });

  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name,
    description: truncateDescription(description, 200),
    url,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: products.length,
      itemListElement: listItems,
    },
  };
}
