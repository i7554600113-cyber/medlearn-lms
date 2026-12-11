import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { query, queryOne, mapUser, PUBLIC_USER_COLS } from "@/lib/db";
import { getSessionUser, publicUser } from "@/lib/auth";

const json = (d: any, s = 200) => NextResponse.json(d, { status: s });

async function withAssignments(teacher: any) {
  const asg = await query(
    `SELECT ta.*, sub.id AS sub_id, sub.name AS sub_name, s.id AS sem_id, s.name AS sem_name
     FROM teacher_assignments ta JOIN subjects sub ON sub.id=ta.subject_id JOIN semesters s ON s.id=sub.semester_id
     WHERE ta.teacher_id=$1`,
    [teacher.id]
  );
  return { ...publicUser(mapUser(teacher)), assignments: asg.map((a: any) => ({ id: a.id, subject: { id: a.sub_id, name: a.sub_name, semester: { id: a.sem_id, name: a.sem_name } } })) };
}

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") return json({ error: "Admin only." }, 403);
  const teachers = await query(`SELECT ${PUBLIC_USER_COLS} FROM users WHERE role='TEACHER' ORDER BY created_at DESC`);
  const out = [];
  for (const t of teachers) out.push(await withAssignments(t));
  return json({ teachers: out });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") return json({ error: "Admin only." }, 403);
  const { name, email, phone, whatsapp, password, qualification, address, subjectIds } = await req.json();
  if (!name || !email || !password) return json({ error: "Name, Gmail and password are required." }, 400);
  const gmail = String(email).trim().toLowerCase();
  const existing = await queryOne("SELECT id FROM users WHERE email=$1", [gmail]);
  if (existing) return json({ error: "An account with this Gmail already exists." }, 409);
  const teacher: any = await queryOne(
    "INSERT INTO users (name, email, phone, whatsapp, password_hash, role, is_verified, qualification, address) VALUES ($1,$2,$3,$4,$5,'TEACHER',TRUE,$6,$7) RETURNING *",
    [String(name).trim(), gmail, String(phone || ""), String(whatsapp || ""), await bcrypt.hash(String(password), 10), qualification || null, address || null]
  );
  for (const sid of Array.isArray(subjectIds) ? subjectIds : []) {
    await query("INSERT INTO teacher_assignments (teacher_id, subject_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", [teacher.id, sid]);
  }
  return json({ ok: true, teacher: await withAssignments(teacher) });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") return json({ error: "Admin only." }, 403);
  const id = req.nextUrl.searchParams.get("id");
  const target: any = await queryOne("SELECT * FROM users WHERE id=$1 AND role='TEACHER'", [id || ""]);
  if (!target) return json({ error: "Teacher not found." }, 404);
  if (target.id === user.id) return json({ error: "You cannot delete yourself." }, 400);
  await query("DELETE FROM quizzes WHERE created_by_id=$1", [id]);
  await query("DELETE FROM materials WHERE uploaded_by_id=$1", [id]);
  await query("DELETE FROM announcements WHERE author_id=$1", [id]);
  await query("DELETE FROM users WHERE id=$1", [id]);
  return json({ ok: true });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  const { id, name, phone, whatsapp, qualification, address, avatarUrl, isActive, subjectIds, description, cvData, cvName } = await req.json();
  if (avatarUrl && String(avatarUrl).length > 3_000_000) return json({ error: "Profile picture is too large (max 2 MB)." }, 400);
  if (cvData && String(cvData).length > 7_500_000) return json({ error: "CV file is too large (max 5 MB)." }, 400);
  const target: any = await queryOne("SELECT * FROM users WHERE id=$1", [id]);
  if (!target) return json({ error: "User not found." }, 404);
  const isSelf = user.id === id;
  const isAdmin = user.role === "ADMIN";
  if (!isSelf && !isAdmin) return json({ error: "Not allowed." }, 403);
  const cvDataVal = cvData === undefined ? target.cv_data : cvData === "" ? null : cvData;
  const cvNameVal = cvData === undefined ? target.cv_name : cvData === "" ? null : (cvName || "cv.pdf");
  const updated: any = await queryOne(
    `UPDATE users SET name=COALESCE($2,name), phone=COALESCE($3,phone), whatsapp=COALESCE($4,whatsapp),
       qualification=$5, address=$6, avatar_url=$7, is_active=COALESCE($8,is_active),
       description=COALESCE($9,description), cv_data=$10, cv_name=$11, updated_at=now()
     WHERE id=$1 RETURNING *`,
    [id, name || null, phone ?? null, whatsapp ?? null, qualification ?? target.qualification, address ?? target.address, avatarUrl ?? target.avatar_url, isAdmin && isActive !== undefined ? isActive : null,
     description ?? null, cvDataVal, cvNameVal]
  );
  if (isAdmin && Array.isArray(subjectIds) && target.role === "TEACHER") {
    await query("DELETE FROM teacher_assignments WHERE teacher_id=$1", [id]);
    for (const sid of subjectIds) {
      await query("INSERT INTO teacher_assignments (teacher_id, subject_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", [id, sid]);
    }
  }
  return json({ ok: true, user: publicUser(mapUser(updated)) });
}
