import { NextRequest, NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

const json = (d: any, s = 200) => NextResponse.json(d, { status: s });

// Download a user's CV (admin/teacher profile). Owner or admin only.
export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  const userId = req.nextUrl.searchParams.get("userId") || user.id;
  if (userId !== user.id && user.role !== "ADMIN") return json({ error: "Not allowed." }, 403);
  const row: any = await queryOne("SELECT cv_data, cv_name FROM users WHERE id=$1", [userId]);
  if (!row?.cv_data) return json({ error: "No CV uploaded." }, 404);
  const m = String(row.cv_data).match(/^data:([^;]+);base64,([\s\S]*)$/);
  if (!m) return json({ error: "CV file is invalid." }, 400);
  const buf = Buffer.from(m[2], "base64");
  return new NextResponse(buf, {
    headers: {
      "Content-Type": m[1] || "application/octet-stream",
      "Content-Disposition": `attachment; filename="${String(row.cv_name || "cv.pdf").replace(/"/g, "")}"`,
    },
  });
}
