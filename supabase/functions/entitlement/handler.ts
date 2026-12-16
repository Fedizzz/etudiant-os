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
  const r = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, { headers: { authorization: `Bearer ${token}`, apikey: env.SUPABASE_ANON_KEY ?? "" }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) { console.error("auth", r.status, (await r.text().catch(() => "")).slice(0, 160)); return null; }
  const u = await r.json() as { id?: string; email?: string; created_at?: string; email_confirmed_at?: string | null };
  if (!u.id || !u.email) return null;
  return { id: u.id, email: u.email.toLowerCase(), created_at: u.created_at ?? "", confirmed: !!u.email_confirmed_at };
}

/** Version de l'API Whop sur laquelle ce code a été écrit (sans elle, Whop répond avec une ancienne version : champs différents). */
const API_VERSION = "2026-12-09-2";

async function whopGet<T>(env: Env, path: string, params: Record<string, string>): Promise<T> {
  // Sur l'hébergement Whop, la clé est celle de l'app : sans compte précisé, la liste ne contient que ses propres éléments.
  if (env.WHOP_ACCOUNT_ID && !params.account_id) params = { ...params, account_id: env.WHOP_ACCOUNT_ID };
  const r = await fetch(`${env.WHOP_API_ORIGIN ?? "https://api.whop.com"}/api/v1${path}?${new URLSearchParams(params)}`, { headers: { accept: "application/json", "api-version-date": API_VERSION, ...(env.WHOP_API_KEY ? { authorization: `Bearer ${env.WHOP_API_KEY}` } : {}) }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`whop ${path} ${r.status} ${(await r.text().catch(() => "")).slice(0, 160)}`);
  return await r.json() as T;
}

const PRODUCT = (env: Env) => env.WHOP_PRODUCT_ID ?? "prod_1IBBKK522AM87";

/** Abonnements Whop du compte : d'abord ceux posés avec l'identifiant du compte à l'achat (métadonnée uid, fiable même si l'e-mail
 *  Whop est différent), puis ceux de l'adresse e-mail (recherche exacte parmi les membres du compte). */
async function membershipsOf(email: string, uid: string, env: Env): Promise<WhopMembership[]> {
  const out: WhopMembership[] = [];
  try {
    const recent = await whopGet<{ data: WhopMembership[] }>(env, "/memberships", { product_id: PRODUCT(env), first: "100" });
    console.error("lookup recent", recent.data?.length);
    out.push(...recent.data.filter((m) => m.metadata && (m.metadata as Record<string, unknown>).uid === uid));
  } catch (err) { console.error("lookup recent failed", String((err as Error)?.message ?? err)); }
  const members = await whopGet<{ data: { email?: string | null; user?: { id: string } | null }[] }>(env, "/members", { query: email, first: "5" });
  console.error("lookup members", members.data?.length, JSON.stringify((members.data ?? []).map((m) => [m.email, m.user?.id])).slice(0, 300));
  const ids = [...new Set(members.data.filter((m) => (m.email ?? "").toLowerCase() === email && m.user?.id).map((m) => m.user!.id))];
  for (const id of ids) out.push(...(await whopGet<{ data: WhopMembership[] }>(env, "/memberships", { user_id: id, product_id: PRODUCT(env), first: "20" })).data);
  return out;
}

const PLAN_IDS: Record<string, string> = { lifetime: "plan_f13aUBj7XcFY3" }; // paiement unique, accès à vie (39,99 €)
/** Même produit, prix réduit (29,99 €), masqué dans Whop : réservé à qui paie avant la fin de son essai gratuit. */
const PROMO_PLAN = "plan_OBrTZ0yWfsg99";

/** POST { plan: "lifetime" } avec le jeton de session → { url } : lien de paiement Whop lié à ce compte, qui ramène sur le site après l'achat. */
export async function handleCheckout(request: Request, env: Env, siteUrl: string): Promise<Response> {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...CORS, "access-control-allow-methods": "POST, OPTIONS" } });
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const token = /^Bearer\s+(.+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) return json({ error: "unauthenticated" }, 401);
  let user;
  try { user = await supabaseUser(token, env); } catch { return json({ error: "auth_unavailable" }, 503); }
  if (!user) return json({ error: "unauthenticated" }, 401);
  const plan = ((await request.json().catch(() => ({}))) as { plan?: string }).plan ?? "";
  if (!PLAN_IDS[plan]) return json({ error: "bad_plan" }, 400);
  // Offre « avant la fin de l'essai » : décidée ici d'après la date de création du compte (le client ne peut pas la réclamer).
  const trialDays = Number(env.TRIAL_DAYS ?? 5), age = Date.now() - Date.parse(user.created_at);
  const promo = trialDays > 0 && Number.isFinite(age) && age >= 0 && age < trialDays * 86_400_000;
  const planId = promo ? PROMO_PLAN : PLAN_IDS[plan];
  try {
    const r = await fetch(`${env.WHOP_API_ORIGIN ?? "https://api.whop.com"}/api/v1/checkout_configurations`, {
      method: "POST", signal: AbortSignal.timeout(8000),
      headers: { "content-type": "application/json", accept: "application/json", "api-version-date": API_VERSION, ...(env.WHOP_API_KEY ? { authorization: `Bearer ${env.WHOP_API_KEY}` } : {}) },
      body: JSON.stringify({ variant_id: planId, redirect_url: `${siteUrl.replace(/\/$/, "")}/app?paid=1`, metadata: { uid: user.id, email: user.email } }),
    });
    if (!r.ok) throw new Error(`${r.status} ${(await r.text().catch(() => "")).slice(0, 300)}`);
    const c = await r.json() as { purchase_url?: string };
    if (!c.purchase_url) throw new Error("no url");
    return json({ url: c.purchase_url, promo });
  } catch (err) { console.error("checkout", String((err as Error)?.message ?? err)); return json({ error: "checkout_unavailable", detail: String((err as Error)?.message ?? err).slice(0, 300) }, 503); }
}

/** POST (jeton de session) → annule chez Whop les abonnements à renouvellement et l'essai Whop de ce compte, avant la suppression du compte.
 *  Corps facultatif { uid, email } : un administrateur supprime le compte d'un autre utilisateur (vérifié auprès de Supabase).
 *  Les achats à vie (« completed ») sont conservés : un achat ne s'efface pas chez Whop (comptabilité) et rien n'est remboursé ici. */
export async function handleDeleteAccount(request: Request, env: Env): Promise<Response> {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...CORS, "access-control-allow-methods": "POST, OPTIONS" } });
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const token = /^Bearer\s+(.+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) return json({ error: "unauthenticated" }, 401);
  let caller;
  try { caller = await supabaseUser(token, env); } catch { return json({ error: "auth_unavailable" }, 503); }
  if (!caller) return json({ error: "unauthenticated" }, 401);
  const body = await request.json().catch(() => ({})) as { uid?: string; email?: string };
  let uid = caller.id, email = caller.email;
  if (body.uid && body.uid !== caller.id) {
    // Compte d'un autre utilisateur : réservé aux administrateurs (la fonction admin_stats refuse les autres).
    const a = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/admin_stats`, { method: "POST", headers: { authorization: `Bearer ${token}`, apikey: env.SUPABASE_ANON_KEY ?? "", "content-type": "application/json" }, body: "{}", signal: AbortSignal.timeout(8000) }).catch(() => null);
    if (!a?.ok) return json({ error: "forbidden" }, 403);
    uid = body.uid; email = String(body.email ?? "").toLowerCase();
  }
  try {
    const all = await membershipsOf(email, uid, env);
    const seen = new Set<string>(); let cancelled = 0, kept = 0;
    for (const m of all) {
      if (!m.id || seen.has(m.id)) continue; seen.add(m.id);
      if (m.status === "completed") { kept++; continue; }                 // achat unique : conservé
      if (!["trialing", "active", "past_due"].includes(m.status)) continue; // déjà terminé
      const r = await fetch(`${env.WHOP_API_ORIGIN ?? "https://api.whop.com"}/api/v1/memberships/${m.id}/cancel`, {
        method: "POST", signal: AbortSignal.timeout(8000),
        headers: { "content-type": "application/json", accept: "application/json", "api-version-date": API_VERSION, ...(env.WHOP_API_KEY ? { authorization: `Bearer ${env.WHOP_API_KEY}` } : {}) },
        body: JSON.stringify({ reason: "Compte supprimé par l'utilisateur" }),
      });
      if (!r.ok) throw new Error(`cancel ${m.id} ${r.status} ${(await r.text().catch(() => "")).slice(0, 160)}`);
      cancelled++;
    }
    return json({ cancelled, kept });
  } catch (err) { console.error("delete-account", String((err as Error)?.message ?? err)); return json({ error: "whop_unavailable", detail: String((err as Error)?.message ?? err).slice(0, 300) }, 503); }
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
    const e: Entitlement = decide(user.email, user.created_at, cutoff, await membershipsOf(user.email, user.id, env), Number(env.TRIAL_DAYS ?? 5));
    console.error("entitlement ok", e.access, e.status ?? "-"); // journal (niveau erreur pour être visible dans whop apps logs)
    return json(e);
  } catch (err) {
    // Whop injoignable : on ne ferme pas l'accès d'un compte offert, les autres réessaieront.
    console.error("entitlement", String((err as Error)?.message ?? err));
    const e: Entitlement = decide(user.email, user.created_at, cutoff, [], Number(env.TRIAL_DAYS ?? 5));
    return e.access === "legacy" || e.access === "trial" ? json(e) : json({ error: "billing_unavailable", detail: String((err as Error)?.message ?? err).slice(0, 200) }, 503);
  }
}
