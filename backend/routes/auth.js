const crypto = require("crypto");
const router = require("express").Router();
const User = require("../models/User");
const Student = require("../models/Student");
const Setting = require("../models/Setting");
const { protect, signToken } = require("../middleware/auth");
const { pick, httpError, logActivity, passwordRule, PASSWORD_MESSAGE } = require("../utils/helpers");
const { sendMail, smtpConfigured } = require("../utils/mailer");

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

// Public: register a new account. The very first account becomes the admin; everyone after is a "student".
router.post("/register", async (req, res) => {
  const { name, email, password, phone } = req.body;
  if (!name || !email || !password) throw httpError(400, "Name, email and password are required.");
  if (!passwordRule.test(password)) throw httpError(400, PASSWORD_MESSAGE);

  const isFirst = (await User.estimatedDocumentCount()) === 0;
  if (!isFirst) {
    const settings = await Setting.get();
    if (!settings.allowRegistration) throw httpError(403, "Registration is currently closed. Please contact the administrator.");
  }
  const user = await User.create({ name, email, password, phone, role: isFirst ? "admin" : "student" });
  await logActivity(user, "registered", "user", `${user.email} (${user.role})`);
  res.status(201).json({
    token: signToken(user),
    user,
    message: isFirst ? "Welcome! Your account is the administrator account." : "Account created successfully."
  });
});

router.post("/login", async (req, res) => {
  const { email, password, remember } = req.body;
  if (!email || !password) throw httpError(400, "Please enter both email address and password.");

  const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select("+password +loginAttempts +lockUntil");
  const bad = "Invalid email or password.";
  if (!user) throw httpError(401, bad);

  if (user.lockUntil && user.lockUntil > new Date()) {
    const mins = Math.ceil((user.lockUntil - new Date()) / 60000);
    throw httpError(423, `Too many failed attempts. Try again in ${mins} minute(s).`);
  }
  if (!(await user.comparePassword(password))) {
    user.loginAttempts = (user.loginAttempts || 0) + 1;
    if (user.loginAttempts >= MAX_ATTEMPTS) { user.lockUntil = new Date(Date.now() + LOCK_MINUTES * 60000); user.loginAttempts = 0; }
    await user.save();
    throw httpError(401, bad);
  }
  if (!user.active) throw httpError(403, "This account has been disabled. Contact the administrator.");

  user.loginAttempts = 0; user.lockUntil = undefined; user.lastLogin = new Date();
  await user.save();
  await logActivity(user, "login", "user", user.email);
  res.json({ token: signToken(user, remember ? "7d" : "1d"), user });
});

// Forgot password: always returns the same message so emails cannot be guessed
router.post("/forgot-password", async (req, res) => {
  const email = String(req.body.email || "").toLowerCase().trim();
  if (!email) throw httpError(400, "Please enter your email address.");
  const response = { message: "If an account exists for this email, a password reset link has been sent." };

  const user = await User.findOne({ email });
  if (user && user.active) {
    const token = crypto.randomBytes(32).toString("hex");
    user.resetTokenHash = crypto.createHash("sha256").update(token).digest("hex");
    user.resetTokenExpires = new Date(Date.now() + 30 * 60000);
    await user.save();
    const base = process.env.CLIENT_URL || `${req.protocol}://${req.get("host")}`;
    const link = `${base.replace(/\/$/, "")}/reset.html?token=${token}`;
    let emailed = false;
    try {
      emailed = await sendMail({
        to: user.email, subject: "Reset your EduTrack password",
        text: `Hello ${user.name},\n\nUse this link to reset your password (valid for 30 minutes):\n${link}\n\nIf you did not request this, ignore this email.`
      });
    } catch (e) { console.error("Mail failed:", e.message); }
    if (!emailed) {
      console.log(`\n[EduTrack] Password reset link for ${user.email}:\n${link}\n`);
      // Development convenience only: SMTP not configured and not in production
      if (process.env.NODE_ENV !== "production" && !smtpConfigured()) {
        response.devResetLink = link;
        response.message += " (Email is not configured, so the link is shown below for demo use.)";
      }
    }
  }
  res.json(response);
});

router.post("/reset-password", async (req, res) => {
  const { token, password } = req.body;
  if (!token || !password) throw httpError(400, "Token and new password are required.");
  if (!passwordRule.test(password)) throw httpError(400, PASSWORD_MESSAGE);
  const hash = crypto.createHash("sha256").update(String(token)).digest("hex");
  const user = await User.findOne({ resetTokenHash: hash, resetTokenExpires: { $gt: new Date() } }).select("+password +resetTokenHash +resetTokenExpires");
  if (!user) throw httpError(400, "This reset link is invalid or has expired. Please request a new one.");
  user.password = password;
  user.resetTokenHash = undefined; user.resetTokenExpires = undefined;
  user.loginAttempts = 0; user.lockUntil = undefined;
  await user.save();
  await logActivity(user, "reset password", "user", user.email);
  res.json({ message: "Password updated successfully. You can sign in now." });
});

// ---- Authenticated routes ----
router.get("/me", protect, async (req, res) => {
  res.json({ user: req.user });
});

router.put("/me", protect, async (req, res) => {
  const data = pick(req.body, ["name", "phone", "bio"]);
  Object.assign(req.user, data);
  if (req.body.preferences) {
    const p = pick(req.body.preferences, ["theme", "rowsPerPage"]);
    Object.assign(req.user.preferences, p);
  }
  await req.user.save();
  res.json({ user: req.user, message: "Profile updated." });
});

router.put("/change-password", protect, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) throw httpError(400, "Current and new password are required.");
  if (!passwordRule.test(newPassword)) throw httpError(400, PASSWORD_MESSAGE);
  const user = await User.findById(req.user._id).select("+password");
  if (!(await user.comparePassword(currentPassword))) throw httpError(400, "Current password is incorrect.");
  if (currentPassword === newPassword) throw httpError(400, "New password must be different from the current one.");
  user.password = newPassword;
  await user.save();
  await logActivity(user, "changed password", "user", user.email);
  res.json({ token: signToken(user), message: "Password changed successfully." });
});

module.exports = router;
