const mongoose = require("mongoose");
const Counter = require("./Counter");

const paymentSchema = new mongoose.Schema(
  {
    receiptNo: { type: String, unique: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    amount: { type: Number, required: [true, "Amount is required"], min: [1, "Amount must be greater than 0"] },
    mode: { type: String, enum: ["cash", "upi", "card", "bank", "cheque"], default: "cash" },
    paidOn: { type: Date, default: Date.now },
    note: { type: String, trim: true, maxlength: 200 },
    collectedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true }
);

paymentSchema.pre("validate", async function () {
  if (this.isNew && !this.receiptNo) {
    const n = await Counter.next("receipt");
    this.receiptNo = `RCPT-${String(n).padStart(6, "0")}`;
  }
});

module.exports = mongoose.model("Payment", paymentSchema);
