// Real email OTP via Nodemailer + Gmail SMTP (free tier).
// Configured ONLY through environment variables — no credentials in code.
//   SMTP_HOST (default smtp.gmail.com), SMTP_PORT (default 587),
//   SMTP_USER (your Gmail address), SMTP_PASS (Gmail App Password, NOT your login password),
//   SMTP_FROM (optional display sender, defaults to SMTP_USER)
// If SMTP_USER / SMTP_PASS are NOT set, no email is sent. The caller must then
// show the OTP on screen with an honest "no mail server connected" notice and
// must never claim an email was sent. See DEPLOY.md for the free Gmail setup.
import nodemailer from "nodemailer";

export function isMailConfigured(): boolean {
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
}

export function mailStatus(): { configured: boolean; host: string; user: string | null } {
  return {
    configured: isMailConfigured(),
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    user: process.env.SMTP_USER || null,
  };
}

let transporter: any = null;

function getTransporter() {
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT || 587) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return transporter;
}

export async function sendOtpEmail(to: string, code: string, purpose: "REGISTER" | "RESET") {
  if (!isMailConfigured()) return { sent: false, reason: "SMTP not configured" };
  const subject =
    purpose === "REGISTER"
      ? "MedLearn LMS — Your verification code"
      : "MedLearn LMS — Password reset code";
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;border:1px solid #dbe4f0;border-radius:12px;padding:24px">
      <h2 style="color:#0b2a5b;margin:0 0 8px">MedLearn LMS</h2>
      <p style="color:#334155">Your 6-digit verification code is:</p>
      <p style="font-size:32px;letter-spacing:8px;font-weight:800;color:#0b2a5b;text-align:center">${code}</p>
      <p style="color:#334155">It expires in <b>10 minutes</b>. Do not share it with anyone.</p>
      <p style="color:#94a3b8;font-size:12px">If you did not request this, ignore this email.</p>
    </div>`;
  await getTransporter().sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject,
    html,
  });
  return { sent: true };
}
