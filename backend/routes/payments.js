const router = require("express").Router();
const Payment = require("../models/Payment");
const Student = require("../models/Student");
const { protect, authorize } = require("../middleware/auth");
const { escapeRegex, pick, httpError, paginate, logActivity } = require("../utils/helpers");
const { summarize, paidMap } = require("../utils/fees");

router.use(protect);

// Payment history (with search / filters)
router.get("/", authorize("admin", "staff"), async (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const filter = {};
  if (req.query.mode) filter.mode = req.query.mode;
  if (req.query.student) filter.student = req.query.student;
  if (req.query.from || req.query.to) {
    filter.paidOn = {};
    if (req.query.from) filter.paidOn.$gte = new Date(req.query.from);
    if (req.query.to) filter.paidOn.$lte = new Date(new Date(req.query.to).getTime() + 86399999);
  }
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q.trim()), "i");
    const ids = (await Student.find({ $or: [{ name: rx }, { rollNo: rx }] }).select("_id")).map((s) => s._id);
    filter.$or = [{ receiptNo: rx }, { student: { $in: ids } }];
  }
  const [total, rows, sumRows] = await Promise.all([
    Payment.countDocuments(filter),
    Payment.find(filter).sort({ paidOn: -1, createdAt: -1 }).skip(skip).limit(limit).populate("student", "name rollNo").populate("collectedBy", "name"),
    Payment.find(filter).select("amount").lean()
  ]);
  res.json({ data: rows, total, page, pages: Math.max(Math.ceil(total / limit), 1), totalAmount: sumRows.reduce((s, r) => s + r.amount, 0) });
});

// Students who still owe fees
router.get("/dues", authorize("admin", "staff"), async (req, res) => {
  const students = await Student.find({ status: "active" }).populate("course", "name code totalFee");
  const paid = await paidMap();
  const rows = students
    .map((s) => ({ _id: s._id, name: s.name, rollNo: s.rollNo, phone: s.phone, course: s.course?.name, fees: summarize(s, paid[s._id] || 0) }))
    .filter((r) => r.fees.due > 0)
    .sort((a, b) => b.fees.due - a.fees.due);
  res.json({ data: rows, totalDue: rows.reduce((s, r) => s + r.fees.due, 0) });
});

// Receipt (staff/admin, or the student it belongs to)
router.get("/:id", async (req, res) => {
  const p = await Payment.findById(req.params.id).populate({ path: "student", populate: { path: "course", select: "name code" } }).populate("collectedBy", "name");
  if (!p) throw httpError(404, "Payment not found.");
  if (req.user.role === "student" && p.student?.email !== req.user.email) throw httpError(403, "You do not have permission to view this receipt.");
  res.json(p);
});

router.post("/", authorize("admin", "staff"), async (req, res) => {
  const data = pick(req.body, ["student", "amount", "mode", "paidOn", "note"]);
  data.amount = Number(data.amount);
  const student = await Student.findById(data.student).populate("course");
  if (!student) throw httpError(400, "Please select a valid student.");
  const paid = (await paidMap([student._id]))[student._id] || 0;
  const { due } = summarize(student, paid);
  if (!(data.amount > 0)) throw httpError(400, "Amount must be greater than 0.");
  if (data.amount > due) throw httpError(400, `Amount exceeds the pending fee (${due}).`);
  const payment = await Payment.create({ ...data, collectedBy: req.user._id });
  await logActivity(req.user, "collected fee", "payment", `${payment.receiptNo} · ${student.name} · ${data.amount}`);
  res.status(201).json(payment);
});

router.delete("/:id", authorize("admin"), async (req, res) => {
  const p = await Payment.findById(req.params.id);
  if (!p) throw httpError(404, "Payment not found.");
  await p.deleteOne();
  await logActivity(req.user, "voided", "payment", `${p.receiptNo} · ${p.amount}`);
  res.json({ message: "Payment removed." });
});

module.exports = router;
