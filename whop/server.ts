/* Étudiant.OS — serveur du site hébergé chez Whop (module « fetch » exécuté par Whop).
 *  - GET /api/entitlement : vérifie la session Supabase de l'utilisateur, puis son abonnement Whop.
 *  - tout le reste : fichiers du site (l'application), avec repli sur index.html pour les routes (/app, /login…).
 * Les appels à l'API Whop passent par le proxy de Whop, qui ajoute la clé du compte : elle n'apparaît jamais dans ce code. */
import { decide, type Entitlement, type WhopMembership } from "./entitlement.ts";

interface Env { ASSETS?: { fetch: (r: Request) => Promise<Response> }; [k: string]: unknown }
declare const __SUPABASE_URL__: string;
declare const __SUPABASE_ANON_KEY__: string;
declare const __WHOP_PRODUCT_ID__: string;
declare const __LEGACY_CUTOFF__: string;

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });

function conf(env: Env, key: string, fallback: string): string {
  const fromProcess = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[key];
  const v = env[key];
  return (typeof v === "string" && v) || fromProcess || fallback;
}

/** Utilisateur Supabase d'après son jeton (vérifié par Supabase lui-même). */
async function supabaseUser(token: string, env: Env): Promise<{ id: string; email: string; created_at: string; confirmed: boolean } | null> {
  const base = conf(env, "SUPABASE_URL", __SUPABASE_URL__), key = conf(env, "SUPABASE_ANON_KEY", __SUPABASE_ANON_KEY__);
  const r = await fetch(`${base}/auth/v1/user`, { headers: { authorization: `Bearer ${token}`, apikey: key } });
  if (!r.ok) return null;
  const u = await r.json() as { id?: string; email?: string; created_at?: string; email_confirmed_at?: string | null };
  if (!u.id || !u.email) return null;
  return { id: u.id, email: u.email.toLowerCase(), created_at: u.created_at ?? "", confirmed: !!u.email_confirmed_at };
}

async function whopGet<T>(env: Env, path: string, params: Record<string, string>): Promise<T> {
  const origin = conf(env, "WHOP_API_ORIGIN", "https://api.whop.com");
  const r = await fetch(`${origin}/api/v1${path}?${new URLSearchParams(params)}`, { headers: { accept: "application/json" } });
  if (!r.ok) throw new Error(`whop ${path} ${r.status}`);
  return await r.json() as T;
}

/** Abonnements Whop de l'adresse e-mail (recherche exacte parmi les membres du compte). */
async function membershipsOf(email: string, env: Env): Promise<WhopMembership[]> {
  const product = conf(env, "WHOP_PRODUCT_ID", __WHOP_PRODUCT_ID__);
  const members = await whopGet<{ data: { email?: string | null; user?: { id: string } | null }[] }>(env, "/members", { query: email, first: "5" });
  const ids = [...new Set(members.data.filter((m) => (m.email ?? "").toLowerCase() === email && m.user?.id).map((m) => m.user!.id))];
  const out: WhopMembership[] = [];
  for (const id of ids) out.push(...(await whopGet<{ data: WhopMembership[] }>(env, "/memberships", { user_id: id, product_id: product, first: "20" })).data);
  return out;
}

async function entitlement(request: Request, env: Env): Promise<Response> {
  const token = /^Bearer\s+(.+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) return json({ error: "unauthenticated" }, 401);
  let user;
  try { user = await supabaseUser(token, env); } catch { return json({ error: "auth_unavailable" }, 503); }
  if (!user) return json({ error: "unauthenticated" }, 401);
  if (!user.confirmed) return json({ error: "email_not_confirmed" }, 403);
  const cutoff = conf(env, "LEGACY_CUTOFF", __LEGACY_CUTOFF__);
  try {
    const e: Entitlement = decide(user.email, user.created_at, cutoff, await membershipsOf(user.email, env));
    return json(e);
  } catch {
    // Whop injoignable : on ne ferme pas l'accès d'un compte offert, les autres réessaieront.
    const e: Entitlement = decide(user.email, user.created_at, cutoff, []);
    return e.access === "legacy" ? json(e) : json({ error: "billing_unavailable" }, 503);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/api/entitlement") return request.method === "GET" ? entitlement(request, env) : json({ error: "method_not_allowed" }, 405);
    if (url.pathname.startsWith("/api/")) return json({ error: "not_found" }, 404);
    const assets = env.ASSETS;
    if (!assets) return new Response("Assets indisponibles", { status: 500 });
    let res = await assets.fetch(request);
    // Routes de l'application (/app, /login…) : on sert index.html, sauf pour un fichier absent (.js, .png…).
    if (res.status === 404 && request.method === "GET" && !/\.[a-z0-9]{2,5}$/i.test(url.pathname)) res = await assets.fetch(new Request(new URL("/index.html", url), request));
    const out = new Response(res.body, res);
    out.headers.set("x-content-type-options", "nosniff");
    out.headers.set("referrer-policy", "strict-origin-when-cross-origin");
    if (/\/(sw\.js|index\.html)$|^\/$/.test(url.pathname) || res.headers.get("content-type")?.includes("text/html")) out.headers.set("cache-control", "no-cache");
    return out;
  },
};
