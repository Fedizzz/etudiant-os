// Droit d'accès (abonnement Whop / compte offert) et serveur du site hébergé chez Whop, avec Supabase et Whop simulés.
import { test } from "node:test";
import assert from "node:assert/strict";
import { decide, isLegacy, pickMembership } from "../supabase/functions/_shared/entitlement.ts";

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

// ---- fonction « entitlement »
import { handle } from "../supabase/functions/entitlement/handler.ts";
type Handler = (r: Request) => Response | Promise<Response>;
const g = globalThis as unknown as { fetch: typeof fetch };
const ENV = { TRIAL_DAYS: "0", SUPABASE_URL: "https://sb.test", SUPABASE_ANON_KEY: "anon", WHOP_API_KEY: "k", WHOP_PRODUCT_ID: "prod_X", LEGACY_CUTOFF: CUT };
const realFetch = g.fetch;
const withFetch = async (h: Handler, run: () => Promise<void>) => { g.fetch = (async (i: RequestInfo | URL, init?: RequestInit) => h(new Request(i as string, init))) as typeof fetch; try { await run(); } finally { g.fetch = realFetch; } };
const call = (token?: string, env: Record<string, string | undefined> = ENV) => handle(new Request("https://sb.test/functions/v1/entitlement", { headers: token ? { authorization: `Bearer ${token}` } : {} }), env);
const sbUser = (over: Record<string, unknown> = {}) => Response.json({ id: "u1", email: "Eleve@Mail.fr", created_at: "2026-12-20T00:00:00Z", email_confirmed_at: "2026-12-20T00:01:00Z", ...over });

test("fonction : jeton absent ou invalide, e-mail non confirmé, CORS", async () => {
  assert.equal((await call()).status, 401);
  await withFetch((r) => r.url.includes("/auth/v1/user") ? new Response("{}", { status: 401 }) : new Response("?", { status: 500 }), async () => { assert.equal((await call("bad")).status, 401); });
  await withFetch(() => sbUser({ email_confirmed_at: null }), async () => { assert.equal((await call("t")).status, 403); });
  const pre = await handle(new Request("https://sb.test/x", { method: "OPTIONS" }), ENV);
  assert.equal(pre.status, 204); assert.match(pre.headers.get("access-control-allow-headers") ?? "", /authorization/);
  assert.equal((await handle(new Request("https://sb.test/x", { method: "POST" }), ENV)).status, 405);
});

test("fonction : l'e-mail est cherché exactement chez Whop, abonnement d'essai reconnu", async () => {
  const seen: string[] = []; let auth = "";
  await withFetch((r) => {
    const u = new URL(r.url); seen.push(u.pathname + u.search);
    if (u.pathname === "/auth/v1/user") return sbUser();
    auth = r.headers.get("authorization") ?? auth;
    if (u.pathname === "/api/v1/members") return Response.json({ data: [{ email: "eleve@mail.fr", user: { id: "user_1" } }, { email: "autre@mail.fr", user: { id: "user_2" } }] });
    if (u.pathname === "/api/v1/memberships") return Response.json({ data: [{ status: "trialing", current_period_end: "2026-12-30T00:00:00Z", created_at: "2026-12-16T00:00:00Z" }] });
    return new Response("?", { status: 404 });
  }, async () => {
    const res = await call("t"); const body = await res.json() as { access: string; email: string };
    assert.equal(res.status, 200); assert.deepEqual([body.access, body.email], ["trial", "eleve@mail.fr"]);
  });
  assert.equal(auth, "Bearer k");
  assert.ok(seen.some((s) => s.startsWith("/api/v1/members?query=eleve%40mail.fr")));
  assert.ok(seen.some((s) => s.includes("user_id=user_1") && s.includes("product_id=prod_X")));
  assert.ok(!seen.some((s) => s.includes("user_2")), "les autres membres ne sont pas interrogés");
});

test("fonction : Whop en panne ou clé absente → compte offert conservé, autres comptes en erreur 503", async () => {
  const down = (legacy: boolean) => (r: Request) => new URL(r.url).pathname === "/auth/v1/user" ? sbUser({ created_at: legacy ? "2026-11-01T00:00:00Z" : "2026-12-20T00:00:00Z" }) : new Response("boom", { status: 500 });
  await withFetch(down(true), async () => { assert.equal(((await (await call("t")).json()) as { access: string }).access, "legacy"); });
  await withFetch(down(false), async () => { assert.equal((await call("t")).status, 503); });
  await withFetch(down(true), async () => { assert.equal(((await (await call("t", { ...ENV, WHOP_API_KEY: undefined })).json()) as { access: string }).access, "legacy"); });
  await withFetch(down(false), async () => { assert.equal((await call("t", { ...ENV, WHOP_API_KEY: undefined })).status, 503); });
});

test("fonction : abonnement retrouvé par l'identifiant du compte même si l'e-mail Whop est différent", async () => {
  await withFetch((r) => {
    const u = new URL(r.url);
    if (u.pathname === "/auth/v1/user") return sbUser();
    if (u.pathname === "/api/v1/members") return Response.json({ data: [] });
    if (u.pathname === "/api/v1/memberships") return Response.json({ data: [{ status: "trialing", metadata: { uid: "u1" } }, { status: "active", metadata: { uid: "autre" } }, { status: "active" }] });
    return new Response("?", { status: 404 });
  }, async () => {
    const body = await (await call("t")).json() as { access: string };
    assert.equal(body.access, "trial"); // seul l'abonnement portant l'uid de ce compte compte
  });
});

test("paiement : lien Whop lié au compte, retour sur le site, plan inconnu refusé", async () => {
  const { handleCheckout } = await import("../supabase/functions/entitlement/handler.ts");
  let sent: Record<string, unknown> = {};
  const post = (plan: string) => handleCheckout(new Request("https://x.test/api/checkout", { method: "POST", headers: { authorization: "Bearer t" }, body: JSON.stringify({ plan }) }), ENV, "https://site.test/");
  await withFetch(async (r) => {
    const u = new URL(r.url);
    if (u.pathname === "/auth/v1/user") return sbUser();
    if (u.pathname === "/api/v1/checkout_configurations") { sent = await r.json() as Record<string, unknown>; return Response.json({ purchase_url: "https://whop.com/checkout/ch_1/" }); }
    return new Response("?", { status: 404 });
  }, async () => {
    const ok = await post("lifetime");
    assert.deepEqual(await ok.json(), { url: "https://whop.com/checkout/ch_1/", promo: false });
    assert.equal(sent.variant_id, "plan_f13aUBj7XcFY3"); assert.equal(sent.redirect_url, "https://site.test/app?paid=1");
    assert.deepEqual(sent.metadata, { uid: "u1", email: "eleve@mail.fr" });
    assert.equal((await post("gratuit")).status, 400);
  });
});

test("essai gratuit de 5 jours sans carte, puis achat unique à vie", () => {
  const created = "2026-12-14T10:00:00Z", day = 86_400_000, t0 = Date.parse(created);
  const during = decide("a@b.fr", created, CUT, [], 5, t0 + 4 * day);
  assert.deepEqual([during.access, during.status, during.periodEnd], ["trial", "free_trial", "2026-12-19T10:00:00.000Z"]);
  assert.equal(decide("a@b.fr", created, CUT, [], 5, t0 + 5 * day + 1).access, "none"); // essai terminé
  assert.equal(decide("a@b.fr", created, CUT, [], 0, t0).access, "none"); // essai désactivé
  const paid = decide("a@b.fr", created, CUT, [m("completed", { expires_at: null })], 5, t0 + 30 * day);
  assert.deepEqual([paid.access, paid.status, paid.periodEnd ?? null], ["active", "completed", null]); // achat unique = accès à vie
  assert.equal(decide("a@b.fr", created, CUT, [m("completed", { expires_at: "2020-01-01T00:00:00Z" })], 5, t0 + 30 * day).access, "none");
});

test("paiement avant la fin de l'essai : prix réduit côté serveur, plein tarif ensuite", async () => {
  const { handleCheckout } = await import("../supabase/functions/entitlement/handler.ts");
  const day = 86_400_000;
  const run = async (createdAgoDays: number) => {
    let sent: Record<string, unknown> = {}, out: { promo?: boolean } = {};
    await withFetch(async (r) => {
      const u = new URL(r.url);
      if (u.pathname === "/auth/v1/user") return sbUser({ created_at: new Date(Date.now() - createdAgoDays * day).toISOString() });
      if (u.pathname === "/api/v1/checkout_configurations") { sent = await r.json() as Record<string, unknown>; return Response.json({ purchase_url: "https://whop.com/checkout/ch_2/" }); }
      return new Response("?", { status: 404 });
    }, async () => { out = await (await handleCheckout(new Request("https://x.test/api/checkout", { method: "POST", headers: { authorization: "Bearer t" }, body: JSON.stringify({ plan: "lifetime" }) }), { ...ENV, TRIAL_DAYS: "5" }, "https://site.test/")).json() as { promo?: boolean }; });
    return { variant: sent.variant_id, promo: out.promo };
  };
  assert.deepEqual(await run(2), { variant: "plan_OBrTZ0yWfsg99", promo: true });  // pendant l'essai : 29,99 €
  assert.deepEqual(await run(6), { variant: "plan_f13aUBj7XcFY3", promo: false }); // essai terminé : 39,99 €
});

test("compte à rebours de l'essai : jours restants, le jour en cours compte", async () => {
  const { trialDaysLeft } = await import("../src/trial.ts");
  const ent = { access: "trial" as const, status: "free_trial", periodEnd: "2026-12-19T10:00:00.000Z", email: "a@b.fr" };
  const t = Date.parse("2026-12-14T10:00:00Z"), day = 86_400_000;
  assert.equal(trialDaysLeft(ent, t), 5);
  assert.equal(trialDaysLeft(ent, t + 4 * day + 3600_000), 1); // dernier jour
  assert.equal(trialDaysLeft(ent, t + 6 * day), 0);
  assert.equal(trialDaysLeft({ ...ent, status: "completed" }, t), null); // hors essai gratuit
});

test("suppression de compte : abonnements Whop annulés, achat à vie conservé, compte d'un autre réservé aux admins", async () => {
  const { handleDeleteAccount } = await import("../supabase/functions/entitlement/handler.ts");
  const canceled: string[] = [];
  const withFetchResult = async (h: Handler, run: () => Promise<Response>) => { let out!: Response; await withFetch(h, async () => { out = await run(); }); return out; };
  const del = (body: unknown, admin = false) => withFetchResult(async (r) => {
    const u = new URL(r.url);
    if (u.pathname === "/auth/v1/user") return sbUser();
    if (u.pathname === "/rest/v1/rpc/admin_stats") return admin ? Response.json({}) : new Response("forbidden", { status: 403 });
    if (u.pathname === "/api/v1/memberships" && u.searchParams.get("product_id")) return Response.json({ data: [
      { id: "mem_a", status: "trialing", metadata: { uid: "u1" } }, { id: "mem_b", status: "completed", metadata: { uid: "u1" } }, { id: "mem_c", status: "canceled", metadata: { uid: "u1" } }, { id: "mem_x", status: "active", metadata: { uid: "autre" } }] });
    if (u.pathname === "/api/v1/members") return Response.json({ data: [] });
    const c = /\/memberships\/(mem_\w+)\/cancel$/.exec(u.pathname); if (c) { canceled.push(c[1]); return Response.json({}); }
    return new Response("?", { status: 404 });
  }, () => handleDeleteAccount(new Request("https://x.test/api/delete-account", { method: "POST", headers: { authorization: "Bearer t" }, body: JSON.stringify(body) }), ENV));
  const self = await del({});
  assert.deepEqual(await self.json(), { cancelled: 1, kept: 1 });
  assert.deepEqual(canceled, ["mem_a"]); // l'essai Whop est annulé ; l'achat à vie et l'abonnement d'un autre compte sont intacts
  assert.equal((await del({ uid: "autre", email: "x@y.fr" })).status, 403); // un simple utilisateur ne supprime pas le compte d'un autre
  canceled.length = 0;
  assert.equal((await del({ uid: "autre", email: "x@y.fr" }, true)).status, 200);
  assert.deepEqual(canceled, ["mem_x"]);
});
