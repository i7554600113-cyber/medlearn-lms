import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

const json = (d: any, s = 200) => NextResponse.json(d, { status: s });

export async function GET() {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  let list;
  if (user.role === "STUDENT") {
    const approved = await query("SELECT semester_id FROM enrollments WHERE user_id=$1 AND status='APPROVED'", [user.id]);
    const ids = approved.map((e: any) => e.semester_id);
    list = ids.length
      ? await query(`SELECT a.*, u.name AS author_name, s.name AS sem_name FROM announcements a JOIN users u ON u.id=a.author_id LEFT JOIN semesters s ON s.id=a.semester_id WHERE a.semester_id IS NULL OR a.semester_id = ANY($1) ORDER BY a.created_at DESC LIMIT 50`, [ids])
      : await query(`SELECT a.*, u.name AS author_name, s.name AS sem_name FROM announcements a JOIN users u ON u.id=a.author_id LEFT JOIN semesters s ON s.id=a.semester_id WHERE a.semester_id IS NULL ORDER BY a.created_at DESC LIMIT 50`);
  } else {
    list = await query(`SELECT a.*, u.name AS author_name, s.name AS sem_name FROM announcements a JOIN users u ON u.id=a.author_id LEFT JOIN semesters s ON s.id=a.semester_id ORDER BY a.created_at DESC LIMIT 50`);
  }
  return json({ announcements: list.map((a: any) => ({ ...a, author: { name: a.author_name }, semester: a.sem_id ? { name: a.sem_name } : a.semester_id ? { name: a.sem_name } : null })) });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || (user.role !== "ADMIN" && user.role !== "TEACHER")) return json({ error: "Admin or teacher only." }, 403);
  const { title, body, semesterId } = await req.json();
  if (!title || !body) return json({ error: "Title and message are required." }, 400);
  const a: any = await queryOne(
    "INSERT INTO announcements (title, body, semester_id, author_id) VALUES ($1,$2,$3,$4) RETURNING *",
    [title, body, semesterId || null, user.id]
  );
  const targets = semesterId
    ? await query("SELECT user_id AS id FROM enrollments WHERE semester_id=$1 AND status='APPROVED'", [semesterId])
    : await query("SELECT id FROM users WHERE role='STUDENT' AND is_active=TRUE");
  for (const t of targets) {
    await query("INSERT INTO notifications (user_id, title, body) VALUES ($1,$2,$3)", [t.id, `Announcement: ${title}`, body]);
  }
  return json({ ok: true, announcement: a });
}
