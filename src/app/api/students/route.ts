import { NextRequest, NextResponse } from "next/server";
import { query, queryOne, mapUser, PUBLIC_USER_COLS } from "@/lib/db";
import { getSessionUser, publicUser } from "@/lib/auth";

const json = (d: any, s = 200) => NextResponse.json(d, { status: s });

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") return json({ error: "Admin only." }, 403);
  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  const students = q
    ? await query(`SELECT ${PUBLIC_USER_COLS} FROM users WHERE role='STUDENT' AND (name ILIKE $1 OR email ILIKE $1 OR phone ILIKE $1) ORDER BY created_at DESC LIMIT 200`, [`%${q}%`])
    : await query(`SELECT ${PUBLIC_USER_COLS} FROM users WHERE role='STUDENT' ORDER BY created_at DESC LIMIT 200`);
  const out = [];
  for (const s of students) {
    const enr = await query(
      `SELECT e.*, sem.name AS sem_name FROM enrollments e JOIN semesters sem ON sem.id=e.semester_id WHERE e.user_id=$1 ORDER BY e.created_at DESC`,
      [s.id]
    );
    out.push({ ...publicUser(mapUser(s)), enrollments: enr.map((e: any) => ({ id: e.id, status: e.status, semester: { name: e.sem_name } })) });
  }
  return json({ students: out });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") return json({ error: "Admin only." }, 403);
  const id = req.nextUrl.searchParams.get("id");
  const target: any = await queryOne("SELECT * FROM users WHERE id=$1 AND role='STUDENT'", [id || ""]);
  if (!target) return json({ error: "Student not found." }, 404);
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
  const { id, name, phone, whatsapp, avatarUrl, isActive, address, description, cvData, cvName } = await req.json();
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
       avatar_url=$5, is_active=COALESCE($6,is_active), address=COALESCE($7,address),
       description=COALESCE($8,description), cv_data=$9, cv_name=$10, updated_at=now() WHERE id=$1 RETURNING *`,
    [id, name || null, phone ?? null, whatsapp ?? null, avatarUrl ?? target.avatar_url, isAdmin && isActive !== undefined ? isActive : null,
     address ?? null, description ?? null, cvDataVal, cvNameVal]
  );
  return json({ ok: true, user: publicUser(mapUser(updated)) });
}
