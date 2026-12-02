const Payment = require("../models/Payment");

// Fee summary for one student, given populated course and total paid
function summarize(student, paid = 0) {
  const total = student.course?.totalFee || 0;
  const discount = Math.min(student.discount || 0, total);
  const payable = total - discount;
  const due = Math.max(payable - paid, 0);
  let status = "unpaid";
  if (payable === 0) status = "n/a";
  else if (paid >= payable) status = "paid";
  else if (paid > 0) status = "partial";
  return { total, discount, payable, paid, due, status };
}

// { studentId: totalPaid } for the given student ids (or all students when omitted)
async function paidMap(studentIds) {
  const filter = studentIds ? { student: { $in: studentIds } } : {};
  const rows = await Payment.find(filter).select("student amount").lean();
  const map = {};
  for (const r of rows) map[r.student] = (map[r.student] || 0) + r.amount;
  return map;
}

module.exports = { summarize, paidMap };
