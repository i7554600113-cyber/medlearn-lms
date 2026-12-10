import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyOtp } from "@/lib/otp";

const json = (d: any, s = 200) => NextResponse.json(d, { status: s });

export async function POST(req: NextRequest) {
  const { email, code, purpose } = await req.json();
  const gmail = String(email || "").trim().toLowerCase();
  if (!gmail || !code) return json({ error: "Email and code are required." }, 400);
  const p = purpose === "RESET" ? "RESET" : "REGISTER";
  const r = await verifyOtp(gmail, p, String(code));
  if (!r.ok) return json({ error: r.error }, 400);
  if (p === "REGISTER") {
    await query("UPDATE users SET is_verified=TRUE WHERE email=$1", [gmail]);
  }
  return json({ ok: true, message: "Verified. You can now log in." });
}
