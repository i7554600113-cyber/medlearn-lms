// Decodes the base64 asset files in public/ (icon-*.png.b64, logo.png.b64)
// back into real PNGs at build time. The GitHub sync used for this project
// can only push text files, so the binary PNGs travel as .b64 text and are
// restored here before Next.js serves them. Safe to run repeatedly.
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const pub = join(dirname(fileURLToPath(import.meta.url)), "..", "public");
for (const f of readdirSync(pub)) {
  if (!f.endsWith(".png.b64")) continue;
  const out = join(pub, f.replace(/\.b64$/, ""));
  const b64 = readFileSync(join(pub, f), "utf8").trim();
  writeFileSync(out, Buffer.from(b64, "base64"));
  console.log(`decoded ${f} -> ${out}`);
}
console.log("assets decoded");
