import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

const json = (d: any, s = 200) => NextResponse.json(d, { status: s });

export async function GET() {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  const where = user.role === "ADMIN" ? "" : "WHERE m.owner_id=$1 OR m.is_shared=TRUE";
  const params = user.role === "ADMIN" ? [] : [user.id];
  const maps = await query(
    `SELECT m.*, sub.name AS sub_name, u.name AS owner_name, u.role AS owner_role
     FROM mind_maps m LEFT JOIN subjects sub ON sub.id=m.subject_id JOIN users u ON u.id=m.owner_id
     ${where} ORDER BY m.updated_at DESC`,
    params
  );
  return json({ mindMaps: maps.map((m: any) => ({ ...m, subject: m.sub_id ? { name: m.sub_name } : m.subject_id ? { name: m.sub_name } : null, owner: { name: m.owner_name, role: m.owner_role } })) });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  const { title, subjectId, nodes, isShared } = await req.json();
  if (!title || !Array.isArray(nodes)) return json({ error: "Title and nodes are required." }, 400);
  const m: any = await queryOne(
    "INSERT INTO mind_maps (title, subject_id, owner_id, nodes, is_shared) VALUES ($1,$2,$3,$4,$5) RETURNING *",
    [title, subjectId || null, user.id, JSON.stringify(nodes), user.role !== "STUDENT" ? Boolean(isShared) : false]
  );
  return json({ ok: true, mindMap: m });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  const { id, title, nodes, isShared } = await req.json();
  const m: any = await queryOne("SELECT * FROM mind_maps WHERE id=$1", [id]);
  if (!m) return json({ error: "Not found." }, 404);
  if (m.owner_id !== user.id && user.role !== "ADMIN") return json({ error: "Not allowed." }, 403);
  const updated: any = await queryOne(
    "UPDATE mind_maps SET title=COALESCE($2,title), nodes=COALESCE($3,nodes), is_shared=COALESCE($4,is_shared), updated_at=now() WHERE id=$1 RETURNING *",
    [id, title || null, nodes ? JSON.stringify(nodes) : null, isShared !== undefined && user.role !== "STUDENT" ? isShared : null]
  );
  return json({ ok: true, mindMap: updated });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  const id = req.nextUrl.searchParams.get("id");
  const m: any = await queryOne("SELECT * FROM mind_maps WHERE id=$1", [id || ""]);
  if (!m) return json({ error: "Not found." }, 404);
  if (m.owner_id !== user.id && user.role !== "ADMIN") return json({ error: "Not allowed." }, 403);
  await query("DELETE FROM mind_maps WHERE id=$1", [m.id]);
  return json({ ok: true });
}
