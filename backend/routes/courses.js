const router = require("express").Router();
const Course = require("../models/Course");
const Student = require("../models/Student");
const { protect, authorize } = require("../middleware/auth");
const { pick, httpError, logActivity } = require("../utils/helpers");

const FIELDS = ["name", "code", "duration", "description", "feeComponents", "active"];

router.use(protect, authorize("admin", "staff"));

router.get("/", async (req, res) => {
  const [courses, students] = await Promise.all([Course.find().sort({ name: 1 }).lean(), Student.find().select("course").lean()]);
  const counts = {};
  for (const s of students) counts[s.course] = (counts[s.course] || 0) + 1;
  res.json(courses.map((c) => ({ ...c, studentCount: counts[c._id] || 0 })));
});

router.post("/", authorize("admin"), async (req, res) => {
  const course = await Course.create(pick(req.body, FIELDS));
  await logActivity(req.user, "created", "course", `${course.name} (${course.code})`);
  res.status(201).json(course);
});

router.put("/:id", authorize("admin"), async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) throw httpError(404, "Course not found.");
  Object.assign(course, pick(req.body, FIELDS));
  await course.save();
  await logActivity(req.user, "updated", "course", `${course.name} (${course.code})`);
  res.json(course);
});

router.delete("/:id", authorize("admin"), async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) throw httpError(404, "Course not found.");
  const n = await Student.countDocuments({ course: course._id });
  if (n > 0) throw httpError(409, `Cannot delete: ${n} student(s) are enrolled in this course.`);
  await course.deleteOne();
  await logActivity(req.user, "deleted", "course", `${course.name} (${course.code})`);
  res.json({ message: "Course deleted." });
});

module.exports = router;
