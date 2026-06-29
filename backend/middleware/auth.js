const { verifyToken } = require('../utils/jwt');

/**
 * Verifies the Bearer token on the request and attaches the decoded
 * payload ({ id, role, name, ... }) to req.user.
 */
function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: 'Missing authentication token.' });
  }

  try {
    req.user = verifyToken(token);
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token. Please log in again.' });
  }
}

/**
 * Restricts a route to one or more roles, e.g. authorizeRoles('admin')
 * or authorizeRoles('teacher', 'admin').
 */
function authorizeRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'You do not have permission to access this resource.' });
    }
    next();
  };
}

module.exports = { authenticate, authorizeRoles };
