const jwt = require("jsonwebtoken");
const User = require("../models/User");

const JWT_SECRET = process.env.JWT_SECRET || "dev-only-secret-change-me";

function signToken(user, expiresIn) {
  return jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: expiresIn || process.env.JWT_EXPIRES || "1d" });
}

// Authentication: who are you?
async function protect(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: "Please sign in to continue." });

  let payload;
  try { payload = jwt.verify(token, JWT_SECRET); }
  catch { return res.status(401).json({ message: "Your session has expired. Please sign in again." }); }

  const user = await User.findById(payload.id).select("+passwordChangedAt");
  if (!user || !user.active) return res.status(401).json({ message: "Account not found or disabled." });
  if (user.passwordChangedAt && Math.floor(user.passwordChangedAt.getTime() / 1000) > payload.iat) {
    return res.status(401).json({ message: "Password was changed. Please sign in again." });
  }
  req.user = user;
  next();
}

// Authorization: what are you allowed to do?
const authorize = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ message: "You do not have permission to perform this action." });

module.exports = { protect, authorize, signToken, JWT_SECRET };
