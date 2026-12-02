const router = require("express").Router();
const Attendance = require("../models/Attendance");
const Student = require("../models/Student");
const Course = require("../models/Course");
const { protect, authorize } = require("../middleware/auth");
const { httpError, logActivity } = require("../utils/helpers");

router.use(protect, authorize("admin", "staff"));

const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d)) && !isNaN(new Date(d));

// Sheet for one course on one date
router.get("/", async (req, res) => {
  const { course, date } = req.query;
  if (!course || !isDate(date)) throw httpError(400, "Course and a valid date are required.");
  const [students, sheet] = await Promise.all([
    Student.find({ course, status: "active" }).sort({ name: 1 }).select("name rollNo"),
    Attendance.findOne({ course, date })
  ]);
  const map = {};
  (sheet?.records || []).forEach((r) => (map[r.student] = r.status));
  res.json({ marked: Boolean(sheet), students: students.map((s) => ({ _id: s._id, name: s.name, rollNo: s.rollNo, status: map[s._id] || null })) });
});

router.post("/", async (req, res) => {
  const { course, date, records } = req.body;
  if (!(await Course.exists({ _id: course }))) throw httpError(400, "Please select a valid course.");
  if (!isDate(date)) throw httpError(400, "Please provide a valid date.");
  if (date > new Date().toISOString().slice(0, 10)) throw httpError(400, "Attendance cannot be marked for a future date.");
  if (!Array.isArray(records) || !records.length) throw httpError(400, "No attendance records supplied.");
  const sheet = await Attendance.findOneAndUpdate(
    { course, date },
    { $set: { records, markedBy: req.user._id } },
    { upsert: true, returnDocument: "after", runValidators: true }
  );
  await logActivity(req.user, "marked attendance", "attendance", `${date} · ${records.length} students`);
  res.json({ message: "Attendance saved.", sheet });
});

// Per-student attendance percentage for a course
router.get("/summary", async (req, res) => {
  const { course } = req.query;
  if (!course) throw httpError(400, "Course is required.");
  const [students, sheets] = await Promise.all([Student.find({ course, status: "active" }).sort({ name: 1 }).select("name rollNo"), Attendance.find({ course }).lean()]);
  const rows = students.map((s) => {
    let present = 0, late = 0, total = 0;
    for (const sh of sheets) {
      const r = sh.records.find((x) => String(x.student) === String(s._id));
      if (r) { total++; if (r.status === "present") present++; if (r.status === "late") late++; }
    }
    const attended = present + late;
    return { _id: s._id, name: s.name, rollNo: s.rollNo, present, late, absent: total - attended, total, percent: total ? Math.round((attended / total) * 100) : null };
  });
  res.json({ days: sheets.length, data: rows });
});

module.exports = router;
