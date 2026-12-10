import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { query } from "@/lib/db";
import { verifyOtp } from "@/lib/otp";

const json = (d: any, s = 200) => NextResponse.json(d, { status: s });

export async function POST(req: NextRequest) {
  const { email, code, password, confirmPassword } = await req.json();
  const gmail = String(email || "").trim().toLowerCase();
  if (!gmail || !code || !password) return json({ error: "All fields are required." }, 400);
  if (password.length < 6) return json({ error: "Password must be at least 6 characters." }, 400);
  if (password !== confirmPassword) return json({ error: "Passwords do not match." }, 400);
  const r = await verifyOtp(gmail, "RESET", String(code));
  if (!r.ok) return json({ error: r.error }, 400);
  const passwordHash = await bcrypt.hash(password, 10);
  await query("UPDATE users SET password_hash=$1 WHERE email=$2", [passwordHash, gmail]);
  await query("DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE email=$1)", [gmail]);
  return json({ ok: true, message: "Password reset. You can now log in." });
}
