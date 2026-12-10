import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { askTutor } from "@/lib/ai";

const json = (d: any, s = 200) => NextResponse.json(d, { status: s });

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return json({ error: "Please log in." }, 401);
  const { question, subject, lang } = await req.json();
  if (!question || String(question).trim().length < 3) return json({ error: "Ask a question first." }, 400);
  const result = await askTutor(String(question), subject, lang);
  return json({ ok: true, ...result });
}
