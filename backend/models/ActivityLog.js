const mongoose = require("mongoose");

const activitySchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    userName: String,
    action: { type: String, required: true }, // e.g. "created", "updated", "deleted", "login"
    entity: { type: String, required: true }, // e.g. "student", "payment"
    details: String
  },
  { timestamps: true }
);

module.exports = mongoose.model("ActivityLog", activitySchema);
