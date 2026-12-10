import { NextResponse } from "next/server";
import { getSessionUser, publicUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { mailStatus } from "@/lib/mail";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ user: null });
  const enrollments = await query(
    `SELECT e.*, s.id AS sem_id, s.name AS sem_name,
            (SELECT json_agg(json_build_object('id', sub.id, 'name', sub.name) ORDER BY sub.name)
             FROM subjects sub WHERE sub.semester_id = s.id) AS subjects
     FROM enrollments e JOIN semesters s ON s.id = e.semester_id
     WHERE e.user_id = $1 ORDER BY e.created_at DESC`,
    [user.id]
  );
  const enr = enrollments.map((e: any) => ({
    id: e.id, status: e.status, createdAt: e.created_at,
    semester: { id: e.sem_id, name: e.sem_name, subjects: e.subjects || [] },
  }));
  const assignments = await query(
    `SELECT ta.*, sub.id AS sub_id, sub.name AS sub_name, s.id AS sem_id, s.name AS sem_name
     FROM teacher_assignments ta
     JOIN subjects sub ON sub.id = ta.subject_id
     JOIN semesters s ON s.id = sub.semester_id
     WHERE ta.teacher_id = $1`,
    [user.id]
  );
  const asg = assignments.map((a: any) => ({
    id: a.id, subject: { id: a.sub_id, name: a.sub_name, semester: { id: a.sem_id, name: a.sem_name } },
  }));
  return NextResponse.json({ user: publicUser(user), enrollments: enr, assignments: asg, mailConfigured: mailStatus().configured });
}
