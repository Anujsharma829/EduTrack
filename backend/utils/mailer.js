const nodemailer = require("nodemailer");

const smtpConfigured = () => Boolean(process.env.SMTP_HOST);

async function sendMail({ to, subject, text, html }) {
  if (!smtpConfigured()) return false;
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined
  });
  await transporter.sendMail({ from: process.env.MAIL_FROM || "EduTrack <no-reply@edutrack.local>", to, subject, text, html });
  return true;
}

module.exports = { sendMail, smtpConfigured };
