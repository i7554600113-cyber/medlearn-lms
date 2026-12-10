import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

const json = (d: any, s = 200) => NextResponse.json(d, { status: s });

export async function GET() {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  if (user.role === "ADMIN") {
    const groups = await query(`SELECT w.*, s.name AS sem_name FROM whatsapp_groups w JOIN semesters s ON s.id=w.semester_id`);
    return json({ groups: groups.map((g: any) => ({ ...g, semester: { name: g.sem_name } })) });
  }
  if (user.role === "STUDENT") {
    const approved = await query("SELECT semester_id FROM enrollments WHERE user_id=$1 AND status='APPROVED'", [user.id]);
    const ids = approved.map((e: any) => e.semester_id);
    if (!ids.length) return json({ groups: [] });
    const groups = await query(`SELECT w.*, s.name AS sem_name FROM whatsapp_groups w JOIN semesters s ON s.id=w.semester_id WHERE w.semester_id = ANY($1)`, [ids]);
    return json({ groups: groups.map((g: any) => ({ ...g, semester: { name: g.sem_name } })) });
  }
  return json({ groups: [] });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") return json({ error: "Admin only." }, 403);
  const { semesterId, link } = await req.json();
  if (!semesterId || !link) return json({ error: "Semester and link are required." }, 400);
  const g: any = await queryOne(
    `INSERT INTO whatsapp_groups (semester_id, link) VALUES ($1,$2)
     ON CONFLICT (semester_id) DO UPDATE SET link=EXCLUDED.link RETURNING *`,
    [semesterId, link]
  );
  return json({ ok: true, group: g });
}
