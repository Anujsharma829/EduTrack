const router = require("express").Router();
const Student = require("../models/Student");
const Payment = require("../models/Payment");
const Attendance = require("../models/Attendance");
const Course = require("../models/Course");
const { protect, authorize } = require("../middleware/auth");
const { escapeRegex, pick, httpError, paginate, logActivity } = require("../utils/helpers");
const { summarize, paidMap } = require("../utils/fees");

const FIELDS = ["name", "email", "phone", "gender", "age", "address", "guardianName", "course", "discount", "status", "admissionDate"];

// Builds a full student payload (fee summary, payments, attendance) — shared with /api/me
async function studentDetail(student) {
  await student.populate("course");
  const payments = await Payment.find({ student: student._id }).sort({ paidOn: -1 }).populate("collectedBy", "name").lean();
  const paid = payments.reduce((s, p) => s + p.amount, 0);
  const sheets = await Attendance.find({ course: student.course?._id }).select("date records").lean();
  let present = 0, total = 0;
  for (const sheet of sheets) {
    const r = sheet.records.find((x) => String(x.student) === String(student._id));
    if (r) { total++; if (r.status !== "absent") present++; }
  }
  return {
    student, fees: summarize(student, paid), payments,
    attendance: { present, total, percent: total ? Math.round((present / total) * 100) : null }
  };
}

router.use(protect);

router.get("/", authorize("admin", "staff"), async (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const filter = {};
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q.trim()), "i");
    filter.$or = [{ name: rx }, { email: rx }, { rollNo: rx }, { phone: rx }];
  }
  if (req.query.course) filter.course = req.query.course;
  if (req.query.status) filter.status = req.query.status;
  const sortMap = { name: { name: 1 }, oldest: { createdAt: 1 }, newest: { createdAt: -1 } };
  const sort = sortMap[req.query.sort] || sortMap.newest;

  const [total, students] = await Promise.all([
    Student.countDocuments(filter),
    Student.find(filter).sort(sort).skip(skip).limit(limit).populate("course", "name code totalFee")
  ]);
  const paid = await paidMap(students.map((s) => s._id));
  const data = students.map((s) => ({ ...s.toJSON(), fees: summarize(s, paid[s._id] || 0) }));
  res.json({ data, total, page, pages: Math.max(Math.ceil(total / limit), 1) });
});

// Lightweight list for dropdowns (payment form, attendance)
router.get("/options/list", authorize("admin", "staff"), async (req, res) => {
  const students = await Student.find({ status: "active" }).sort({ name: 1 }).populate("course", "name code totalFee");
  const paid = await paidMap(students.map((s) => s._id));
  res.json(students.map((s) => ({ _id: s._id, name: s.name, rollNo: s.rollNo, course: s.course?.name, fees: summarize(s, paid[s._id] || 0) })));
});

router.get("/:id", authorize("admin", "staff"), async (req, res) => {
  const student = await Student.findById(req.params.id);
  if (!student) throw httpError(404, "Student not found.");
  res.json(await studentDetail(student));
});

router.post("/", authorize("admin", "staff"), async (req, res) => {
  const data = pick(req.body, FIELDS);
  if (!(await Course.exists({ _id: data.course }))) throw httpError(400, "Please select a valid course.");
  const student = await Student.create(data);
  await logActivity(req.user, "created", "student", `${student.name} (${student.rollNo})`);
  res.status(201).json(student);
});

router.put("/:id", authorize("admin", "staff"), async (req, res) => {
  const student = await Student.findById(req.params.id);
  if (!student) throw httpError(404, "Student not found.");
  const data = pick(req.body, FIELDS);
  if (data.course && !(await Course.exists({ _id: data.course }))) throw httpError(400, "Please select a valid course.");
  Object.assign(student, data);
  await student.save();
  await logActivity(req.user, "updated", "student", `${student.name} (${student.rollNo})`);
  res.json(student);
});

router.delete("/:id", authorize("admin"), async (req, res) => {
  const student = await Student.findById(req.params.id);
  if (!student) throw httpError(404, "Student not found.");
  const payments = await Payment.countDocuments({ student: student._id });
  if (payments > 0) throw httpError(409, `Cannot delete: this student has ${payments} fee payment(s). Mark the student as inactive instead.`);
  await student.deleteOne();
  await logActivity(req.user, "deleted", "student", `${student.name} (${student.rollNo})`);
  res.json({ message: "Student deleted." });
});

module.exports = router;
module.exports.studentDetail = studentDetail;
