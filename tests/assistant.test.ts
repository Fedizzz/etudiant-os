// Assistant IA : conversion des appels d'outils en actions (validation stricte), contexte, et serveur (Anthropic simulé).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seed, reducer, type AppState } from "../src/core.ts";
import { applyCall, assistantContext } from "../src/assistant.ts";

const NOW = new Date(2026, 11, 17, 10, 0); // jeudi 17 décembre 2026
const st = (): AppState => seed();
const run = (s: AppState, name: string, input: Record<string, unknown>) => { const r = applyCall(s, { name, input }, NOW); assert.equal(r.ok, true, JSON.stringify(r)); return r.ok ? r : null as never; };

test("assistant : tâche perso avec heure → créneau de 30 min le jour dit", () => {
  const r = run(st(), "add_todo", { text: "Appeler la banque", due: "2026-12-18", time: "14:00" });
  const s2 = r.actions.reduce(reducer, st());
  const t = s2.todos![0];
  assert.deepEqual([t.text, t.due, t.start, t.end, t.done], ["Appeler la banque", "2026-12-18", "14:00", "14:30", false]);
  const noDay = run(st(), "add_todo", { text: "X", time: "09:00", end_time: "08:00" }); // fin avant début : corrigée, jour = aujourd'hui
  assert.deepEqual([(noDay.actions[0] as { todo: { due: string; end: string } }).todo.due, (noDay.actions[0] as { todo: { end: string } }).todo.end], ["2026-12-17", "09:30"]);
});

test("assistant : devoir lié au cours par son nom, échéance par défaut à 7 jours", () => {
  const r = run(st(), "add_task", { title: "Feuille 7", kind: "devoir", course: "algèbre" });
  const t = (r.actions[0] as { task: { courseId: string; deadline: string; kind: string } }).task;
  assert.deepEqual([t.courseId, t.deadline, t.kind], ["c-alg", "2026-12-24", "devoir"]);
});

test("assistant : corvée hebdomadaire, événement récurrent, routine, dépense, courses", () => {
  const c = (run(st(), "add_chore", { name: "Salle de bain", recurrence: "weekly", weekday: 5, minutes: 40 }).actions[0] as { chore: { day: number; recurrence: string; minutes: number } }).chore;
  assert.deepEqual([c.day, c.recurrence, c.minutes], [5, "weekly", 40]);
  const e = (run(st(), "add_event", { title: "Sport", date: "2026-12-19", start: "18:00", recurrence: "weekly" }).actions[0] as { event: { end: string; recurrence: string } }).event;
  assert.deepEqual([e.end, e.recurrence], ["19:00", "weekly"]);
  const h = (run(st(), "add_habit", { name: "Vitamines", emoji: "💊 et plus", time: "08:00" }).actions[0] as { habit: { days: number[]; emoji: string } }).habit;
  assert.deepEqual([h.days.length, h.emoji], [7, "💊"]);
  const x = (run(st(), "add_expense", { amount: 12.5, label: "Resto", category: "Restauration", date: "2026-12-16" }).actions[0] as { expense: { amount: number; source: string } }).expense;
  assert.deepEqual([x.amount, x.source], [12.5, "manuel"]);
  const g = run(st(), "add_groceries", { items: [{ name: "Lait", aisle: "Frais" }, { name: "Pâtes", aisle: "Inconnu" }, { name: "" }] });
  assert.equal(g.actions.length, 1); assert.deepEqual((g.actions[0] as { items: { aisle: string }[] }).items.map((i) => i.aisle), ["Frais", "Épicerie"]);
});

test("assistant : entrées invalides refusées, identifiants inventés introuvables, suppression marquée destructive", () => {
  assert.equal(applyCall(st(), { name: "add_event", input: { title: "X", date: "2026-02-31", start: "10:00" } }, NOW).ok, false); // date impossible
  assert.equal(applyCall(st(), { name: "add_expense", input: { amount: -5, label: "X" } }, NOW).ok, false);
  assert.equal(applyCall(st(), { name: "add_todo", input: { text: "   " } }, NOW).ok, false);
  assert.equal(applyCall(st(), { name: "complete_item", input: { kind: "task", id: "inexistant" } }, NOW).ok, false);
  assert.equal(applyCall(st(), { name: "rm_rf", input: {} }, NOW).ok, false);
  const s0 = st(), id = s0.tasks[0].id;
  const del = applyCall(s0, { name: "delete_item", input: { kind: "task", id } }, NOW);
  assert.equal(del.ok && del.destructive, true);
  assert.equal(del.ok && del.actions.reduce(reducer, s0).tasks.some((t) => t.id === id), false);
});

test("assistant : terminer et reporter agissent sur les bons éléments", () => {
  const s0 = st(), t = s0.tasks.find((x) => x.status !== "done")!;
  const done = run(s0, "complete_item", { kind: "task", id: t.id }).actions.reduce(reducer, s0);
  assert.equal(done.tasks.find((x) => x.id === t.id)!.status, "done");
  const moved = run(s0, "postpone_item", { kind: "task", id: t.id, to: "2027-01-05" }).actions.reduce(reducer, s0);
  assert.equal(moved.tasks.find((x) => x.id === t.id)!.deadline, "2027-01-05");
});

test("assistant : le contexte contient les identifiants mais reste compact", () => {
  const s0 = st(), ctx = assistantContext(s0, NOW);
  assert.ok(ctx.includes(s0.tasks[0].id));
  assert.ok(ctx.length < 12000);
});

// ---- serveur
import { handleAssistant } from "../supabase/functions/entitlement/handler.ts";
const g = globalThis as unknown as { fetch: typeof fetch };
const real = g.fetch;
const ENV = { SUPABASE_URL: "https://sb.test", SUPABASE_ANON_KEY: "anon", ANTHROPIC_API_KEY: "sk-test", LEGACY_CUTOFF: "2026-12-13T00:00:00Z", TRIAL_DAYS: "5" };
const user = (created = new Date().toISOString()) => Response.json({ id: "u1", email: "a@b.fr", created_at: created, email_confirmed_at: created });
const post = (body: unknown, env: Record<string, string | undefined> = ENV, token = "t") => handleAssistant(new Request("https://x.test/api/assistant", { method: "POST", headers: token ? { authorization: `Bearer ${token}` } : {}, body: JSON.stringify(body) }), env);
const withMocks = async (h: (r: Request) => Response | Promise<Response>, f: () => Promise<void>) => { g.fetch = (async (i: RequestInfo | URL, init?: RequestInit) => h(new Request(i as string, init))) as typeof fetch; try { await f(); } finally { g.fetch = real; } };
const ok = { messages: [{ role: "user", content: "ajoute lait" }], context: "ctx", lang: "fr", today: "2026-12-17" };

test("assistant serveur : jeton, clé, accès, limite et réponse de l'IA", async () => {
  assert.equal((await post(ok, ENV, "")).status, 401);
  await withMocks((r) => new URL(r.url).pathname === "/auth/v1/user" ? user() : new Response("?", { status: 404 }), async () => {
    assert.equal((await post(ok, { ...ENV, ANTHROPIC_API_KEY: undefined })).status, 503);
    assert.equal((await post({ ...ok, messages: [] })).status, 400);
    assert.equal((await post({ ...ok, messages: [{ role: "assistant", content: "x" }] })).status, 400); // doit finir par un message utilisateur
  });
  // compte ancien non offert et sans abonnement (essai terminé) : accès refusé
  await withMocks((r) => new URL(r.url).pathname === "/auth/v1/user" ? user("2026-12-01T00:00:00Z") : new Response("?", { status: 404 }), async () => {
    assert.equal((await post(ok, { ...ENV, LEGACY_CUTOFF: "2026-11-01T00:00:00Z" })).status, 402);
  });
  let sent: { model?: string; tools?: unknown[]; system?: string; messages?: unknown[] } = {};
  const h = (quota: number) => async (r: Request) => {
    const u = new URL(r.url);
    if (u.pathname === "/auth/v1/user") return user();
    if (u.pathname === "/rest/v1/rpc/assistant_take") return Response.json(quota);
    if (u.host === "api.anthropic.com") { sent = await r.json() as typeof sent; assert.equal(r.headers.get("x-api-key"), "sk-test"); return Response.json({ content: [{ type: "text", text: "Fait !" }, { type: "tool_use", id: "tu1", name: "add_groceries", input: { items: [{ name: "Lait" }] } }] }); }
    return new Response("?", { status: 404 });
  };
  await withMocks(h(12), async () => {
    const r = await post(ok); const j = await r.json() as { reply: string; calls: { name: string }[]; remaining: number };
    assert.deepEqual([r.status, j.reply, j.calls[0].name, j.remaining], [200, "Fait !", "add_groceries", 12]);
    assert.equal(sent.model, "claude-haiku-5-5"); assert.equal((sent.tools as unknown[]).length, 10);
    assert.ok(String(sent.system).includes("ctx") && String(sent.system).includes("2026-12-17"));
  });
  await withMocks(h(-1), async () => { const r = await post(ok); assert.equal(r.status, 429); assert.equal((await r.json() as { error: string }).error, "daily_limit"); });
});

test("assistant serveur : le test de disponibilité (ping) ne consomme aucun message ni appel à l'IA", async () => {
  let quota = 0, ai = 0;
  await withMocks((r) => { const u = new URL(r.url); if (u.pathname === "/auth/v1/user") return user(); if (u.pathname === "/rest/v1/rpc/assistant_take") { quota++; return Response.json(5); } if (u.host === "api.anthropic.com") { ai++; return Response.json({ content: [] }); } return new Response("?", { status: 404 }); },
    async () => { const r = await post({ ping: true }); assert.deepEqual([r.status, await r.json()], [200, { ok: true }]); assert.deepEqual([quota, ai], [0, 0]); });
  await withMocks((r) => new URL(r.url).pathname === "/auth/v1/user" ? user() : new Response("?", { status: 404 }),
    async () => { const r = await post({ ping: true }, { ...ENV, ANTHROPIC_API_KEY: undefined }); assert.deepEqual([r.status, (await r.json() as { error: string }).error], [503, "assistant_unavailable"]); }); // sans clé : bouton masqué
});
