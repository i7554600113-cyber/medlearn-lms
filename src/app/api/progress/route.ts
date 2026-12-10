import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

const json = (d: any, s = 200) => NextResponse.json(d, { status: s });

export async function GET() {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  const progress = await query("SELECT material_id FROM progress WHERE user_id=$1", [user.id]);
  return json({ studiedMaterialIds: progress.map((p: any) => p.material_id) });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  const { materialId } = await req.json();
  if (!materialId) return json({ error: "materialId required." }, 400);
  await query("INSERT INTO progress (user_id, material_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", [user.id, materialId]);
  return json({ ok: true });
}
