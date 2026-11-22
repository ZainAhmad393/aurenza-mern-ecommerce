const notFound = (req, res, next) => { res.status(404); next(new Error(`Route not found - ${req.originalUrl}`)); };
const errorHandler = (err, req, res, next) => {
  let statusCode = res.statusCode && res.statusCode !== 200 ? res.statusCode : (err.status || 500);
  let message = err.message || 'Internal Server Error';
  if (err.code === 11000) { statusCode = 409; const field = Object.keys(err.keyValue || {})[0] || 'field'; message = `A record with this ${field} already exists.`; }
  if (err.name === 'ValidationError') { statusCode = 400; message = Object.values(err.errors).map((value) => value.message).join(', '); }
  if (err.name === 'CastError') { statusCode = 400; message = `Invalid ID format for ${err.path}`; }
  if (statusCode >= 500 && process.env.NODE_ENV === 'production') message = 'An unexpected server error occurred.';
  res.status(statusCode).json({ success: false, message, ...(process.env.NODE_ENV === 'production' ? {} : { stack: err.stack }) });
};
module.exports = { notFound, errorHandler };
