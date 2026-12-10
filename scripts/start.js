// Railway start: initialise DB (schema + seed) then start Next.js.
// Safe to run on every boot — schema uses IF NOT EXISTS and seed upserts.
import { spawnSync } from "child_process";

console.log("Initialising database…");
const init = spawnSync("node", ["scripts/init-db.mjs"], { stdio: "inherit", env: process.env });
if (init.status !== 0) {
  console.error("Database initialisation failed. Check DATABASE_URL.");
  process.exit(init.status ?? 1);
}
console.log("Starting MedLearn LMS…");
const next = spawnSync("npx", ["next", "start", "-p", process.env.PORT || "3000"], { stdio: "inherit", env: process.env });
process.exit(next.status ?? 0);
