// Build du site pour l'hébergement Whop : dist/whop-build.zip = manifest.json + client/ (l'application) + server/index.js (API + repli SPA).
// Usage : node scripts/build-whop.mjs   (SUPABASE_URL / SUPABASE_ANON_KEY publics requis ; SITE_URL par défaut https://etudiant-os.whop.site/)
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const DIST = "dist", CLIENT = `${DIST}/client`, SERVER = `${DIST}/server`;
const need = (k) => { const v = process.env[k]; if (!v) { console.error(`Variable manquante : ${k}`); process.exit(1); } return v; };
const SUPABASE_URL = need("SUPABASE_URL"), SUPABASE_ANON_KEY = need("SUPABASE_ANON_KEY");
if (/service_role|sb_secret_/.test(SUPABASE_ANON_KEY)) { console.error("Refus : clé secrète Supabase détectée. Utilisez la clé publique."); process.exit(1); }
const SITE = process.env.SITE_URL ?? "https://etudiant-os.whop.site/";
const PRODUCT = process.env.WHOP_PRODUCT_ID ?? "prod_1IBBKK522AM87";
const CUTOFF = process.env.LEGACY_CUTOFF ?? "2026-12-13T00:00:00Z"; // comptes créés avant cette date : accès offert

rmSync(DIST, { recursive: true, force: true });
// 1. Application (mêmes sources que GitHub Pages, à la racine du domaine, avec l'abonnement requis)
execFileSync("node", ["scripts/build.mjs"], { stdio: "inherit", env: { ...process.env, OUT_DIR: CLIENT, BASE_PATH: "/", SITE_URL: SITE, SUPABASE_URL, SUPABASE_ANON_KEY, WHOP: "1" } });
// Whop ne sert que les fichiers listés au manifeste : pas de fichiers cachés, 25 Mo max chacun.
for (const f of ["404.html", "_redirects", ".nojekyll"]) rmSync(`${CLIENT}/${f}`, { force: true });
// 2. Serveur
mkdirSync(SERVER, { recursive: true });
await build({
  entryPoints: ["whop/server.ts"], bundle: true, format: "esm", platform: "neutral", target: "es2022", outfile: `${SERVER}/index.js`, minify: true, legalComments: "none",
  define: { __SUPABASE_URL__: JSON.stringify(SUPABASE_URL), __SUPABASE_ANON_KEY__: JSON.stringify(SUPABASE_ANON_KEY), __WHOP_PRODUCT_ID__: JSON.stringify(PRODUCT), __LEGACY_CUTOFF__: JSON.stringify(CUTOFF) },
});
// 3. Manifeste et archive
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = (dir, prefix) => walk(dir).filter((p) => !/(^|\/)\./.test(relative(dir, p))).map((p) => `${prefix}/${relative(dir, p)}`);
const client = files(CLIENT, "client"), server = files(SERVER, "server");
for (const f of [...client, ...server]) if (statSync(join(DIST, f)).size > 25 * 1024 * 1024) { console.error(`Fichier trop gros (> 25 Mo) : ${f}`); process.exit(1); }
writeFileSync(`${DIST}/manifest.json`, JSON.stringify({ version: 1, entry: "index.js", server: server.map((f) => f.replace(/^server\//, "")), client: client.map((f) => f.replace(/^client\//, "")) }));
rmSync(`${DIST}/whop-build.zip`, { force: true });
execFileSync("zip", ["-qrD", "whop-build.zip", "manifest.json", "client", "server"], { cwd: DIST, stdio: "inherit" });
console.log(`✓ ${DIST}/whop-build.zip (${client.length} fichiers client, ${server.length} serveur, produit ${PRODUCT}, accès offert avant ${CUTOFF})`);
