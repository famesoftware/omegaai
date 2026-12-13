/* Tests du connecteur Canva -> OMEGA AI (fetch simulé, zéro réseau, zéro clé).
   Usage : node tests/test-canva-connector.js
*/
"use strict";
const assert = require("assert");
const Canva = require("../canva-client.js");
const Bridge = require("../omega-canva-bridge.js");

let passed = 0;
function ok(name, fn) { try { fn(); passed++; console.log("OK  " + name); } catch (e) { console.log("ECHEC " + name + " : " + e.message); process.exitCode = 1; } }

// --- Scopes ---
ok("scopes : paires read+write explicites", () => {
  ["design:content:read", "design:content:write", "design:meta:read", "asset:read", "asset:write", "folder:read", "folder:write", "brandtemplate:meta:read", "brandtemplate:content:read", "profile:read"].forEach(s => assert(Canva.SCOPES.includes(s), "scope manquant : " + s));
});
ok("scopes : asset:write seul ne suffit pas (les deux sont demandés)", () => {
  assert(Canva.SCOPES.includes("asset:read") && Canva.SCOPES.includes("asset:write"));
});

// --- buildAuthUrl ---
ok("buildAuthUrl : URL Canva + PKCE S256 + scopes + client + redirect", () => {
  const r = Canva.buildAuthUrl({ clientId: "OC-TEST", redirectUri: "https://fame-server.thastevefame.workers.dev/api/omega/canva/oauth/callback", codeChallenge: "abc123challenge", state: "etat-test" });
  assert(!r.bloque);
  assert(r.url.startsWith("https://www.canva.com/api/oauth/authorize?"));
  assert(r.url.includes("code_challenge_method=S256"));
  assert(r.url.includes("response_type=code"));
  assert(r.url.includes("client_id=OC-TEST"));
  assert(r.url.includes("state=etat-test"));
  assert(r.url.includes("design%3Acontent%3Aread") || r.url.includes("design:content"));
});
ok("buildAuthUrl : sans clientId -> bloqué canva-no-client-id", () => {
  const r = Canva.buildAuthUrl({ redirectUri: "https://x/", codeChallenge: "c" });
  assert(r.bloque && r.code === "canva-no-client-id");
});
ok("buildAuthUrl : sans codeChallenge -> bloqué", () => {
  const r = Canva.buildAuthUrl({ clientId: "OC", redirectUri: "https://x/" });
  assert(r.bloque && r.code === "canva-no-code-challenge");
});
ok("buildAuthUrl : sans redirectUri -> bloqué", () => {
  const r = Canva.buildAuthUrl({ clientId: "OC", codeChallenge: "c" });
  assert(r.bloque && r.code === "canva-no-redirect-uri");
});

// --- Token ---
ok("exchangeCodeBody : grant authorization_code + code + verifier", () => {
  const r = Canva.exchangeCodeBody({ code: "CODE", codeVerifier: "verifier-43-caracteres-minimum-xxxxxxxxxxxx" });
  assert(!r.bloque && r.url === "https://api.canva.com/rest/v1/oauth/token");
  assert(r.body.grant_type === "authorization_code" && r.body.code === "CODE");
});
ok("exchangeCodeBody : sans code -> bloqué", () => {
  assert(Canva.exchangeCodeBody({ codeVerifier: "v" }).code === "canva-no-code");
});
ok("refreshTokenBody : grant refresh_token", () => {
  const r = Canva.refreshTokenBody({ refreshToken: "RT" });
  assert(!r.bloque && r.body.grant_type === "refresh_token");
});
ok("refreshTokenBody : sans refresh token -> bloqué", () => {
  assert(Canva.refreshTokenBody({}).code === "canva-no-refresh-token");
});

// --- Appels REST sans jeton : bloqués avant tout réseau ---
ok("listDesigns sans jeton -> canva-not-connected", () => {
  assert(Canva.listDesigns(null).code === "canva-not-connected");
});
ok("getMe sans jeton -> canva-not-connected", () => {
  assert(Canva.getMe("").code === "canva-not-connected");
});
ok("createDesign avec jeton -> POST /v1/designs preset post", () => {
  const r = Canva.createDesign("TOKEN", { designType: "preset", designTypeName: "post", title: "Test" });
  assert(!r.bloque && r.method === "POST" && r.url === "https://api.canva.com/rest/v1/designs");
  assert(r.body.design_type.type === "preset" && r.body.design_type.name === "post");
  assert(r.headers.Authorization === "Bearer TOKEN");
});
ok("createDesign custom sans dimensions -> bloqué", () => {
  assert(Canva.createDesign("T", { designType: "custom" }).code === "canva-no-dimensions");
});
ok("createDesign type inconnu -> bloqué", () => {
  assert(Canva.createDesign("T", { designType: "video" }).code === "canva-bad-design-type");
});
ok("getDesign -> GET /v1/designs/{id}", () => {
  const r = Canva.getDesign("T", "DAF123");
  assert(r.url === "https://api.canva.com/rest/v1/designs/DAF123");
});
ok("createExport jpg -> POST exports, format jpg", () => {
  const r = Canva.createExport("T", "DAF123", "jpg");
  assert(!r.bloque && r.url === "https://api.canva.com/rest/v1/designs/DAF123/exports" && r.body.format.type === "jpg");
});
ok("createExport format invalide -> bloqué, 0 appel", () => {
  assert(Canva.createExport("T", "DAF123", "tiff").code === "canva-bad-export-format");
});
ok("createExport mp4 accepté", () => {
  assert(!Canva.createExport("T", "DAF123", "mp4").bloque);
});
ok("createAssetUpload sans source -> bloqué", () => {
  assert(Canva.createAssetUpload("T", { name: "x.jpg" }).code === "canva-no-asset-source");
});
ok("createAutofill sans brand template -> bloqué", () => {
  assert(Canva.createAutofill("T", { data: {} }).code === "canva-no-brand-template");
});

// --- Pont OMEGA AI ---
ok("bridge status non connecté -> connected:false", () => {
  const s = Bridge.status(false);
  assert(s.connected === false);
});
ok("bridge preparerCreation non connecté -> bloqué", () => {
  assert(Bridge.preparerCreation(false, { type: "post" }).code === "canva-not-connected");
});
ok("bridge preparerCreation post connecté -> prêt", () => {
  const r = Bridge.preparerCreation(true, { type: "post", title: "Test OMEGA" });
  assert(!r.bloque && r.designTypeName === "post" && r.title === "Test OMEGA");
});
ok("bridge preparerCreation type inconnu -> bloqué", () => {
  assert(Bridge.preparerCreation(true, { type: "video" }).code === "canva-bad-type");
});
ok("bridge preparerExport mp4 connecté -> prêt", () => {
  assert(!Bridge.preparerExport(true, "DAF123", "mp4").bloque);
});
ok("bridge preparerExport format invalide -> bloqué", () => {
  assert(Bridge.preparerExport(true, "DAF123", "tiff").code === "canva-bad-export-format");
});
ok("bridge limites : chanson et mastering bloqués, 0 appel Canva", () => {
  const l = Bridge.limites();
  assert(l.find(x => x.type === "song").code === "canva-no-music");
  assert(l.find(x => x.type === "master").code === "canva-no-mastering");
});

console.log("\n" + passed + " tests réussis.");
