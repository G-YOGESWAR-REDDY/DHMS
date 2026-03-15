// Role-Based Access Control Middleware
// Checks if the logged-in user has the required role

const checkRole = (allowedRoles) => {
  return (req, res, next) => {
    // req.user is set by verifyJWT middleware (must run before this)
    if (!req.user) {
      return res.status(401).json({ message: 'Not authenticated.' });
    }

    // Check if user's role is in the allowed roles list
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Access denied. Only ${allowedRoles.join(' or ')} can access this.`,
      });
    }

    next(); // Role is valid, move forward
  };
};

module.exports = checkRole;
