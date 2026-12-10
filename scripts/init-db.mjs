// Creates the schema (db/schema.sql) and seeds the 2 semesters + 12 subjects.
// Run: node scripts/init-db.mjs   (also run automatically by scripts/start.js)
// Requires DATABASE_URL. Seeds structure only — no users, no fake records.
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import pg from "pg";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

const SEMESTERS = {
  "Semester 1": ["Anatomy", "Physiology", "Biochemistry", "English", "Computer", "Pakistan Studies"],
  "Semester 2": ["Anatomy", "Physiology", "Biochemistry", "English", "Fehm-ul-Quran", "Islamiat"],
};

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set. Cannot initialise the database.");
    process.exit(1);
  }
  const pool = new pg.Pool({ connectionString: url });
  try {
    const schema = readFileSync(join(root, "db", "schema.sql"), "utf8");
    await pool.query(schema);
    console.log("Schema applied.");
    for (const [name, subjects] of Object.entries(SEMESTERS)) {
      const { rows } = await pool.query(
        "INSERT INTO semesters (name, description) VALUES ($1,$2) ON CONFLICT (name) DO UPDATE SET name=EXCLUDED.name RETURNING id",
        [name, `${name} — Medical & BS programme`]
      );
      const semId = rows[0].id;
      for (const s of subjects) {
        await pool.query(
          "INSERT INTO subjects (name, semester_id) VALUES ($1,$2) ON CONFLICT (name, semester_id) DO NOTHING",
          [s, semId]
        );
      }
    }
    console.log("Seeded 2 semesters + 12 subjects.");
  } finally {
    await pool.end();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
