const router = require("express").Router();
const Setting = require("../models/Setting");
const { protect, authorize } = require("../middleware/auth");
const { pick, logActivity } = require("../utils/helpers");

// Public: minimal info for the login / register screens
router.get("/public", async (req, res) => {
  const s = await Setting.get();
  res.json({ instituteName: s.instituteName, allowRegistration: s.allowRegistration });
});

router.get("/", protect, async (req, res) => {
  res.json(await Setting.get());
});

router.put("/", protect, authorize("admin"), async (req, res) => {
  const s = await Setting.get();
  Object.assign(s, pick(req.body, ["instituteName", "address", "email", "phone", "currency", "academicYear", "allowRegistration"]));
  await s.save();
  await logActivity(req.user, "updated", "settings", "Institute settings");
  res.json(s);
});

module.exports = router;
