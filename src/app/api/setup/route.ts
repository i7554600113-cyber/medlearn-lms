import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { query, queryOne, mapUser } from "@/lib/db";
import { createSession, publicUser } from "@/lib/auth";

const json = (d: any, s = 200) => NextResponse.json(d, { status: s });

// First-run admin setup. Works ONLY when no users exist yet.
export async function GET() {
  const row = await queryOne("SELECT COUNT(*)::int AS n FROM users");
  return json({ needsSetup: row.n === 0 });
}

export async function POST(req: NextRequest) {
  const row = await queryOne("SELECT COUNT(*)::int AS n FROM users");
  if (row.n > 0) return json({ error: "Setup is already complete." }, 403);
  const { name, email, phone, whatsapp, password } = await req.json();
  if (!name || !email || !password) return json({ error: "Name, Gmail and password are required." }, 400);
  const gmail = String(email).trim().toLowerCase();
  const passwordHash = await bcrypt.hash(String(password), 10);
  const admin: any = await queryOne(
    "INSERT INTO users (name, email, phone, whatsapp, password_hash, role, is_verified) VALUES ($1,$2,$3,$4,$5,'ADMIN',TRUE) RETURNING *",
    [String(name).trim(), gmail, String(phone || ""), String(whatsapp || ""), passwordHash]
  );
  await createSession(admin.id);
  return json({ ok: true, user: publicUser(mapUser(admin)) });
}
