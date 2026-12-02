const router = require("express").Router();
const Student = require("../models/Student");
const Teacher = require("../models/Teacher");
const Course = require("../models/Course");
const Payment = require("../models/Payment");
const User = require("../models/User");
const Attendance = require("../models/Attendance");
const ActivityLog = require("../models/ActivityLog");
const { protect, authorize } = require("../middleware/auth");
const { summarize, paidMap } = require("../utils/fees");
const { studentDetail } = require("./students");

router.use(protect);

router.get("/stats", authorize("admin", "staff"), async (req, res) => {
  const now = new Date();
  const sixAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [students, courses, teachers, users, payments, recentPayments, recentStudents, activity] = await Promise.all([
    Student.find().populate("course", "name code totalFee"),
    Course.countDocuments(),
    Teacher.countDocuments({ status: "active" }),
    User.countDocuments(),
    Payment.find().select("student amount paidOn").lean(),
    Payment.find().sort({ paidOn: -1, createdAt: -1 }).limit(6).populate("student", "name rollNo"),
    Student.find().sort({ createdAt: -1 }).limit(5).populate("course", "name code"),
    ActivityLog.find().sort({ createdAt: -1 }).limit(8).lean()
  ]);

  const paid = {};
  let collected = 0, thisMonth = 0;
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleString("en-IN", { month: "short" }), amount: 0 });
  }
  for (const p of payments) {
    paid[p.student] = (paid[p.student] || 0) + p.amount;
    collected += p.amount;
    const d = new Date(p.paidOn);
    if (d >= monthStart) thisMonth += p.amount;
    if (d >= sixAgo) { const m = months.find((x) => x.key === `${d.getFullYear()}-${d.getMonth()}`); if (m) m.amount += p.amount; }
  }

  let expected = 0, pending = 0, fullyPaid = 0;
  const perCourse = {};
  for (const s of students) {
    const f = summarize(s, paid[s._id] || 0);
    expected += f.payable;
    if (s.status === "active") pending += f.due;
    if (f.status === "paid") fullyPaid++;
    const key = s.course?.code || "N/A";
    perCourse[key] = (perCourse[key] || 0) + 1;
  }

  // Attendance for the most recent marked day
  const latest = await Attendance.findOne().sort({ date: -1 }).lean();
  let attendance = null;
  if (latest) {
    const total = latest.records.length;
    const present = latest.records.filter((r) => r.status !== "absent").length;
    attendance = { date: latest.date, percent: total ? Math.round((present / total) * 100) : 0 };
  }

  res.json({
    counts: { students: students.length, activeStudents: students.filter((s) => s.status === "active").length, teachers, courses, users },
    fees: { expected, collected, pending, thisMonth, fullyPaid, collectionRate: expected ? Math.round((Math.min(collected, expected) / expected) * 100) : 0 },
    monthly: months.map(({ label, amount }) => ({ label, amount })),
    perCourse: Object.entries(perCourse).map(([label, value]) => ({ label, value })),
    attendance, recentPayments, recentStudents,
    activity: req.user.role === "admin" ? activity : []
  });
});

// The logged-in student's own data (matched by email with the Student record)
router.get("/me", authorize("student"), async (req, res) => {
  const student = await Student.findOne({ email: req.user.email });
  if (!student) return res.json({ student: null });
  res.json(await studentDetail(student));
});

module.exports = router;
