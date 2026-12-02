const mongoose = require("mongoose");
const Counter = require("./Counter");

const studentSchema = new mongoose.Schema(
  {
    rollNo: { type: String, unique: true },
    name: { type: String, required: [true, "Name is required"], trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: [true, "Email is required"], unique: true, lowercase: true, trim: true, match: [/^\S+@\S+\.\S+$/, "Enter a valid email address"] },
    phone: { type: String, trim: true, maxlength: 20 },
    gender: { type: String, enum: ["male", "female", "other", ""], default: "" },
    age: { type: Number, min: [3, "Age must be at least 3"], max: [100, "Age must be at most 100"] },
    address: { type: String, trim: true, maxlength: 200 },
    guardianName: { type: String, trim: true, maxlength: 80 },
    course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: [true, "Course is required"] },
    discount: { type: Number, default: 0, min: [0, "Discount cannot be negative"] },
    status: { type: String, enum: ["active", "inactive", "alumni"], default: "active" },
    admissionDate: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

studentSchema.pre("validate", async function () {
  if (this.isNew && !this.rollNo) {
    const n = await Counter.next("student");
    this.rollNo = `EDU${new Date().getFullYear()}${String(n).padStart(4, "0")}`;
  }
});

module.exports = mongoose.model("Student", studentSchema);
