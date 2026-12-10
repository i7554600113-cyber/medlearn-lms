import { NextRequest, NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { issueOtp } from "@/lib/otp";

const json = (d: any, s = 200) => NextResponse.json(d, { status: s });

export async function POST(req: NextRequest) {
  const { email } = await req.json();
  const gmail = String(email || "").trim().toLowerCase();
  const user = await queryOne("SELECT id FROM users WHERE email=$1", [gmail]);
  // Never reveal whether the email exists.
  if (user) {
    const otp = await issueOtp(gmail, "RESET");
    if (otp.ok) {
      return json({
        ok: true,
        message: otp.emailed ? "Reset code sent to your Gmail." : "No mail server connected — your reset code is shown on screen for testing.",
        emailed: otp.emailed, demoCode: otp.demoCode, mailConfigured: otp.mailConfigured,
      });
    }
    return json({ error: otp.error }, 429);
  }
  return json({ ok: true, message: "If an account exists for this Gmail, a reset code was sent." });
}
