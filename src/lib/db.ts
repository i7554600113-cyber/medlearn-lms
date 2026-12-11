import { Pool } from "pg";

let pool: Pool | null = null;

export function getPool(): Pool {
  if (pool) return pool;
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. On Railway, add a PostgreSQL service and set DATABASE_URL from it (see DEPLOY.md)."
    );
  }
  // pg parses sslmode from the connection string (Railway public URLs use sslmode=require).
  pool = new Pool({ connectionString: url, max: 10 });
  pool.on("error", (err) => console.error("pg pool error:", err));
  return pool;
}

export async function query<T = any>(text: string, params: any[] = []): Promise<T[]> {
  const res = await getPool().query(text, params);
  return res.rows as T[];
}

export async function queryOne<T = any>(text: string, params: any[] = []): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

// Map DB snake_case user row -> API user object
export function mapUser(r: any) {
  if (!r) return null;
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    phone: r.phone,
    whatsapp: r.whatsapp,
    role: r.role,
    isActive: r.is_active,
    isVerified: r.is_verified,
    avatarUrl: r.avatar_url,
    address: r.address,
    qualification: r.qualification,
    description: r.description,
    cvName: r.cv_name,
    createdAt: r.created_at,
  };
}

export const PUBLIC_USER_COLS =
  "id, name, email, phone, whatsapp, role, is_active, is_verified, avatar_url, address, qualification, description, cv_name, created_at";
