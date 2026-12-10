import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

const json = (d: any, s = 200) => NextResponse.json(d, { status: s });

export async function GET() {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  const notifications = await query(
    "SELECT * FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 30",
    [user.id]
  );
  return json({ notifications });
}

export async function POST() {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  await query("UPDATE notifications SET is_read=TRUE WHERE user_id=$1 AND is_read=FALSE", [user.id]);
  return json({ ok: true });
}
