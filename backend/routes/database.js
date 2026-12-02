const router = require("express").Router();
const mongoose = require("mongoose");
const { protect, authorize } = require("../middleware/auth");
const { httpError, paginate } = require("../utils/helpers");

const MODELS = {
  users: require("../models/User"),
  students: require("../models/Student"),
  courses: require("../models/Course"),
  teachers: require("../models/Teacher"),
  payments: require("../models/Payment"),
  attendances: require("../models/Attendance"),
  settings: require("../models/Setting"),
  activitylogs: require("../models/ActivityLog"),
  counters: require("../models/Counter")
};
const HIDDEN = ["password", "resetTokenHash", "resetTokenExpires", "loginAttempts", "lockUntil", "passwordChangedAt", "__v"];

const clean = (doc) => { const d = { ...doc }; HIDDEN.forEach((k) => delete d[k]); return d; };
const STATES = ["disconnected", "connected", "connecting", "disconnecting"];

router.use(protect, authorize("admin"));

router.get("/overview", async (req, res) => {
  const conn = mongoose.connection;
  const collections = await Promise.all(
    Object.entries(MODELS).map(async ([name, model]) => ({
      name,
      model: model.modelName,
      count: await model.estimatedDocumentCount(),
      fields: Object.keys(model.schema.paths).filter((p) => !HIDDEN.includes(p))
    }))
  );
  res.json({
    database: conn.name, host: `${conn.host}:${conn.port}`, state: STATES[conn.readyState] || "unknown",
    mongooseVersion: mongoose.version, totalDocuments: collections.reduce((s, c) => s + c.count, 0), collections
  });
});

router.get("/backup", async (req, res) => {
  const out = { exportedAt: new Date().toISOString(), database: mongoose.connection.name, collections: {} };
  for (const [name, model] of Object.entries(MODELS)) out.collections[name] = (await model.find().lean()).map(clean);
  res.setHeader("Content-Disposition", `attachment; filename="edutrack-backup-${new Date().toISOString().slice(0, 10)}.json"`);
  res.json(out);
});

router.get("/collections/:name", async (req, res) => {
  const model = MODELS[req.params.name];
  if (!model) throw httpError(404, "Unknown collection.");
  const { page, limit, skip } = paginate({ ...req.query, limit: req.query.limit || 10 });
  const [total, docs] = await Promise.all([model.estimatedDocumentCount(), model.find().sort({ _id: -1 }).skip(skip).limit(limit).lean()]);
  res.json({ name: req.params.name, total, page, pages: Math.max(Math.ceil(total / limit), 1), docs: docs.map(clean) });
});

module.exports = router;
