// Prépare la coquille : construit l'application (dossier parent) puis en extrait l'en-tête et copie les fichiers dans public/.
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const SB_URL = process.env.SUPABASE_URL ?? "https://vcmlyydehmtelxkiorbr.supabase.co";
const SB_KEY = process.env.SUPABASE_ANON_KEY ?? "sb_publishable_-9R_9nO6QCcuEpbgM8KzNQ_4DlZld4A";
if (/service_role|sb_secret_/.test(SB_KEY)) { console.error("Refus : clé secrète Supabase détectée."); process.exit(1); }
const PRODUCT = process.env.WHOP_PRODUCT_ID ?? "prod_1IBBKK522AM87";
const CUTOFF = process.env.LEGACY_CUTOFF ?? "2026-12-12T17:18:57Z"; // comptes créés avant : accès offert
const OUT = "../dist-whop";
rmSync(OUT, { recursive: true, force: true });
execFileSync("node", ["scripts/build.mjs"], { cwd: "..", stdio: "inherit", env: { ...process.env, OUT_DIR: "dist-whop", BASE_PATH: "/", SITE_URL: "https://etudiant-os.whop.site/", SUPABASE_URL: SB_URL, SUPABASE_ANON_KEY: SB_KEY, BILLING: "1", GOOGLE_AUTH: process.env.GOOGLE_AUTH ?? "1", GOOGLE_ONLY: process.env.GOOGLE_ONLY ?? "1", // 1 = Google seulement tant qu'aucun e-mail d'envoi fiable (domaine) n'est configuré
    ENTITLEMENT_URL: "/api/entitlement" } });

const html = readFileSync(`${OUT}/index.html`, "utf8");
const head = html.slice(html.indexOf("<head>") + 6, html.indexOf("</head>"));
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map((m) => [m[1], m[2].replace(/&amp;/g, "&")]));
const meta = [{ charSet: "utf-8" }], links = [], scripts = [];
let title = "";
for (const m of head.matchAll(/<(meta|link)\b[^>]*>/g)) {
  const a = attrs(m[0]);
  if (m[1] === "meta") { if (!a.charset) meta.push(a); } else links.push(a);
}
title = /<title>([^<]*)<\/title>/.exec(head)?.[1] ?? "Étudiant.OS";
meta.push({ title });
const inline = /<script>([\s\S]*?)<\/script>/.exec(head)?.[1];
if (inline) scripts.push({ children: inline });
const app = /<script type="module" src="([^"]+)"/.exec(html)?.[1];
if (app) scripts.push({ type: "module", src: app });
// Les liens canoniques / images pointent déjà vers SITE_URL (étudiant-os.whop.site).
writeFileSync("src/shell.gen.ts", `// Généré par prep.mjs — ne pas modifier.\nexport const head = ${JSON.stringify({ meta, links, scripts })} as never\nexport const config = ${JSON.stringify({ SUPABASE_URL: SB_URL, SUPABASE_ANON_KEY: SB_KEY, WHOP_PRODUCT_ID: PRODUCT, LEGACY_CUTOFF: CUTOFF })}\n`);

rmSync("public", { recursive: true, force: true }); mkdirSync("public");
cpSync(OUT, "public", { recursive: true, filter: (s) => !/\/(index|404)\.html$|\/_redirects$|\/\.nojekyll$/.test(s) });
console.log("✓ coquille Whop prête");
