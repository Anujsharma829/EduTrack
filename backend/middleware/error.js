function notFound(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err.name === "ValidationError") {
    const errors = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ message: errors[0], errors });
  }
  if (err.name === "CastError") return res.status(400).json({ message: "Invalid value or id supplied." });
  if (err.code === 11000) {
    const m = /index: (\w+?)_\d/.exec(err.message || "");
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0] || (m && m[1]) || "email or code";
    return res.status(409).json({ message: `A record with this ${field} already exists.` });
  }
  if (err.type === "entity.parse.failed") return res.status(400).json({ message: "Invalid JSON body." });
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ message: status === 500 ? "Something went wrong on the server." : err.message });
}

module.exports = { notFound, errorHandler };
