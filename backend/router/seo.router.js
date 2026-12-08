const express = require('express');
const router = express.Router();
const { getSitemapXml, getLlmsFullTxt } = require('../controllers/seo.controller');

router.get('/sitemap.xml', getSitemapXml);
router.get('/llms-full.txt', getLlmsFullTxt);

module.exports = router;
