import { useEffect } from 'react';
import {
  DEFAULT_IMAGE,
  SITE_NAME,
  getSiteUrl,
  toAbsoluteUrl,
  truncateDescription,
} from '../utils/seo';

function upsertMetaTag(attrName, attrValue, content) {
  if (!content) return;
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function removeMetaTag(attrName, attrValue) {
  const el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (el) el.remove();
}

function upsertLinkTag(rel, href) {
  if (!href) return;
  let el = document.head.querySelector(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

/**
 * Declarative SEO Head Manager for SPA routes.
 * Updates document.title, meta description/keywords/robots, canonical URL,
 * Open Graph & Twitter tags, and JSON-LD Schema.org structured data cleanly.
 */
export default function SeoHead({
  title,
  description,
  keywords,
  canonicalPath,
  image = DEFAULT_IMAGE,
  imageAlt,
  type = 'website',
  noindex = false,
  price,
  currency = 'INR',
  structuredData = [],
}) {
  const serializedLd = JSON.stringify(
    (Array.isArray(structuredData) ? structuredData : [structuredData]).filter(Boolean)
  );

  useEffect(() => {
    const siteUrl = getSiteUrl();
    const resolvedTitle = title || 'Aai Prints – Devotional Art, Car Decor & Backlit LED Frames';
    const resolvedDesc = truncateDescription(
      description ||
        'Shop handcrafted devotional wall hangings, backlit LED frames, car dashboard idols, framed wall art & personalized gifts at Aai Prints with pan-India delivery.'
    );
    const resolvedUrl = canonicalPath
      ? `${siteUrl}${canonicalPath.startsWith('/') ? '' : '/'}${canonicalPath}`
      : `${siteUrl}${window.location.pathname}`;
    const resolvedImage = toAbsoluteUrl(image);
    const resolvedRobots = noindex
      ? 'noindex, nofollow'
      : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

    document.title = resolvedTitle;

    upsertMetaTag('name', 'description', resolvedDesc);
    if (keywords) {
      upsertMetaTag('name', 'keywords', keywords);
    }
    upsertMetaTag('name', 'robots', resolvedRobots);
    upsertLinkTag('canonical', resolvedUrl);

    // Open Graph tags
    upsertMetaTag('property', 'og:type', type);
    upsertMetaTag('property', 'og:site_name', SITE_NAME);
    upsertMetaTag('property', 'og:locale', 'en_IN');
    upsertMetaTag('property', 'og:title', resolvedTitle);
    upsertMetaTag('property', 'og:description', resolvedDesc);
    upsertMetaTag('property', 'og:url', resolvedUrl);
    upsertMetaTag('property', 'og:image', resolvedImage);
    upsertMetaTag('property', 'og:image:alt', imageAlt || resolvedTitle);

    if (type === 'product' && price != null && Number(price) > 0) {
      upsertMetaTag('property', 'product:price:amount', String(Number(price).toFixed(2)));
      upsertMetaTag('property', 'product:price:currency', currency);
    } else {
      removeMetaTag('property', 'product:price:amount');
      removeMetaTag('property', 'product:price:currency');
    }

    // Twitter Card tags
    upsertMetaTag('name', 'twitter:card', 'summary_large_image');
    upsertMetaTag('name', 'twitter:title', resolvedTitle);
    upsertMetaTag('name', 'twitter:description', resolvedDesc);
    upsertMetaTag('name', 'twitter:image', resolvedImage);

    // Replace injected JSON-LD structured data scripts
    const existingScripts = document.head.querySelectorAll('script[data-seo-ld="true"]');
    existingScripts.forEach((node) => node.remove());

    const parsedSchemas = JSON.parse(serializedLd);
    parsedSchemas.forEach((schemaObj) => {
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-seo-ld', 'true');
      script.textContent = JSON.stringify(schemaObj);
      document.head.appendChild(script);
    });

    return () => {
      const cleanupScripts = document.head.querySelectorAll('script[data-seo-ld="true"]');
      cleanupScripts.forEach((node) => node.remove());
    };
  }, [title, description, keywords, canonicalPath, image, imageAlt, type, noindex, price, currency, serializedLd]);

  return null;
}
