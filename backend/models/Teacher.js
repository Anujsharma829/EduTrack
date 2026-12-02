const mongoose = require("mongoose");

const teacherSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, "Name is required"], trim: true, maxlength: 80 },
    email: { type: String, required: [true, "Email is required"], unique: true, lowercase: true, trim: true, match: [/^\S+@\S+\.\S+$/, "Enter a valid email address"] },
    phone: { type: String, trim: true, maxlength: 20 },
    department: { type: String, trim: true, maxlength: 60 },
    designation: { type: String, trim: true, maxlength: 60 },
    joinedOn: { type: Date, default: Date.now },
    status: { type: String, enum: ["active", "on-leave", "inactive"], default: "active" }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Teacher", teacherSchema);
