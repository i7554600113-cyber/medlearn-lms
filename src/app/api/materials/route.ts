import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

const json = (d: any, s = 200) => NextResponse.json(d, { status: s });

async function approved(userId: string, semesterId: string) {
  const r: any = await queryOne("SELECT id FROM enrollments WHERE user_id=$1 AND semester_id=$2 AND status='APPROVED'", [userId, semesterId]);
  return Boolean(r);
}
async function assigned(teacherId: string, subjectId: string) {
  const r: any = await queryOne("SELECT id FROM teacher_assignments WHERE teacher_id=$1 AND subject_id=$2", [teacherId, subjectId]);
  return Boolean(r);
}

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  const subjectId = req.nextUrl.searchParams.get("subjectId");
  const mapRow = (m: any) => ({ ...m, uploadedBy: { name: m.uploader_name }, createdAt: m.created_at, subjectId: m.subject_id, subjectName: m.subject_name, semesterName: m.semester_name, uploadedById: m.uploaded_by_id, fileData: m.file_data, fileName: m.file_name });
  if (!subjectId) {
    // Materials dashboard: all materials the user is allowed to see.
    let rows: any[];
    if (user.role === "ADMIN") {
      rows = await query(
        `SELECT m.*, u.name AS uploader_name, sub.name AS subject_name, sem.name AS semester_name FROM materials m
         JOIN users u ON u.id = m.uploaded_by_id JOIN subjects sub ON sub.id = m.subject_id JOIN semesters sem ON sem.id = sub.semester_id
         ORDER BY m.created_at DESC`,
        []
      );
    } else if (user.role === "TEACHER") {
      rows = await query(
        `SELECT m.*, u.name AS uploader_name, sub.name AS subject_name, sem.name AS semester_name FROM materials m
         JOIN users u ON u.id = m.uploaded_by_id JOIN subjects sub ON sub.id = m.subject_id JOIN semesters sem ON sem.id = sub.semester_id
         WHERE m.subject_id IN (SELECT subject_id FROM teacher_assignments WHERE teacher_id=$1) ORDER BY m.created_at DESC`,
        [user.id]
      );
    } else {
      rows = await query(
        `SELECT m.*, u.name AS uploader_name, sub.name AS subject_name, sem.name AS semester_name FROM materials m
         JOIN users u ON u.id = m.uploaded_by_id JOIN subjects sub ON sub.id = m.subject_id JOIN semesters sem ON sem.id = sub.semester_id
         WHERE sub.semester_id IN (SELECT semester_id FROM enrollments WHERE user_id=$1 AND status='APPROVED') ORDER BY m.created_at DESC`,
        [user.id]
      );
    }
    return json({ materials: rows.map(mapRow) });
  }
  const subject: any = await queryOne("SELECT * FROM subjects WHERE id=$1", [subjectId]);
  if (!subject) return json({ error: "Subject not found." }, 404);
  if (user.role === "STUDENT" && !(await approved(user.id, subject.semester_id)))
    return json({ error: "Your enrollment for this semester is not approved yet." }, 403);
  if (user.role === "TEACHER" && !(await assigned(user.id, subjectId)))
    return json({ error: "This subject is not assigned to you." }, 403);
  const materials = await query(
    `SELECT m.*, u.name AS uploader_name FROM materials m JOIN users u ON u.id = m.uploaded_by_id
     WHERE m.subject_id=$1 ORDER BY m.created_at DESC`,
    [subjectId]
  );
  return json({ materials: materials.map((m: any) => ({ ...m, uploadedBy: { name: m.uploader_name }, createdAt: m.created_at, subjectId: m.subject_id, uploadedById: m.uploaded_by_id, fileData: m.file_data, fileName: m.file_name })) });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  const { title, kind, subjectId, url, fileData, fileName, description } = await req.json();
  if (!title || !kind || !subjectId) return json({ error: "Title, type and subject are required." }, 400);
  const subject: any = await queryOne("SELECT * FROM subjects WHERE id=$1", [subjectId]);
  if (!subject) return json({ error: "Subject not found." }, 404);
  if (user.role === "STUDENT") return json({ error: "Students cannot upload course material." }, 403);
  if (user.role === "TEACHER" && !(await assigned(user.id, subjectId)))
    return json({ error: "This subject is not assigned to you." }, 403);
  if (fileData && String(fileData).length > 7_000_000) return json({ error: "File is too large (max ~5 MB)." }, 400);
  const m: any = await queryOne(
    "INSERT INTO materials (title, kind, subject_id, url, file_data, file_name, description, uploaded_by_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *",
    [String(title).trim(), kind, subjectId, url || null, fileData || null, fileName || null, description || null, user.id]
  );
  return json({ ok: true, material: m });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  const id = req.nextUrl.searchParams.get("id");
  const m: any = await queryOne("SELECT * FROM materials WHERE id=$1", [id || ""]);
  if (!m) return json({ error: "Not found." }, 404);
  if (user.role === "STUDENT") return json({ error: "Not allowed." }, 403);
  if (user.role === "TEACHER" && !(await assigned(user.id, m.subject_id)) && m.uploaded_by_id !== user.id)
    return json({ error: "Not allowed." }, 403);
  await query("DELETE FROM materials WHERE id=$1", [id]);
  return json({ ok: true });
}
