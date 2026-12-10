import { NextRequest, NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { issueOtp } from "@/lib/otp";

const json = (d: any, s = 200) => NextResponse.json(d, { status: s });

export async function POST(req: NextRequest) {
  const { email, purpose } = await req.json();
  const gmail = String(email || "").trim().toLowerCase();
  if (!gmail) return json({ error: "Email is required." }, 400);
  const p = purpose === "RESET" ? "RESET" : "REGISTER";
  const user = await queryOne("SELECT id FROM users WHERE email=$1", [gmail]);
  if (!user) return json({ error: "No account found for this Gmail." }, 404);
  const otp = await issueOtp(gmail, p);
  if (!otp.ok) return json({ error: otp.error }, 429);
  return json({
    ok: true,
    message: otp.emailed ? "A new code was sent to your Gmail." : "No mail server connected — your code is shown on screen for testing.",
    emailed: otp.emailed, demoCode: otp.demoCode, mailConfigured: otp.mailConfigured,
  });
}
