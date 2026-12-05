const Product = require('../models/product.model');
const CustomProduct = require('../models/customProduct.model');
const Category = require('../models/category.model');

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

    const [products, customProducts, categories] = await Promise.all([
      Product.find({ isActive: true, isDeleted: false })
        .select('slug name images updatedAt')
        .sort({ updatedAt: -1 })
        .lean(),
      CustomProduct.find({ isActive: true, isDeleted: false })
        .select('slug name images updatedAt')
        .sort({ updatedAt: -1 })
        .lean(),
      Category.find({ isActive: true, isBulk: { $ne: true } })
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

module.exports = {
  getSitemapXml,
};
