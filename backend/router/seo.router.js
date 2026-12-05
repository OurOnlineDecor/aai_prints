const express = require('express');
const router = express.Router();
const { getSitemapXml } = require('../controllers/seo.controller');

router.get('/sitemap.xml', getSitemapXml);

module.exports = router;
