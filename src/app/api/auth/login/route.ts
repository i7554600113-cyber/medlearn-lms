import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { queryOne, mapUser } from "@/lib/db";
import { createSession, publicUser } from "@/lib/auth";

const json = (d: any, s = 200) => NextResponse.json(d, { status: s });

export async function POST(req: NextRequest) {
  const { email, password } = await req.json();
  const gmail = String(email || "").trim().toLowerCase();
  const row = await queryOne("SELECT * FROM users WHERE email=$1", [gmail]);
  if (!row) return json({ error: "Incorrect email or password." }, 401);
  if (!row.is_active) return json({ error: "This account is deactivated. Contact the admin." }, 403);
  const ok = await bcrypt.compare(String(password || ""), row.password_hash);
  if (!ok) return json({ error: "Incorrect email or password." }, 401);
  if (!row.is_verified) return json({ error: "Please verify your Gmail with the OTP first.", needsVerification: true }, 403);
  await createSession(row.id);
  return json({ ok: true, user: publicUser(mapUser(row)) });
}
