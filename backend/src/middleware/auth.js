const jwt = require('jsonwebtoken');

let warnedMissingSecret = false;

/**
 * Retrieve the JWT signing secret from environment variables.
 * Throws in production if JWT_SECRET is missing.
 */
function getJwtSecret() {
  if (process.env.JWT_SECRET) {
    return process.env.JWT_SECRET;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be set in production.');
  }
  if (!warnedMissingSecret) {
    console.warn('[Auth] JWT_SECRET not set; using development fallback secret.');
    warnedMissingSecret = true;
  }
  return 'civiceye-dev-secret-change-in-production';
}

/**
 * Middleware: Verify Bearer JWT token and attach req.user = { id, email, role }.
 */
function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string') {
    return res.status(401).json({
      success: false,
      error: 'Authentication required. No token provided.',
    });
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) {
    return res.status(401).json({
      success: false,
      error: 'Invalid authorization header format. Expected Bearer token.',
    });
  }

  const token = parts[1].trim();

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    req.user = {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role,
    };
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error: 'Authentication token has expired.',
      });
    }
    return res.status(401).json({
      success: false,
      error: 'Invalid authentication token.',
    });
  }
}

/**
 * Middleware: Restrict access to users with 'admin' or 'superadmin' role.
 */
function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      error: 'Authentication required.',
    });
  }

  if (req.user.role !== 'admin' && req.user.role !== 'superadmin') {
    return res.status(403).json({
      success: false,
      error: 'Forbidden. Administrator privileges required.',
    });
  }

  return next();
}

module.exports = {
  authenticateToken,
  requireAdmin,
  getJwtSecret,
};
