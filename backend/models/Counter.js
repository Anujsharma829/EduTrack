const mongoose = require("mongoose");

// Auto-increment counters (roll numbers, receipt numbers)
const counterSchema = new mongoose.Schema({ _id: String, seq: { type: Number, default: 0 } });

counterSchema.statics.next = async function (key) {
  const doc = await this.findOneAndUpdate({ _id: key }, { $inc: { seq: 1 } }, { returnDocument: "after", upsert: true });
  return doc.seq;
};

module.exports = mongoose.model("Counter", counterSchema);
