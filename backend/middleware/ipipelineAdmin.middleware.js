const AuditLog = require('../models/AuditLog');

// True only for: role admin + NOT an impersonated session.
function isIpipelineAdmin(req) {
  const user = req.user;
  if (!user || user.role !== 'admin') return false;
  if (req.impersonatorId) return false;
  return true;
}

// Must run after `protect`.
function requireIpipelineAdmin(req, res, next) {
  if (isIpipelineAdmin(req)) return next();

  const actorId = req.user && req.user._id;
  AuditLog.create({
    action: 'ipipeline_admin_access_denied',
    performedBy: actorId,
    details: { method: req.method, path: req.originalUrl, impersonated: !!req.impersonatorId },
    ipAddress: req.ip,
    userAgent: req.get('user-agent')
  }).catch(err => console.error('Audit log error:', err.message));

  // Generic 404-style message so the section's existence isn't revealed
  return res.status(403).json({ success: false, message: 'Access denied' });
}

module.exports = { requireIpipelineAdmin, isIpipelineAdmin };
