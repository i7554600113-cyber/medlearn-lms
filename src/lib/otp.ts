// 6-digit OTP: 10-minute expiry, 60-second resend cooldown, max 5 attempts.
import crypto from "crypto";
import { query, queryOne } from "./db";
import { sendOtpEmail, isMailConfigured } from "./mail";

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

function hash(code: string) {
  return crypto.createHash("sha256").update(code).digest("hex");
}

export async function issueOtp(email: string, purpose: "REGISTER" | "RESET") {
  const now = new Date();
  const recent = await queryOne(
    "SELECT * FROM otps WHERE email=$1 AND purpose=$2 AND consumed=FALSE AND expires_at > now() ORDER BY created_at DESC LIMIT 1",
    [email, purpose]
  );
  if (recent) {
    const created = new Date(recent.created_at).getTime();
    if (now.getTime() - created < OTP_RESEND_COOLDOWN_MS) {
      const wait = Math.ceil((OTP_RESEND_COOLDOWN_MS - (now.getTime() - created)) / 1000);
      return { ok: false as const, error: `Please wait ${wait}s before requesting a new code.` };
    }
  }
  const code = String(Math.floor(100000 + Math.random() * 900000));
  await query(
    "INSERT INTO otps (email, code_hash, purpose, expires_at) VALUES ($1,$2,$3,$4)",
    [email, hash(code), purpose, new Date(now.getTime() + OTP_TTL_MS).toISOString()]
  );
  // Real email only when SMTP is configured. Otherwise the caller shows the
  // code on screen with the honest "no mail server" notice.
  let emailed = false;
  if (isMailConfigured()) {
    try {
      const r = await sendOtpEmail(email, code, purpose);
      emailed = r.sent;
    } catch (e) {
      console.error("SMTP send failed:", e);
      emailed = false;
    }
  }
  return {
    ok: true as const,
    emailed,
    // demoCode is ONLY returned when no mail server is configured.
    demoCode: emailed ? undefined : code,
    mailConfigured: isMailConfigured(),
  };
}

export async function verifyOtp(email: string, purpose: "REGISTER" | "RESET", code: string) {
  const otp: any = await queryOne(
    "SELECT * FROM otps WHERE email=$1 AND purpose=$2 AND consumed=FALSE ORDER BY created_at DESC LIMIT 1",
    [email, purpose]
  );
  if (!otp) return { ok: false as const, error: "No active code. Request a new one." };
  if (new Date(otp.expires_at) < new Date()) return { ok: false as const, error: "Code expired. Request a new one." };
  if (otp.attempts >= OTP_MAX_ATTEMPTS)
    return { ok: false as const, error: "Too many wrong attempts. Request a new code." };
  if (hash(code.trim()) !== otp.code_hash) {
    await query("UPDATE otps SET attempts = attempts + 1 WHERE id=$1", [otp.id]);
    return { ok: false as const, error: "Incorrect code. Try again." };
  }
  await query("UPDATE otps SET consumed=TRUE WHERE id=$1", [otp.id]);
  return { ok: true as const };
}
