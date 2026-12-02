const router = require("express").Router();
const User = require("../models/User");
const { protect, authorize } = require("../middleware/auth");
const { escapeRegex, pick, httpError, logActivity, passwordRule, PASSWORD_MESSAGE } = require("../utils/helpers");

router.use(protect, authorize("admin"));

router.get("/", async (req, res) => {
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q.trim()), "i");
    filter.$or = [{ name: rx }, { email: rx }];
  }
  res.json(await User.find(filter).sort({ createdAt: -1 }));
});

router.post("/", async (req, res) => {
  const { name, email, password, role, phone } = req.body;
  if (!password || !passwordRule.test(password)) throw httpError(400, PASSWORD_MESSAGE);
  const user = await User.create({ name, email, password, role: role || "staff", phone });
  await logActivity(req.user, "created", "user", `${user.email} (${user.role})`);
  res.status(201).json(user);
});

async function ensureAnotherAdmin(target) {
  if (target.role === "admin" && target.active && (await User.countDocuments({ role: "admin", active: true })) <= 1) {
    throw httpError(400, "At least one active administrator is required.");
  }
}

router.put("/:id", async (req, res) => {
  const user = await User.findById(req.params.id).select("+password");
  if (!user) throw httpError(404, "User not found.");
  const data = pick(req.body, ["name", "phone", "role", "active"]);
  const isSelf = String(user._id) === String(req.user._id);
  if (isSelf && (data.role && data.role !== "admin" || data.active === false)) throw httpError(400, "You cannot demote or disable your own account.");
  if ((data.role && data.role !== "admin") || data.active === false) await ensureAnotherAdmin(user);
  Object.assign(user, data);
  if (req.body.newPassword) {
    if (!passwordRule.test(req.body.newPassword)) throw httpError(400, PASSWORD_MESSAGE);
    user.password = req.body.newPassword;
  }
  await user.save();
  await logActivity(req.user, "updated", "user", `${user.email} (${user.role}${user.active ? "" : ", disabled"})`);
  res.json(user);
});

router.delete("/:id", async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw httpError(404, "User not found.");
  if (String(user._id) === String(req.user._id)) throw httpError(400, "You cannot delete your own account.");
  await ensureAnotherAdmin(user);
  await user.deleteOne();
  await logActivity(req.user, "deleted", "user", user.email);
  res.json({ message: "User deleted." });
});

module.exports = router;
