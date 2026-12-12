/* Étudiant.OS — droit d'accès : GET avec le jeton de session Supabase → { access: legacy|trial|active|none, … }.
 * Vérifie le jeton auprès de Supabase, puis cherche l'abonnement Whop de cette adresse e-mail.
 * Configuration (secrets de la fonction) : WHOP_API_KEY (Supabase) ou WHOP_API_ORIGIN (hébergement Whop, proxy qui ajoute la clé), WHOP_PRODUCT_ID, LEGACY_CUTOFF ; SUPABASE_URL et SUPABASE_ANON_KEY sont fournis par Supabase. */
import { decide, type Entitlement, type WhopMembership } from "../_shared/entitlement.ts";

export type Env = Record<string, string | undefined>;

const CORS = {
  "access-control-allow-origin": "*", // l'accès exige un jeton Bearer (pas de cookies) : aucune fuite entre sites
  "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
  "access-control-allow-methods": "GET, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

async function supabaseUser(token: string, env: Env): Promise<{ id: string; email: string; created_at: string; confirmed: boolean } | null> {
  const r = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, { headers: { authorization: `Bearer ${token}`, apikey: env.SUPABASE_ANON_KEY ?? "" } });
  if (!r.ok) return null;
  const u = await r.json() as { id?: string; email?: string; created_at?: string; email_confirmed_at?: string | null };
  if (!u.id || !u.email) return null;
  return { id: u.id, email: u.email.toLowerCase(), created_at: u.created_at ?? "", confirmed: !!u.email_confirmed_at };
}

async function whopGet<T>(env: Env, path: string, params: Record<string, string>): Promise<T> {
  const r = await fetch(`${env.WHOP_API_ORIGIN ?? "https://api.whop.com"}/api/v1${path}?${new URLSearchParams(params)}`, { headers: env.WHOP_API_KEY ? { accept: "application/json", authorization: `Bearer ${env.WHOP_API_KEY}` } : { accept: "application/json" } });
  if (!r.ok) throw new Error(`whop ${path} ${r.status}`);
  return await r.json() as T;
}

/** Abonnements Whop de l'adresse e-mail (recherche exacte parmi les membres du compte). */
async function membershipsOf(email: string, env: Env): Promise<WhopMembership[]> {
  const members = await whopGet<{ data: { email?: string | null; user?: { id: string } | null }[] }>(env, "/members", { query: email, first: "5" });
  const ids = [...new Set(members.data.filter((m) => (m.email ?? "").toLowerCase() === email && m.user?.id).map((m) => m.user!.id))];
  const out: WhopMembership[] = [];
  for (const id of ids) out.push(...(await whopGet<{ data: WhopMembership[] }>(env, "/memberships", { user_id: id, product_id: env.WHOP_PRODUCT_ID ?? "prod_1IBBKK522AM87", first: "20" })).data);
  return out;
}

export async function handle(request: Request, env: Env): Promise<Response> {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405);
  const token = /^Bearer\s+(.+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) return json({ error: "unauthenticated" }, 401);
  let user;
  try { user = await supabaseUser(token, env); } catch { return json({ error: "auth_unavailable" }, 503); }
  if (!user) return json({ error: "unauthenticated" }, 401);
  if (!user.confirmed) return json({ error: "email_not_confirmed" }, 403);
  const cutoff = env.LEGACY_CUTOFF ?? "2026-12-13T00:00:00Z";
  if (!env.WHOP_API_KEY && !env.WHOP_API_ORIGIN) return decide(user.email, user.created_at, cutoff, []).access === "legacy" ? json(decide(user.email, user.created_at, cutoff, [])) : json({ error: "billing_unavailable" }, 503);
  try {
    const e: Entitlement = decide(user.email, user.created_at, cutoff, await membershipsOf(user.email, env));
    return json(e);
  } catch {
    // Whop injoignable : on ne ferme pas l'accès d'un compte offert, les autres réessaieront.
    const e: Entitlement = decide(user.email, user.created_at, cutoff, []);
    return e.access === "legacy" ? json(e) : json({ error: "billing_unavailable" }, 503);
  }
}
