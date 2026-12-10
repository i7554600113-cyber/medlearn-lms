import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

const json = (d: any, s = 200) => NextResponse.json(d, { status: s });

export async function GET() {
  const semesters = await query(
    `SELECT s.*, (SELECT json_agg(json_build_object('id', sub.id, 'name', sub.name) ORDER BY sub.name)
                  FROM subjects sub WHERE sub.semester_id = s.id) AS subjects
     FROM semesters s ORDER BY s.name ASC`
  );
  return json({ semesters: semesters.map((s: any) => ({ ...s, subjects: s.subjects || [] })) });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") return json({ error: "Admin only." }, 403);
  const { name, description, subjects } = await req.json();
  if (!name) return json({ error: "Semester name is required." }, 400);
  const sem: any = await queryOne(
    "INSERT INTO semesters (name, description) VALUES ($1,$2) RETURNING *",
    [String(name).trim(), description || null]
  );
  for (const s of Array.isArray(subjects) ? subjects : []) {
    if (s) await query("INSERT INTO subjects (name, semester_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", [String(s).trim(), sem.id]);
  }
  const full = await queryOne(
    `SELECT s.*, (SELECT json_agg(json_build_object('id', sub.id, 'name', sub.name) ORDER BY sub.name)
                  FROM subjects sub WHERE sub.semester_id = s.id) AS subjects FROM semesters s WHERE s.id=$1`,
    [sem.id]
  );
  return json({ ok: true, semester: { ...full, subjects: full.subjects || [] } });
}
