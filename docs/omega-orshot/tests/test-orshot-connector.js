/* Tests Orshot -> OMEGA AI — aucun réseau, aucune clé, fetch simulé.
   node tests/test-orshot-connector.js
*/
"use strict";
const assert = require("assert");
const Orshot = require("../orshot-client.js");
const Bridge = require("../omega-orshot-bridge.js");

let ok = 0, total = 0;
async function t(nom, fn) {
  total++;
  try { await fn(); ok++; console.log("OK  " + nom); }
  catch (e) { console.log("ECHEC " + nom + " — " + e.message); }
}
function eq(a, b, m) { assert.strictEqual(a, b, m || (a + " !== " + b)); }

(async () => {
  /* --- Plan gratuit : limites exactes --- */
  await t("plan gratuit : 100 rendus/mois, 50 IA une seule fois, 0 $", () => {
    eq(Orshot.FREE_PLAN.renderCreditsPerMonth, 100);
    eq(Orshot.FREE_PLAN.aiCreditsOneTime, 50);
    eq(Orshot.FREE_PLAN.aiCreditsRefillMonthly, false);
    eq(Orshot.FREE_PLAN.priceCad, 0);
    eq(Orshot.FREE_PLAN.maxVideoSeconds, 30);
    eq(Orshot.FREE_PLAN.aiVideoAllowed, false);
    eq(Orshot.FREE_PLAN.aiSpeechAllowed, false);
  });
  await t("base REST et MCP documentées", () => {
    eq(Orshot.BASE, "https://api.orshot.com/v1");
    eq(Orshot.MCP_URL, "https://mcp.orshot.com/full");
  });

  /* --- Coûts --- */
  await t("cout rendu : image 1, PDF 1/page, vidéo 1/seconde", () => {
    eq(Orshot.estimateRenderCost({ format: "jpg" }), 1);
    eq(Orshot.estimateRenderCost({ format: "pdf", pages: 3 }), 3);
    eq(Orshot.estimateRenderCost({ format: "mp4", seconds: 10 }), 10);
    eq(Orshot.estimateRenderCost({ format: "mp4", seconds: 45 }), 45);
  });
  await t("cout vidéo IA : 3 crédits/s HD, 6 Full HD, plafond 15 s", () => {
    eq(Orshot.estimateAiVideoCost({ seconds: 5 }).aiCredits, 15);
    eq(Orshot.estimateAiVideoCost({ seconds: 5, fullHd: true }).aiCredits, 30);
    eq(Orshot.estimateAiVideoCost({ seconds: 99 }).seconds, 15);
  });
  await t("cout image IA : 2 crédits", () => { eq(Orshot.AI_COST.image, 2); });

  /* --- Budget gratuit --- */
  await t("budget : 100 rendus/mois, 50 IA une seule fois, pas de recharge IA", () => {
    const b = new Orshot.FreeBudget();
    eq(b.renderRemaining(), 100); eq(b.aiRemaining(), 50);
    b.spendRender(99); eq(b.canSpendRender(1), true); eq(b.canSpendRender(2), false);
    b.spendAi(49); eq(b.canSpendAi(1), true); eq(b.canSpendAi(2), false);
    b.spendAi(1); eq(b.aiRemaining(), 0); eq(b.canSpendAi(1), false);
  });
  await t("budget : état sérialisable", () => {
    const b = new Orshot.FreeBudget({ renderUsed: 10, aiUsed: 4 });
    eq(b.toJSON().renderRemaining, 90); eq(b.toJSON().aiRemaining, 46);
  });

  /* --- Erreurs --- */
  await t("mapError : ai-video-not-on-plan en FR/EN", () => {
    eq(Orshot.mapError("ai-video-not-on-plan", "fr").message.indexOf("plan gratuit") >= 0, true);
    eq(Orshot.mapError("ai-video-not-on-plan", "en").message.indexOf("free plan") >= 0, true);
  });
  await t("mapError : code inconnu renvoyé tel quel", () => {
    eq(Orshot.mapError("xyz", "fr").fr.indexOf("xyz") >= 0, true);
  });

  /* --- Pont : estimations --- */
  await t("pont image modèle : 1 crédit, couvert gratuit", () => {
    const e = Bridge.estimer({ type: "image" });
    eq(e.couvertGratuit, true); eq(e.renderCredits, 1); eq(e.aiCredits, 0);
  });
  await t("pont image IA : 2 IA + 1 rendu", () => {
    const e = Bridge.estimer({ type: "image", aiImage: true });
    eq(e.aiCredits, 2); eq(e.renderCredits, 1);
  });
  await t("pont PDF 3 pages : 3 crédits", () => { eq(Bridge.estimer({ type: "pdf", pages: 3 }).renderCredits, 3); });
  await t("pont vidéo modèle : plafonné à 30 s", () => {
    const e = Bridge.estimer({ type: "video-template", seconds: 99 });
    eq(e.renderCredits, 30); eq(e.couvertGratuit, true);
  });
  await t("pont chanson MP3 : bloqué, Orshot ne fait pas de musique", () => {
    const e = Bridge.estimer({ type: "song" });
    eq(e.bloque, true); eq(e.code, "orshot-no-music");
  });
  await t("pont hyper-mastering : bloqué", () => {
    const e = Bridge.estimer({ type: "master" });
    eq(e.bloque, true); eq(e.code, "orshot-no-mastering");
  });
  await t("pont vidéo IA : bloqué sur le gratuit", () => {
    const e = Bridge.estimer({ type: "video-ai" });
    eq(e.bloque, true); eq(e.code, "ai-video-not-on-plan");
  });

  /* --- Pont : budget --- */
  await t("pont budget : 101e rendu du mois refusé avant tout appel", () => {
    const b = new Orshot.FreeBudget({ renderUsed: 100 });
    eq(Bridge.verifierBudget(Bridge.estimer({ type: "image" }), b).ok, false);
  });
  await t("pont budget : 51e crédit IA refusé", () => {
    const b = new Orshot.FreeBudget({ aiUsed: 50 });
    eq(Bridge.verifierBudget(Bridge.estimer({ type: "image", aiImage: true }), b).ok, false);
  });

  /* --- Pont : construction du rendu --- */
  await t("construireRender : sans templateId, bloqué (aucun id inventé)", () => {
    const r = Bridge.construireRender({ type: "image" });
    eq(r.bloque, true); eq(r.code, "orshot-no-template");
  });
  await t("construireRender : image IA met .prompt sur la couche image", () => {
    const r = Bridge.construireRender({ type: "image", templateId: 123, aiImage: true, prompt: "pochette dorée", imageLayerId: "hero_image" });
    eq(r.templateId, 123); eq(r.modifications["hero_image.prompt"], "pochette dorée");
    eq(r.response.format, "jpg");
  });
  await t("construireRender : PDF et MP4, formats exacts", () => {
    eq(Bridge.construireRender({ type: "pdf", templateId: 1 }).response.format, "pdf");
    eq(Bridge.construireRender({ type: "video-template", templateId: 1 }).response.format, "mp4");
  });

  /* --- Client : garde-fou vidéo IA + clé manquante (fetch simulé, zéro réseau) --- */
  await t("client aiVideo : bloqué sur le plan gratuit AVANT tout appel réseau", async () => {
    let appele = false;
    const fauxFetch = async () => { appele = true; return { ok: true, json: async () => ({}) }; };
    const client = Orshot.createClient({ apiKey: "fausse-cle-test", fetch: fauxFetch });
    let code = null;
    try { await client.aiVideo({ prompt: "x" }, "free"); } catch (e) { code = e.code; }
    eq(code, "ai-video-not-on-plan"); eq(appele, false);
  });
  await t("client : sans clé, erreur claire avant tout appel", async () => {
    const fauxFetch = async () => { throw new Error("ne doit pas être appelé"); };
    const client = Orshot.createClient({ fetch: fauxFetch });
    let msg = "";
    try { await client.getAccount(); } catch (e) { msg = e.message; }
    eq(msg.indexOf("clé API manquante") >= 0, true);
  });
  await t("client renderTemplate : envoie POST /v1/studio/render avec Bearer", async () => {
    let vu = null;
    const fauxFetch = async (url, opts) => {
      vu = { url, method: opts.method, auth: opts.headers.Authorization, body: JSON.parse(opts.body) };
      return { ok: true, json: async () => ({ id: 89, status: "succeeded", finished: true, result: { data: { url: "https://storage.orshot.com/generated/image/x.jpg" } } }) };
    };
    const client = Orshot.createClient({ apiKey: "cle-test", fetch: fauxFetch });
    const res = await client.renderTemplate({ templateId: 123, modifications: { titre: "Test" }, response: { format: "jpg", type: "url" } });
    eq(vu.url, "https://api.orshot.com/v1/studio/render");
    eq(vu.method, "POST"); eq(vu.auth, "Bearer cle-test");
    eq(vu.body.templateId, 123);
    eq(res.result.data.url.indexOf("https://storage.orshot.com/") === 0, true);
  });
  await t("client getRenderJob : GET /v1/studio/render-jobs/<id>", async () => {
    let vu = null;
    const fauxFetch = async (url) => { vu = url; return { ok: true, json: async () => ({ id: 89, finished: true }) }; };
    const client = Orshot.createClient({ apiKey: "cle-test", fetch: fauxFetch });
    const job = await client.getRenderJob(89);
    eq(vu, "https://api.orshot.com/v1/studio/render-jobs/89"); eq(job.finished, true);
  });
  await t("client : erreur 402 mappée (crédits insuffisants)", async () => {
    const fauxFetch = async () => ({ ok: false, status: 402, json: async () => ({ code: "ai-credits-insufficient" }) });
    const client = Orshot.createClient({ apiKey: "cle-test", fetch: fauxFetch });
    let code = null;
    try { await client.getAccount(); } catch (e) { code = e.code; }
    eq(code, "ai-credits-insufficient");
  });

  /* --- Pont executer (bout en bout, fetch simulé) --- */
  await t("executer image : fait, coût débité du budget", async () => {
    const fauxFetch = async () => ({ ok: true, json: async () => ({ finished: true, result: { data: { url: "https://storage.orshot.com/x.jpg" } } }) });
    const client = Orshot.createClient({ apiKey: "cle-test", fetch: fauxFetch });
    const budget = new Orshot.FreeBudget();
    const r = await Bridge.executer(client, { type: "image", templateId: 123, modifications: { titre: "Test" } }, budget);
    eq(r.statut, "fait"); eq(r.coutRendu, 1); eq(budget.renderUsed, 1);
  });
  await t("executer chanson : bloqué, 0 crédit, 0 appel réseau", async () => {
    let appele = false;
    const fauxFetch = async () => { appele = true; return { ok: true, json: async () => ({}) }; };
    const client = Orshot.createClient({ apiKey: "cle-test", fetch: fauxFetch });
    const r = await Bridge.executer(client, { type: "song", prompt: "rap" }, new Orshot.FreeBudget());
    eq(r.statut, "bloque"); eq(r.code, "orshot-no-music"); eq(appele, false);
  });

  console.log("\n" + ok + "/" + total + " tests réussis.");
  if (ok !== total) process.exit(1);
})();
