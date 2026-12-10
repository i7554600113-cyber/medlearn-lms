import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

const json = (d: any, s = 200) => NextResponse.json(d, { status: s });

function mapEnr(e: any) {
  return {
    id: e.id, status: e.status, createdAt: e.created_at, updatedAt: e.updated_at,
    user: { id: e.user_id, name: e.user_name, email: e.user_email, phone: e.user_phone, whatsapp: e.user_whatsapp },
    semester: { id: e.sem_id, name: e.sem_name },
  };
}

const ENR_SELECT = `
  SELECT e.*, u.name AS user_name, u.email AS user_email, u.phone AS user_phone, u.whatsapp AS user_whatsapp,
         s.id AS sem_id, s.name AS sem_name
  FROM enrollments e JOIN users u ON u.id = e.user_id JOIN semesters s ON s.id = e.semester_id`;

export async function GET() {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  const rows = user.role === "ADMIN"
    ? await query(`${ENR_SELECT} ORDER BY e.created_at DESC`)
    : await query(`${ENR_SELECT} WHERE e.user_id=$1 ORDER BY e.created_at DESC`, [user.id]);
  return json({ enrollments: rows.map(mapEnr) });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  if (user.role !== "STUDENT") return json({ error: "Only students request enrollment." }, 403);
  const { semesterId } = await req.json();
  if (!semesterId) return json({ error: "Choose a semester." }, 400);
  const existing: any = await queryOne("SELECT status FROM enrollments WHERE user_id=$1 AND semester_id=$2", [user.id, semesterId]);
  if (existing) return json({ error: `You already have a ${existing.status.toLowerCase()} request for this semester.` }, 409);
  const enr: any = await queryOne(
    "INSERT INTO enrollments (user_id, semester_id, status) VALUES ($1,$2,'PENDING') RETURNING *",
    [user.id, semesterId]
  );
  const sem: any = await queryOne("SELECT name FROM semesters WHERE id=$1", [semesterId]);
  const admins = await query("SELECT id FROM users WHERE role='ADMIN'");
  for (const a of admins) {
    await query("INSERT INTO notifications (user_id, title, body) VALUES ($1,$2,$3)", [a.id, "New enrollment request", `${user.name} requested ${sem?.name || "a semester"}.`]);
  }
  return json({ ok: true, enrollment: enr });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") return json({ error: "Admin only." }, 403);
  const { id, status } = await req.json();
  if (!["APPROVED", "REJECTED"].includes(status)) return json({ error: "Invalid status." }, 400);
  const enr: any = await queryOne(
    "UPDATE enrollments SET status=$1, updated_at=now() WHERE id=$2 RETURNING *",
    [status, id]
  );
  if (!enr) return json({ error: "Enrollment not found." }, 404);
  const sem: any = await queryOne("SELECT name FROM semesters WHERE id=$1", [enr.semester_id]);
  await query("INSERT INTO notifications (user_id, title, body) VALUES ($1,$2,$3)",
    [enr.user_id, `Enrollment ${status.toLowerCase()}`, `Your ${sem?.name || "semester"} enrollment was ${status.toLowerCase()} by the admin.`]);
  return json({ ok: true, enrollment: enr });
}
