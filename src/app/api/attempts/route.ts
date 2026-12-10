import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

const json = (d: any, s = 200) => NextResponse.json(d, { status: s });

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  if (user.role !== "STUDENT") return json({ error: "Only students take quizzes." }, 403);
  const { quizId, answers } = await req.json();
  const quiz: any = await queryOne(
    `SELECT q.*, sub.semester_id AS sem_id FROM quizzes q JOIN subjects sub ON sub.id=q.subject_id WHERE q.id=$1`,
    [quizId]
  );
  if (!quiz) return json({ error: "Quiz not found." }, 404);
  const enr: any = await queryOne("SELECT id FROM enrollments WHERE user_id=$1 AND semester_id=$2 AND status='APPROVED'", [user.id, quiz.sem_id]);
  if (!enr) return json({ error: "Your enrollment for this semester is not approved yet." }, 403);
  const questions = await query("SELECT * FROM questions WHERE quiz_id=$1 ORDER BY ord ASC", [quizId]);
  const ansMap = new Map<string, string>((answers || []).map((a: any) => [a.questionId, a.chosen]));
  let score = 0;
  const review = questions.map((q: any) => {
    const chosen = ansMap.get(q.id) || null;
    const correct = chosen === q.correct;
    if (correct) score += 1;
    return { questionId: q.id, text: q.text, options: { A: q.option_a, B: q.option_b, C: q.option_c, D: q.option_d }, chosen, correctAnswer: q.correct, correct };
  });
  const passed = score >= quiz.passing_marks;
  const attempt: any = await queryOne(
    "INSERT INTO quiz_attempts (quiz_id, student_id, answers, score, total, passed) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *",
    [quizId, user.id, JSON.stringify(review), score, questions.length, passed]
  );
  return json({ ok: true, attempt: { ...attempt, review }, passed });
}

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  const quizId = req.nextUrl.searchParams.get("quizId");
  if (user.role === "STUDENT") {
    const attempts = await query(
      `SELECT a.*, q.title AS quiz_title, sub.name AS sub_name
       FROM quiz_attempts a JOIN quizzes q ON q.id=a.quiz_id JOIN subjects sub ON sub.id=q.subject_id
       WHERE a.student_id=$1 ${quizId ? "AND a.quiz_id=$2" : ""} ORDER BY a.created_at DESC`,
      quizId ? [user.id, quizId] : [user.id]
    );
    return json({ attempts: attempts.map((a: any) => ({ ...a, quiz: { title: a.quiz_title, subject: { name: a.sub_name } } })) });
  }
  const attempts = await query(
    `SELECT a.*, q.title AS quiz_title, q.subject_id AS sub_id, sub.name AS sub_name, u.name AS student_name, u.email AS student_email
     FROM quiz_attempts a JOIN quizzes q ON q.id=a.quiz_id JOIN subjects sub ON sub.id=q.subject_id JOIN users u ON u.id=a.student_id
     ${quizId ? "WHERE a.quiz_id=$1" : ""} ORDER BY a.created_at DESC LIMIT 200`,
    quizId ? [quizId] : []
  );
  let list = attempts.map((a: any) => ({ ...a, quiz: { title: a.quiz_title, subjectId: a.sub_id, subject: { name: a.sub_name } }, student: { name: a.student_name, email: a.student_email } }));
  if (user.role === "TEACHER") {
    const mine = await query("SELECT subject_id FROM teacher_assignments WHERE teacher_id=$1", [user.id]);
    const ids = new Set(mine.map((m: any) => m.subject_id));
    list = list.filter((a: any) => ids.has(a.quiz.subjectId));
  }
  return json({ attempts: list });
}
