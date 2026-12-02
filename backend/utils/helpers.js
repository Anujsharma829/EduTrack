const ActivityLog = require("../models/ActivityLog");

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Writes an audit entry; never breaks the request if logging fails
async function logActivity(user, action, entity, details = "") {
  try {
    await ActivityLog.create({ user: user?._id, userName: user?.name || "System", action, entity, details });
  } catch (e) { console.error("Activity log failed:", e.message); }
}

// Returns only the allowed keys that are present in body
function pick(body = {}, keys) {
  const out = {};
  for (const k of keys) if (body[k] !== undefined) out[k] = body[k];
  return out;
}

function httpError(status, message) {
  const e = new Error(message); e.status = status; return e;
}

function paginate(query) {
  const page = Math.max(parseInt(query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit) || 10, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
}

const passwordRule = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
const PASSWORD_MESSAGE = "Password must be at least 8 characters and include a letter and a number.";

module.exports = { escapeRegex, logActivity, pick, httpError, paginate, passwordRule, PASSWORD_MESSAGE };
