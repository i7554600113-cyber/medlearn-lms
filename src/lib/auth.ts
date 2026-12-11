import { cookies } from "next/headers";
import crypto from "crypto";
import { query, queryOne, mapUser } from "./db";

export const SESSION_COOKIE = "ml_session";
const SESSION_DAYS = 14;

export async function createSession(userId: string) {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await query("INSERT INTO sessions (token, user_id, expires_at) VALUES ($1,$2,$3)", [token, userId, expiresAt.toISOString()]);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
    secure: process.env.NODE_ENV === "production",
  });
  return token;
}

export async function getSessionUser() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = await queryOne(
    `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = $1 AND s.expires_at > now() AND u.is_active = TRUE`,
    [token]
  );
  return mapUser(row);
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await query("DELETE FROM sessions WHERE token = $1", [token]);
  jar.delete(SESSION_COOKIE);
}

export function publicUser(u: any) {
  return {
    id: u.id, name: u.name, email: u.email, phone: u.phone, whatsapp: u.whatsapp,
    role: u.role, isActive: u.isActive, isVerified: u.isVerified,
    avatarUrl: u.avatarUrl, address: u.address, qualification: u.qualification,
    description: u.description, cvName: u.cvName,
    createdAt: u.createdAt,
  };
}
