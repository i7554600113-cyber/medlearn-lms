// Real email OTP via Gmail SMTP (Nodemailer) or Brevo HTTPS API.
// Configured ONLY through environment variables — no credentials in code.
//   SMTP_HOST (default smtp.gmail.com), SMTP_PORT (default 587),
//   SMTP_USER (your Gmail address), SMTP_PASS (Gmail App Password, NOT your login password),
//   SMTP_FROM (optional display sender, defaults to SMTP_USER)
//   BREVO_API_KEY (optional — when set, Brevo's HTTPS API is used instead of
//   SMTP, because Railway blocks outbound SMTP ports 587/465. Sender must be
//   verified in Brevo: BREVO_SENDER, defaults to SMTP_USER.)
// If neither is set, no email is sent. The caller must then
// show the OTP on screen with an honest "no mail server connected" notice and
// must never claim an email was sent. See DEPLOY.md for the free Gmail setup.
import nodemailer from "nodemailer";

export function isMailConfigured(): boolean {
  return Boolean(process.env.BREVO_API_KEY || (process.env.SMTP_USER && process.env.SMTP_PASS));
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
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 20000,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return transporter;
}

export async function sendOtpEmail(to: string, code: string, purpose: "REGISTER" | "RESET") {
  if (!isMailConfigured()) return { sent: false, reason: "SMTP not configured" };
  const subject =
    purpose === "REGISTER"
      ? "Study House — Your verification code"
      : "Study House — Password reset code";
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;border:1px solid #dbe4f0;border-radius:12px;padding:24px">
      <h2 style="color:#0b2a5b;margin:0 0 8px">Study House</h2>
      <p style="color:#334155">Your 6-digit verification code is:</p>
      <p style="font-size:32px;letter-spacing:8px;font-weight:800;color:#0b2a5b;text-align:center">${code}</p>
      <p style="color:#334155">It expires in <b>10 minutes</b>. Do not share it with anyone.</p>
      <p style="color:#94a3b8;font-size:12px">If you did not request this, ignore this email.</p>
    </div>`;
  // Brevo HTTPS API first (works from Railway where SMTP ports are blocked).
  if (process.env.BREVO_API_KEY) {
    const sender = process.env.BREVO_SENDER || process.env.SMTP_FROM || process.env.SMTP_USER;
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      signal: AbortSignal.timeout(20000),
      headers: {
        "accept": "application/json",
        "content-type": "application/json",
        "api-key": process.env.BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: { email: sender, name: "Study House" },
        to: [{ email: to }],
        subject,
        htmlContent: html,
      }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Brevo API ${res.status}: ${text.slice(0, 200)}`);
    }
    return { sent: true };
  }
  await getTransporter().sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject,
    html,
  });
  return { sent: true };
}
