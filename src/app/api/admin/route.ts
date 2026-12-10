import { NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { mailStatus } from "@/lib/mail";

const json = (d: any, s = 200) => NextResponse.json(d, { status: s });

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") return json({ error: "Admin only." }, 403);
  const counts: any = await queryOne(
    `SELECT (SELECT COUNT(*)::int FROM users WHERE role='STUDENT') AS students,
            (SELECT COUNT(*)::int FROM users WHERE role='TEACHER') AS teachers,
            (SELECT COUNT(*)::int FROM enrollments WHERE status='PENDING') AS pending_enrollments,
            (SELECT COUNT(*)::int FROM quizzes) AS quizzes,
            (SELECT COUNT(*)::int FROM materials) AS materials`
  );
  const attempts = await query(
    `SELECT a.*, q.title AS quiz_title, u.name AS student_name FROM quiz_attempts a
     JOIN quizzes q ON q.id=a.quiz_id JOIN users u ON u.id=a.student_id
     ORDER BY a.created_at DESC LIMIT 10`
  );
  return json({
    counts: { students: counts.students, teachers: counts.teachers, pendingEnrollments: counts.pending_enrollments, quizzes: counts.quizzes, materials: counts.materials },
    recentAttempts: attempts.map((a: any) => ({ ...a, quiz: { title: a.quiz_title }, student: { name: a.student_name } })),
    mail: mailStatus(),
    aiLive: Boolean(process.env.GEMINI_API_KEY),
  });
}
