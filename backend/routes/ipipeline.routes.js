const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth.middleware');
const { requireIpipelineAdmin, isIpipelineAdmin } = require('../middleware/ipipelineAdmin.middleware');

// Exact URLs as supplied (including GAID parameters). Do not alter.
const AGENT_TOOLS = [
  { id: 'life-quotes', name: 'Life Insurance Quotes', description: 'Compare life insurance quotes across carriers.', icon: 'bi-calculator', url: 'https://quote.ipipeline.com/?gaid=3763' },
  { id: 'xrae', name: 'Underwriting Pre-Screening (XRAE)', description: 'Pre-screen clients for underwriting before applying.', icon: 'bi-clipboard2-pulse', url: 'https://xrae-pd0.ipipeline.com/?gaid=3763' },
  { id: 'carrier-forms', name: 'Carrier Forms', description: 'Find and download carrier forms.', icon: 'bi-file-earmark-text', url: 'https://formspipe.ipipeline.com/?GAID=3763' },
  { id: 'product-info', name: 'Product Information & Guidelines', description: 'Product details and underwriting guidelines.', icon: 'bi-book', url: 'https://prodinfo.ipipeline.com/productlist?GAID=3763' },
  { id: 'igo', name: 'iGO Applications', description: 'Submit electronic insurance applications.', icon: 'bi-pencil-square', url: 'https://pipepasstoigo.ipipeline.com/default.aspx?gaid=3763' }
];

// Private: kept server-side only, returned solely to admins.
const ADMIN_LOGIN_URL = 'http://iservice2.ipipeline.com/';

// @route   GET /api/ipipeline/tools
// @desc    Quotes & Applications agent tools
// @access  Private (any logged-in agent/admin)
router.get('/tools', protect, (req, res) => {
  res.json({ success: true, data: AGENT_TOOLS });
});

// @route   GET /api/ipipeline/admin-access
// @desc    Lets the UI know whether to show the admin link. Never 403s.
// @access  Private
router.get('/admin-access', protect, (req, res) => {
  res.json({ success: true, allowed: isIpipelineAdmin(req) });
});

// @route   GET /api/ipipeline/admin
// @desc    iPipeline Administration login URL
// @access  Private (admin role only, not impersonated)
router.get('/admin', protect, requireIpipelineAdmin, (req, res) => {
  res.json({ success: true, data: { name: 'iPipeline Administration', url: ADMIN_LOGIN_URL } });
});

module.exports = router;
