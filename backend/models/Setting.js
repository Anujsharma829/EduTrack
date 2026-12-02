const mongoose = require("mongoose");

// Single document that stores institute-wide settings
const settingSchema = new mongoose.Schema(
  {
    key: { type: String, default: "main", unique: true },
    instituteName: { type: String, default: "EduTrack Institute", trim: true, maxlength: 100 },
    address: { type: String, default: "", trim: true, maxlength: 200 },
    email: { type: String, default: "", trim: true },
    phone: { type: String, default: "", trim: true },
    currency: { type: String, default: "₹", maxlength: 4 },
    academicYear: { type: String, default: "2026-27", maxlength: 20 },
    allowRegistration: { type: Boolean, default: true }
  },
  { timestamps: true }
);

settingSchema.statics.get = async function () {
  return this.findOneAndUpdate({ key: "main" }, { $setOnInsert: { key: "main" } }, { upsert: true, returnDocument: "after" });
};

module.exports = mongoose.model("Setting", settingSchema);
