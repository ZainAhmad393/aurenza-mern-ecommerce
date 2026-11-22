function authorize(permission) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ success: false, message: 'Authentication required.' });
    if (req.user.role === 'admin') return next();
    if (req.user.role === 'staff' && permission && Array.isArray(req.user.permissions) && req.user.permissions.includes(permission)) return next();
    return res.status(403).json({ success: false, message: 'You do not have permission to perform this action.' });
  };
}
const admin = authorize();
admin.require = authorize;
module.exports = admin;
