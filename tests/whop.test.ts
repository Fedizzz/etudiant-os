// Droit d'accès (abonnement Whop / compte offert) et serveur du site hébergé chez Whop, avec Supabase et Whop simulés.
import { test } from "node:test";
import assert from "node:assert/strict";
import { decide, isLegacy, pickMembership } from "../whop/entitlement.ts";

const CUT = "2026-12-13T00:00:00Z";
const m = (status: string, extra: Record<string, unknown> = {}) => ({ status, created_at: "2026-12-14T10:00:00Z", ...extra });

test("compte créé avant le lancement : accès offert ; après : abonnement requis", () => {
  assert.equal(isLegacy("2026-11-02T08:00:00Z", CUT), true);
  assert.equal(isLegacy("2026-12-13T00:00:00Z", CUT), false);
  assert.equal(isLegacy("", CUT), false);
  assert.equal(decide("a@b.fr", "2026-11-02T08:00:00Z", CUT, []).access, "legacy");
  assert.equal(decide("a@b.fr", "2026-12-20T08:00:00Z", CUT, []).access, "none");
});

test("essai gratuit, abonnement actif, annulation programmée, paiement refusé", () => {
  assert.equal(pickMembership([m("trialing", { current_period_end: "2026-12-28T00:00:00Z" })]).access, "trial");
  const a = pickMembership([m("active", { cancel_at_period_end: true, manage_url: "https://whop.com/hub/x" })]);
  assert.deepEqual([a.access, a.cancelAtPeriodEnd, a.manageUrl], ["active", true, "https://whop.com/hub/x"]);
  assert.equal(pickMembership([m("past_due")]).access, "active"); // délai de grâce : l'accès continue
  assert.equal(pickMembership([m("canceled"), m("expired")]).access, "none");
  assert.equal(pickMembership([m("past_due"), m("active", { created_at: "2026-12-01T00:00:00Z" })]).status, "active"); // un abonnement sain prime
  assert.equal(pickMembership([]).access, "none");
});

test("un ancien compte qui s'abonne garde les infos d'abonné", () => {
  const e = decide("a@b.fr", "2026-11-02T08:00:00Z", CUT, [m("trialing", { manage_url: "u" })]);
  assert.deepEqual([e.access, e.manageUrl], ["trial", "u"]);
});

// ---- serveur
type Handler = (r: Request) => Response | Promise<Response>;
const g = globalThis as unknown as { __SUPABASE_URL__: string; __SUPABASE_ANON_KEY__: string; __WHOP_PRODUCT_ID__: string; __LEGACY_CUTOFF__: string; fetch: typeof fetch };
g.__SUPABASE_URL__ = "https://sb.test"; g.__SUPABASE_ANON_KEY__ = "anon"; g.__WHOP_PRODUCT_ID__ = "prod_X"; g.__LEGACY_CUTOFF__ = CUT;
const server = (await import("../whop/server.ts")).default;
const realFetch = g.fetch;
const withFetch = async (h: Handler, run: () => Promise<void>) => { g.fetch = (async (i: RequestInfo | URL, init?: RequestInit) => h(new Request(i as string, init))) as typeof fetch; try { await run(); } finally { g.fetch = realFetch; } };
const call = (token?: string) => server.fetch(new Request("https://etudiant-os.whop.site/api/entitlement", { headers: token ? { authorization: `Bearer ${token}` } : {} }), {});
const sbUser = (over: Record<string, unknown> = {}) => Response.json({ id: "u1", email: "Eleve@Mail.fr", created_at: "2026-12-20T00:00:00Z", email_confirmed_at: "2026-12-20T00:01:00Z", ...over });

test("serveur : jeton absent ou invalide, e-mail non confirmé", async () => {
  assert.equal((await call()).status, 401);
  await withFetch((r) => r.url.includes("/auth/v1/user") ? new Response("{}", { status: 401 }) : new Response("?", { status: 500 }), async () => { assert.equal((await call("bad")).status, 401); });
  await withFetch(() => sbUser({ email_confirmed_at: null }), async () => { assert.equal((await call("t")).status, 403); });
});

test("serveur : l'e-mail est cherché exactement chez Whop, abonnement d'essai reconnu", async () => {
  const seen: string[] = [];
  await withFetch((r) => {
    const u = new URL(r.url); seen.push(u.pathname + u.search);
    if (u.pathname === "/auth/v1/user") return sbUser();
    if (u.pathname === "/api/v1/members") return Response.json({ data: [{ email: "eleve@mail.fr", user: { id: "user_1" } }, { email: "autre@mail.fr", user: { id: "user_2" } }] });
    if (u.pathname === "/api/v1/memberships") return Response.json({ data: [{ status: "trialing", current_period_end: "2026-12-30T00:00:00Z", created_at: "2026-12-16T00:00:00Z" }] });
    return new Response("?", { status: 404 });
  }, async () => {
    const res = await call("t"); const body = await res.json() as { access: string; email: string };
    assert.equal(res.status, 200); assert.deepEqual([body.access, body.email], ["trial", "eleve@mail.fr"]);
  });
  assert.ok(seen.some((s) => s.startsWith("/api/v1/members?query=eleve%40mail.fr")));
  assert.ok(seen.some((s) => s.includes("user_id=user_1") && s.includes("product_id=prod_X")));
  assert.ok(!seen.some((s) => s.includes("user_2")), "les autres membres ne sont pas interrogés");
});

test("serveur : Whop en panne → compte offert conservé, autres comptes en erreur 503", async () => {
  const down = (legacy: boolean) => (r: Request) => new URL(r.url).pathname === "/auth/v1/user" ? sbUser({ created_at: legacy ? "2026-11-01T00:00:00Z" : "2026-12-20T00:00:00Z" }) : new Response("boom", { status: 500 });
  await withFetch(down(true), async () => { assert.equal(((await (await call("t")).json()) as { access: string }).access, "legacy"); });
  await withFetch(down(false), async () => { assert.equal((await call("t")).status, 503); });
});

test("serveur : routes de l'application servies par index.html, fichiers absents en 404", async () => {
  const assets = { fetch: async (r: Request) => { const p = new URL(r.url).pathname; return p === "/index.html" ? new Response("<html>app</html>", { headers: { "content-type": "text/html" } }) : p === "/assets/app.js" ? new Response("js") : new Response("nf", { status: 404 }); } };
  const get = (p: string) => server.fetch(new Request("https://x.whop.site" + p), { ASSETS: assets });
  assert.equal(await (await get("/app/planning")).text(), "<html>app</html>");
  assert.equal((await get("/assets/missing.js")).status, 404);
  assert.equal(await (await get("/assets/app.js")).text(), "js");
  assert.equal((await get("/api/unknown")).status, 404);
});
