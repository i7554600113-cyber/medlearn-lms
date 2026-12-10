import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { query, queryOne } from "@/lib/db";
import { issueOtp } from "@/lib/otp";

const json = (d: any, s = 200) => NextResponse.json(d, { status: s });

export async function POST(req: NextRequest) {
  const { name, email, phone, whatsapp, password, confirmPassword } = await req.json();
  if (!name || !email || !phone || !whatsapp || !password)
    return json({ error: "All fields are required." }, 400);
  const gmail = String(email).trim().toLowerCase();
  if (!/^[a-z0-9._%+-]+@gmail\.com$/.test(gmail))
    return json({ error: "Please register with a valid Gmail address." }, 400);
  if (password.length < 6) return json({ error: "Password must be at least 6 characters." }, 400);
  if (password !== confirmPassword) return json({ error: "Passwords do not match." }, 400);
  const existing = await queryOne("SELECT id FROM users WHERE email=$1", [gmail]);
  if (existing) return json({ error: "An account with this Gmail already exists. Please log in." }, 409);
  const passwordHash = await bcrypt.hash(password, 10);
  await query(
    "INSERT INTO users (name, email, phone, whatsapp, password_hash, role, is_verified) VALUES ($1,$2,$3,$4,$5,'STUDENT',FALSE)",
    [String(name).trim(), gmail, String(phone).trim(), String(whatsapp).trim(), passwordHash]
  );
  const otp = await issueOtp(gmail, "REGISTER");
  if (!otp.ok) return json({ error: otp.error }, 429);
  return json({
    ok: true,
    message: otp.emailed
      ? "Verification code sent to your Gmail."
      : "No mail server connected — your code is shown on screen for testing.",
    emailed: otp.emailed,
    demoCode: otp.demoCode,
    mailConfigured: otp.mailConfigured,
  });
}
