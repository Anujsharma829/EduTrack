const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, "Name is required"], trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: [true, "Email is required"], unique: true, lowercase: true, trim: true, match: [/^\S+@\S+\.\S+$/, "Enter a valid email address"] },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ["admin", "staff", "student"], default: "student" },
    phone: { type: String, trim: true, maxlength: 20 },
    bio: { type: String, trim: true, maxlength: 300 },
    active: { type: Boolean, default: true },
    lastLogin: Date,
    loginAttempts: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, select: false },
    passwordChangedAt: { type: Date, select: false },
    resetTokenHash: { type: String, select: false },
    resetTokenExpires: { type: Date, select: false },
    preferences: {
      theme: { type: String, enum: ["light", "dark"], default: "light" },
      rowsPerPage: { type: Number, default: 10, min: 5, max: 50 }
    }
  },
  { timestamps: true }
);

userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, 11);
  if (!this.isNew) this.passwordChangedAt = new Date();
});

userSchema.methods.comparePassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};

userSchema.set("toJSON", {
  transform(doc, ret) {
    delete ret.password; delete ret.loginAttempts; delete ret.lockUntil;
    delete ret.passwordChangedAt; delete ret.resetTokenHash; delete ret.resetTokenExpires; delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.model("User", userSchema);
