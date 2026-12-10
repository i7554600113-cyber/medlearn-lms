import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

const json = (d: any, s = 200) => NextResponse.json(d, { status: s });

export async function GET() {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  const notes = await query(
    `SELECT n.*, sub.name AS sub_name FROM student_notes n LEFT JOIN subjects sub ON sub.id=n.subject_id
     WHERE n.owner_id=$1 ORDER BY n.updated_at DESC`,
    [user.id]
  );
  return json({ notes: notes.map((n: any) => ({ ...n, subject: n.subject_id ? { name: n.sub_name } : null })) });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  const { title, body, subjectId } = await req.json();
  if (!title || !body) return json({ error: "Title and note are required." }, 400);
  const n: any = await queryOne(
    "INSERT INTO student_notes (title, body, subject_id, owner_id) VALUES ($1,$2,$3,$4) RETURNING *",
    [title, body, subjectId || null, user.id]
  );
  return json({ ok: true, note: n });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  const { id, title, body, subjectId } = await req.json();
  const n: any = await queryOne("SELECT * FROM student_notes WHERE id=$1 AND owner_id=$2", [id, user.id]);
  if (!n) return json({ error: "Not found." }, 404);
  const updated: any = await queryOne(
    "UPDATE student_notes SET title=$2, body=$3, subject_id=$4, updated_at=now() WHERE id=$1 RETURNING *",
    [id, title, body, subjectId || null]
  );
  return json({ ok: true, note: updated });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  const id = req.nextUrl.searchParams.get("id");
  const n: any = await queryOne("SELECT * FROM student_notes WHERE id=$1 AND owner_id=$2", [id || "", user.id]);
  if (!n) return json({ error: "Not found." }, 404);
  await query("DELETE FROM student_notes WHERE id=$1", [n.id]);
  return json({ ok: true });
}
