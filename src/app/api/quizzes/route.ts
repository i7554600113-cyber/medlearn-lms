import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

const json = (d: any, s = 200) => NextResponse.json(d, { status: s });

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  const subjectId = req.nextUrl.searchParams.get("subjectId");
  const id = req.nextUrl.searchParams.get("id");
  if (id) {
    const quiz: any = await queryOne(
      `SELECT q.*, sub.name AS sub_name, s.id AS sem_id, s.name AS sem_name
       FROM quizzes q JOIN subjects sub ON sub.id=q.subject_id JOIN semesters s ON s.id=sub.semester_id WHERE q.id=$1`,
      [id]
    );
    if (!quiz) return json({ error: "Quiz not found." }, 404);
    if (user.role === "STUDENT") {
      const enr: any = await queryOne("SELECT id FROM enrollments WHERE user_id=$1 AND semester_id=$2 AND status='APPROVED'", [user.id, quiz.sem_id]);
      if (!enr) return json({ error: "Your enrollment for this semester is not approved yet." }, 403);
    }
    const questions = await query("SELECT * FROM questions WHERE quiz_id=$1 ORDER BY ord ASC", [id]);
    return json({ quiz: { ...quiz, subject: { name: quiz.sub_name, semesterId: quiz.sem_id }, questions: questions.map((q: any) => ({ id: q.id, text: q.text, optionA: q.option_a, optionB: q.option_b, optionC: q.option_c, optionD: q.option_d, correct: q.correct })) } });
  }
  if (!subjectId) return json({ error: "subjectId is required." }, 400);
  const quizzes = await query(
    `SELECT q.*, u.name AS creator_name, (SELECT COUNT(*)::int FROM questions WHERE quiz_id=q.id) AS qcount
     FROM quizzes q JOIN users u ON u.id=q.created_by_id WHERE q.subject_id=$1 ORDER BY q.created_at DESC`,
    [subjectId]
  );
  return json({ quizzes: quizzes.map((q: any) => ({ ...q, subject: { id: subjectId }, createdBy: { name: q.creator_name }, questions: Array.from({ length: q.qcount }, (_, i) => ({ id: String(i) })) })) });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  if (user.role === "STUDENT") return json({ error: "Students cannot create quizzes." }, 403);
  const { title, subjectId, durationMin, totalMarks, passingMarks, questions } = await req.json();
  if (!title || !subjectId || !Array.isArray(questions) || questions.length === 0)
    return json({ error: "Title, subject and at least one question are required." }, 400);
  if (user.role === "TEACHER") {
    const a: any = await queryOne("SELECT id FROM teacher_assignments WHERE teacher_id=$1 AND subject_id=$2", [user.id, subjectId]);
    if (!a) return json({ error: "This subject is not assigned to you." }, 403);
  }
  const quiz: any = await queryOne(
    "INSERT INTO quizzes (title, subject_id, duration_min, total_marks, passing_marks, created_by_id) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *",
    [String(title).trim(), subjectId, Number(durationMin) || 10, Number(totalMarks) || questions.length, Number(passingMarks) || Math.ceil(questions.length / 2), user.id]
  );
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    await query(
      "INSERT INTO questions (quiz_id, text, option_a, option_b, option_c, option_d, correct, ord) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",
      [quiz.id, q.text, q.optionA, q.optionB, q.optionC, q.optionD, q.correct, i]
    );
  }
  return json({ ok: true, quiz });
}
