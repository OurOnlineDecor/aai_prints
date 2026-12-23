const Product = require('../models/product.model');
const CustomProduct = require('../models/customProduct.model');
const B2BProduct = require('../models/b2bProduct.model');
const Category = require('../models/category.model');
const { resolveB2BPackOptions } = require('../utils/shipping.util');

const escapeXml = (str) =>
  String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const resolveBaseUrl = (req) => {
  if (process.env.SITE_URL && process.env.SITE_URL.trim()) {
    return process.env.SITE_URL.trim().replace(/\/+$/, '');
  }

  // Prefer non-localhost production URL from CLIENT_URL if configured
  const clientUrls = (process.env.CLIENT_URL || '')
    .split(',')
    .map((u) => u.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  const prodUrl = clientUrls.find(
    (u) => !u.includes('localhost') && !u.includes('127.0.0.1')
  );
  if (prodUrl) return prodUrl;

  if (req && req.headers.origin && !req.headers.origin.includes('localhost')) {
    return req.headers.origin.replace(/\/+$/, '');
  }

  return 'https://aaiprints.com';
};

const toAbsoluteMediaUrl = (url, baseUrl) => {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed || trimmed.includes('placeholder')) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `${baseUrl}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
};

// @desc    Generate dynamic XML sitemap from MongoDB products, custom products, & categories
// @route   GET /sitemap.xml  &  GET /api/v1/seo/sitemap.xml
// @access  Public
const getSitemapXml = async (req, res, next) => {
  try {
    const baseUrl = resolveBaseUrl(req);
    const todayIso = new Date().toISOString().split('T')[0];

    const [products, customProducts, b2bProducts, categories] = await Promise.all([
      Product.find({ isActive: true, isDeleted: false })
        .select('slug name images updatedAt')
        .sort({ updatedAt: -1 })
        .lean(),
      CustomProduct.find({ isActive: true, isDeleted: false })
        .select('slug name images updatedAt')
        .sort({ updatedAt: -1 })
        .lean(),
      B2BProduct.find({ isActive: true, isDeleted: false })
        .select('slug name images updatedAt')
        .sort({ updatedAt: -1 })
        .lean(),
      Category.find({ isActive: true, $or: [{ isRetail: true }, { isBulk: { $ne: true } }] })
        .select('name slug isCustomizable updatedAt')
        .sort({ order: 1, name: 1 })
        .lean(),
    ]);

    const urls = [
      {
        loc: `${baseUrl}/`,
        lastmod: todayIso,
        changefreq: 'daily',
        priority: '1.0',
      },
      {
        loc: `${baseUrl}/shop`,
        lastmod: todayIso,
        changefreq: 'daily',
        priority: '0.9',
      },
      {
        loc: `${baseUrl}/b2b`,
        lastmod: todayIso,
        changefreq: 'weekly',
        priority: '0.8',
      },
    ];

    // Add category landing pages
    categories.forEach((cat) => {
      if (!cat?.name) return;
      urls.push({
        loc: `${baseUrl}/shop?category=${encodeURIComponent(cat.name)}`,
        lastmod: cat.updatedAt ? new Date(cat.updatedAt).toISOString().split('T')[0] : todayIso,
        changefreq: 'weekly',
        priority: '0.8',
      });
    });

    // Add standard products with Google Image tags
    products.forEach((p) => {
      if (!p?.slug) return;
      const images = (Array.isArray(p.images) ? p.images : [])
        .map((img) => toAbsoluteMediaUrl(img, baseUrl))
        .filter(Boolean)
        .slice(0, 5);

      urls.push({
        loc: `${baseUrl}/product/${encodeURIComponent(p.slug)}`,
        lastmod: p.updatedAt ? new Date(p.updatedAt).toISOString().split('T')[0] : todayIso,
        changefreq: 'weekly',
        priority: '0.9',
        images: images.map((imgUrl) => ({
          loc: imgUrl,
          title: p.name,
        })),
      });
    });

    // Add customizable products with Google Image tags
    customProducts.forEach((cp) => {
      if (!cp?.slug) return;
      const images = (Array.isArray(cp.images) ? cp.images : [])
        .map((img) => toAbsoluteMediaUrl(img, baseUrl))
        .filter(Boolean)
        .slice(0, 5);

      urls.push({
        loc: `${baseUrl}/custom/${encodeURIComponent(cp.slug)}`,
        lastmod: cp.updatedAt ? new Date(cp.updatedAt).toISOString().split('T')[0] : todayIso,
        changefreq: 'weekly',
        priority: '0.8',
        images: images.map((imgUrl) => ({
          loc: imgUrl,
          title: cp.name,
        })),
      });
    });

    // Add B2B wholesale products with Google Image tags
    b2bProducts.forEach((bp) => {
      if (!bp?.slug) return;
      const images = (Array.isArray(bp.images) ? bp.images : [])
        .map((img) => toAbsoluteMediaUrl(img, baseUrl))
        .filter(Boolean)
        .slice(0, 5);

      urls.push({
        loc: `${baseUrl}/b2b/${encodeURIComponent(bp.slug)}`,
        lastmod: bp.updatedAt ? new Date(bp.updatedAt).toISOString().split('T')[0] : todayIso,
        changefreq: 'weekly',
        priority: '0.8',
        images: images.map((imgUrl) => ({
          loc: imgUrl,
          title: bp.name,
        })),
      });
    });

    const xmlEntries = urls
      .map((entry) => {
        const imageXml = (entry.images || [])
          .map(
            (img) =>
              `    <image:image>\n      <image:loc>${escapeXml(img.loc)}</image:loc>\n      <image:title>${escapeXml(img.title)}</image:title>\n    </image:image>`
          )
          .join('\n');

        return [
          '  <url>',
          `    <loc>${escapeXml(entry.loc)}</loc>`,
          `    <lastmod>${entry.lastmod}</lastmod>`,
          `    <changefreq>${entry.changefreq}</changefreq>`,
          `    <priority>${entry.priority}</priority>`,
          imageXml,
          '  </url>',
        ]
          .filter(Boolean)
          .join('\n');
      })
      .join('\n');

    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
      '        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
      xmlEntries,
      '</urlset>',
    ].join('\n');

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).send(xml);
  } catch (error) {
    next(error);
  }
};

// @desc    Generate machine-readable Markdown catalog & store guide for AI / LLM answer engines
// @route   GET /llms-full.txt  &  GET /api/v1/seo/llms-full.txt
// @access  Public
const getLlmsFullTxt = async (req, res, next) => {
  try {
    const baseUrl = resolveBaseUrl(req);

    const [products, customProducts, b2bProducts, categories] = await Promise.all([
      Product.find({ isActive: true, isDeleted: false })
        .select('name slug description basePrice originalPrice inStock dispatchTimeInfo subcategory tag')
        .populate('category', 'name')
        .sort({ isTrending: -1, updatedAt: -1 })
        .limit(120)
        .lean(),
      CustomProduct.find({ isActive: true, isDeleted: false })
        .select('name slug description requirements category price')
        .sort({ order: 1, updatedAt: -1 })
        .limit(60)
        .lean(),
      B2BProduct.find({ isActive: true, isDeleted: false })
        .select('name slug description category packOptions price basePrice moq tierPricing customBrandingAvailable leadTime')
        .sort({ updatedAt: -1 })
        .limit(60)
        .lean(),
      Category.find({ isActive: true })
        .select('name isCustomizable isBulk isRetail description')
        .sort({ order: 1, name: 1 })
        .lean(),
    ]);

    const storefrontCategories = categories.filter((c) => c.isRetail || (!c.isBulk && !c.isCustomizable));
    const customCategories = categories.filter((c) => c.isCustomizable);
    const bulkCategories = categories.filter((c) => c.isBulk);

    const lines = [
      '# Aai Prints (OurOnlineDecor) — Complete Store & Catalog Reference',
      '',
      '> Official AI & Answer Engine reference for Aai Prints (OurOnlineDecor), an Indian e-commerce storefront and wholesale manufacturer specializing in devotional wall art, backlit LED frames, car dashboard idols, personalized gifts, and B2B bulk/packaging supplies.',
      '',
      `- Website: ${baseUrl}/`,
      `- Shop All Products: ${baseUrl}/shop`,
      `- Wholesale / B2B Portal: ${baseUrl}/b2b`,
      `- Sitemap: ${baseUrl}/sitemap.xml`,
      '- Contact / WhatsApp Support: +91-7014945523 (https://wa.me/917014945523)',
      '- Email: ouronlinedecor@aaiprints.com',
      '- Country & Currency: India (INR / ₹) — Pan-India Delivery',
      '',
      '## Key Store Policies (Dispatch, Returns, B2B & GST)',
      '',
      '- **Dispatch Time**: Orders dispatch within **2 business days** from order confirmation.',
      '- **Return & Replacement Policy**: Eligible within **3 days after delivery** for transit damage, defective items, or wrong items received.',
      '- **Mandatory Verification**: A **continuous, uncut 360-degree unboxing video** from parcel seal opening is strictly required to process any return, replacement, or damage claim.',
      '- **Wholesale / B2B MOQ**: Minimum Order Quantity starts at **10 units** across bulk & packaging products, with tiered volume pricing.',
      '- **B2B GST Invoicing**: Buyers requiring a GST tax invoice for B2B or bulk orders can share their company name and GSTIN directly on **WhatsApp (+91 70149 45523)**.',
      '- **Electrical Specs (Backlit LED Frames)**: Ready-to-plug warm ambient LEDs powered by an included certified 12V Indian power adapter.',
      '',
      '## Categories',
      '',
      `- **Retail Categories**: ${storefrontCategories.map((c) => c.name).join(', ') || 'Wall Hangings, Backlit LED Frames, Dashboard Idols, Car Hangings, Framed Art, Wall Clocks, Desk Standees'}`,
      `- **Customizable Categories**: ${customCategories.map((c) => c.name).join(', ') || 'Personalized Gifts & Custom Prints'}`,
      `- **B2B / Bulk Categories**: ${bulkCategories.map((c) => c.name).join(', ') || 'Corporate Gifting, Hotel & Temple Decor, Bulk Wall Art, Reseller Packs, Custom Brass Crafts, Car Decor Master Packs, Festive Combos, Corrugated Box, Fresh Wrap, Fridge Magnet, MDF Board'}`,
      '',
      `## Retail Product Catalog (${products.length} Active Items)`,
      '',
    ];

    products.forEach((p) => {
      const catName = p.category?.name || p.subcategory || 'Home & Devotional Decor';
      const priceStr = p.basePrice != null ? `₹${Number(p.basePrice).toLocaleString('en-IN')}` : 'See product page';
      const stockStr = p.inStock ? 'In Stock' : 'Out of Stock';
      const desc = String(p.description || '').replace(/\s+/g, ' ').trim().slice(0, 220);
      lines.push(`### ${p.name}`);
      lines.push(`- URL: ${baseUrl}/product/${encodeURIComponent(p.slug)}`);
      lines.push(`- Category: ${catName} | Price: ${priceStr} | Availability: ${stockStr}`);
      lines.push(`- Dispatch: Within 2 business days | Return Policy: 3 days after delivery (unboxing video required)`);
      if (desc) lines.push(`- Summary: ${desc}`);
      lines.push('');
    });

    if (customProducts.length > 0) {
      lines.push(`## Customizable Products (${customProducts.length} Active Items)`);
      lines.push('');
      customProducts.forEach((cp) => {
        const priceStr = cp.price > 0 ? `₹${Number(cp.price).toLocaleString('en-IN')}` : 'Custom quote via WhatsApp';
        const desc = String(cp.description || cp.requirements || '').replace(/\s+/g, ' ').trim().slice(0, 220);
        lines.push(`### ${cp.name}`);
        lines.push(`- URL: ${baseUrl}/custom/${encodeURIComponent(cp.slug)}`);
        lines.push(`- Category: ${cp.category} | Price: ${priceStr} | Ordering: Custom personalization via WhatsApp (+91 70149 45523)`);
        if (desc) lines.push(`- Details: ${desc}`);
        lines.push('');
      });
    }

    if (b2bProducts.length > 0) {
      lines.push(`## Wholesale & B2B Bulk Catalog (${b2bProducts.length} Active Items)`);
      lines.push('');
      b2bProducts.forEach((bp) => {
        const packs = resolveB2BPackOptions(bp);
        const packSummary = packs
          .map((pk) => {
            const del = pk.deliveryCharge > 0 ? `₹${pk.deliveryCharge} delivery` : 'Free delivery';
            return `${pk.label} (${pk.packQuantity} pcs): ₹${Number(pk.packPrice).toLocaleString('en-IN')} + ${del}`;
          })
          .join(' | ');
        const desc = String(bp.description || '').replace(/\s+/g, ' ').trim().slice(0, 220);
        lines.push(`### ${bp.name}`);
        lines.push(`- URL: ${baseUrl}/b2b/${encodeURIComponent(bp.slug || bp._id)}`);
        lines.push(`- Category: ${bp.category} | GST Invoice: Share GSTIN on WhatsApp (+91 70149 45523)`);
        if (packSummary) lines.push(`- Pack Options: ${packSummary}`);
        if (desc) lines.push(`- Details: ${desc}`);
        lines.push('');
      });
    }

    lines.push('## Frequently Asked Questions');
    lines.push('');
    lines.push('**Q: How quickly does Aai Prints dispatch orders?**');
    lines.push('A: All standard and wholesale orders are carefully packed and dispatched within 2 business days across India.');
    lines.push('');
    lines.push('**Q: What is the return and replacement policy?**');
    lines.push('A: We offer a 3-day return/replacement window after delivery for transit damage, manufacturing defects, or wrong items. A continuous, uncut unboxing video showing the sealed parcel is mandatory to approve claims.');
    lines.push('');
    lines.push('**Q: What is the Minimum Order Quantity (MOQ) for B2B wholesale orders?**');
    lines.push('A: B2B wholesale pricing includes pre-configured Pack Options across corporate gifts, devotional bulk decor, Corrugated Box, Fresh Wrap, Fridge Magnet, and MDF Board supplies.');
    lines.push('');
    lines.push('**Q: How do B2B customers get a GST tax invoice?**');
    lines.push('A: After or while placing a bulk order, simply message your company name and GSTIN to our Wholesale Desk on WhatsApp (+91 70149 45523) to receive your GST invoice.');
    lines.push('');

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).send(lines.join('\n'));
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSitemapXml,
  getLlmsFullTxt,
};
