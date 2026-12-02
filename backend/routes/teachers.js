const router = require("express").Router();
const Teacher = require("../models/Teacher");
const { protect, authorize } = require("../middleware/auth");
const { escapeRegex, pick, httpError, logActivity } = require("../utils/helpers");

const FIELDS = ["name", "email", "phone", "department", "designation", "joinedOn", "status"];

router.use(protect, authorize("admin", "staff"));

router.get("/", async (req, res) => {
  const filter = {};
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q.trim()), "i");
    filter.$or = [{ name: rx }, { email: rx }, { department: rx }];
  }
  res.json(await Teacher.find(filter).sort({ name: 1 }));
});

router.post("/", authorize("admin"), async (req, res) => {
  const t = await Teacher.create(pick(req.body, FIELDS));
  await logActivity(req.user, "created", "teacher", t.name);
  res.status(201).json(t);
});

router.put("/:id", authorize("admin"), async (req, res) => {
  const t = await Teacher.findById(req.params.id);
  if (!t) throw httpError(404, "Teacher not found.");
  Object.assign(t, pick(req.body, FIELDS));
  await t.save();
  await logActivity(req.user, "updated", "teacher", t.name);
  res.json(t);
});

router.delete("/:id", authorize("admin"), async (req, res) => {
  const t = await Teacher.findById(req.params.id);
  if (!t) throw httpError(404, "Teacher not found.");
  await t.deleteOne();
  await logActivity(req.user, "deleted", "teacher", t.name);
  res.json({ message: "Teacher deleted." });
});

module.exports = router;
