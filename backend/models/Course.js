const mongoose = require("mongoose");

const courseSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, "Course name is required"], trim: true, maxlength: 100 },
    code: { type: String, required: [true, "Course code is required"], unique: true, uppercase: true, trim: true, maxlength: 20 },
    duration: { type: String, trim: true, default: "" },
    description: { type: String, trim: true, maxlength: 400, default: "" },
    // Fee structure: list of components (Tuition, Exam fee, Library ...)
    feeComponents: [
      {
        _id: false,
        title: { type: String, required: [true, "Fee title is required"], trim: true, maxlength: 60 },
        amount: { type: Number, required: true, min: [0, "Fee amount cannot be negative"] }
      }
    ],
    totalFee: { type: Number, default: 0 },
    active: { type: Boolean, default: true }
  },
  { timestamps: true }
);

courseSchema.pre("validate", function () {
  this.totalFee = (this.feeComponents || []).reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
});

module.exports = mongoose.model("Course", courseSchema);
