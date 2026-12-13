/* Tests — OMEGA AI, pipeline d'envoi v1.0.0 (8 déc. 2026)
   Usage : node docs/omega-upload-pipeline/tests/test-omega-upload-pipeline.js
   Sortie 0 si tout passe. Les modules réels (FameHotCold, OmegaDrive,
   fetch) sont simulés ici : on vérifie le BRANCHEMENT — decideUpload()
   avant chaque envoi, jamais de faux « reuse », jamais d'envoi bloqué
   par la décision. */
"use strict";
const assert = require("assert");

/* --- Stubs --- */
const MANIFEST = {
  hot: [{ path: "assets/img/canon.jpg", sha: "sha-reuse", size: 1000, url: "https://thefamecorporation.github.io/omega-ai/assets/img/canon.jpg" }],
  cold: [], duplicates: []
};
global.fetch = async () => ({ ok: true, json: async () => MANIFEST });

global.FameHotCold = {
  Registry: function (m) {
    this.bySha = {};
    (m.hot || []).forEach(function (e) { if (e.sha) this.bySha[e.sha] = e; }, this);
    this.findBySha = function (sha) { return this.bySha[String(sha || "").toLowerCase()] || null; };
  },
  sha1Hex: async (bytes) => "SHA-" + bytes.length,
  decideUpload: function (file, registry) {
    const name = (file.name || "").toLowerCase();
    if (/\.(wav|flac|psd|zip|bak)$/.test(name)) return { decision: "cold-drive", reason: "froid" };
    if (registry && file.sha1) {
      const hit = registry.findBySha(file.sha1);
      if (hit) return { decision: "reuse", url: hit.url, reason: "déjà en ligne" };
    }
    return { decision: "upload-hot", reason: "nouveau contenu chaud" };
  }
};

/* Fichiers de test : Blob avec nom + taille. Le SHA simulé dépend de
   la taille : 1000 octets -> SHA-REUSE (déjà en ligne). */
function makeFile(name, size, type) {
  const buf = new Uint8Array(size);
  if (size === 1000) buf[0] = 1; /* marqueur : contenu « déjà en ligne » */
  const blob = new Blob([buf], { type: type || "application/octet-stream" });
  blob.name = name;
  return blob;
}
/* Le stub sha1Hex ci-dessus renvoie SHA-<taille> ; on l'adapte ici pour
   que la taille 1000 donne SHA-REUSE. */
global.FameHotCold.sha1Hex = async (bytes) => (bytes.length === 1000 ? "sha-reuse" : "sha-new-" + bytes.length);

const calls = { compressed: 0, zip: 0, saveText: 0, rawUpload: 0 };
global.OmegaDrive = {
  uploadCompressed: async (file) => { calls.compressed++; return { ok: true, id: "c" + calls.compressed, name: file.name }; },
  uploadZip: async (files) => { calls.zip++; return { ok: true, id: "z" + calls.zip, name: "omega-fichiers.zip", files: files.map((f) => f.name) }; },
  saveText: async (name) => { calls.saveText++; return { ok: true, id: "t" + calls.saveText, name: name }; }
};

const Pipeline = require("../../../assets/js/omega-upload-pipeline.js");

let n = 0;
function ok(cond, msg) { n++; assert.ok(cond, msg); console.log("OK " + n + " — " + msg); }

(async function main() {
  ok(Pipeline.VERSION === "1.0.0", "version 1.0.0");
  ok(Pipeline.DRIVE_ACCOUNT === "famesoftwaresupport@gmail.com", "compte Drive Kit2, 100 Go");
  ok(Pipeline.DRIVE_TOTAL_OCTETS === 107374182400, "quota 100 Go = 107374182400 octets");
  ok(Pipeline.isInstalled() === true, "branchement automatique au chargement (OmegaDrive enveloppé)");

  /* 1. decide() — reuse, froid, chaud */
  let d = await Pipeline.decide(makeFile("canon.jpg", 1000, "image/jpeg"));
  ok(d.decision === "reuse" && d.url === MANIFEST.hot[0].url, "decide : contenu déjà en ligne -> reuse, URL canonique");
  d = await Pipeline.decide(makeFile("prise.wav", 5000, "audio/wav"));
  ok(d.decision === "cold-drive", "decide : WAV -> cold-drive");
  d = await Pipeline.decide(makeFile("nouveau.jpg", 2000, "image/jpeg"));
  ok(d.decision === "upload-hot", "decide : nouveau JPG -> upload-hot");

  /* 2. decide() sans manifeste (fetch en échec) : jamais de faux reuse */
  Pipeline.resetRegistryCache();
  const realFetch = global.fetch;
  global.fetch = async () => { throw new Error("hors-ligne"); };
  d = await Pipeline.decide(makeFile("canon.jpg", 1000, "image/jpeg"));
  ok(d.decision === "upload-hot", "decide sans manifeste : pas de faux reuse, décision par classification");
  global.fetch = realFetch;
  Pipeline.resetRegistryCache();

  /* 3. decide() sans FameHotCold : l'envoi n'est jamais bloqué */
  const realHC = global.FameHotCold;
  delete global.FameHotCold;
  d = await Pipeline.decide(makeFile("x.jpg", 10));
  ok(d.decision === "upload-hot" && d.reason === "hot-cold-absent", "decide sans FameHotCold : upload-hot, raison hot-cold-absent");
  global.FameHotCold = realHC;

  /* 4. upload() — reuse court-circuite (0 octet envoyé) */
  const before = { ...calls };
  let r = await Pipeline.upload(makeFile("canon.jpg", 1000, "image/jpeg"), {});
  ok(r.ok === true && r.reused === true && r.url === MANIFEST.hot[0].url, "upload reuse : ok, reused, URL canonique");
  ok(calls.compressed === before.compressed && calls.zip === before.zip, "upload reuse : aucun appel Drive");

  /* 5. upload() — froid -> ZIP, chaud -> compressé */
  r = await Pipeline.upload(makeFile("prise.wav", 5000, "audio/wav"), {});
  ok(r.ok === true && r.decision === "cold-drive" && calls.zip === before.zip + 1, "upload froid : regroupé en ZIP");
  r = await Pipeline.upload(makeFile("nouveau.jpg", 2000, "image/jpeg"), {});
  ok(r.ok === true && r.decision === "upload-hot" && calls.compressed === before.compressed + 1, "upload chaud : version compressée");

  /* 6. uploadMany() — réutilisés retirés du ZIP */
  const z0 = calls.zip;
  r = await Pipeline.uploadMany([makeFile("canon.jpg", 1000), makeFile("a.jpg", 2000), makeFile("b.jpg", 3000)], {});
  ok(r.ok === true && r.reused && r.reused.length === 1 && r.reused[0].name === "canon.jpg", "uploadMany : 1 réutilisé signalé");
  ok(calls.zip === z0 + 1 && r.files.length === 2, "uploadMany : ZIP avec seulement les 2 nouveaux fichiers");
  r = await Pipeline.uploadMany([makeFile("canon.jpg", 1000)], {});
  ok(r.ok === true && r.decision === "reuse" && calls.zip === z0 + 1, "uploadMany tout réutilisé : aucun ZIP envoyé");

  /* 7. Méthodes enveloppées : tout envoi Drive passe par decide() */
  const c0 = calls.compressed;
  r = await global.OmegaDrive.uploadCompressed(makeFile("canon.jpg", 1000, "image/jpeg"), {});
  ok(r.reused === true && calls.compressed === c0, "uploadCompressed enveloppé : reuse court-circuite");
  const z1 = calls.zip;
  r = await global.OmegaDrive.uploadZip([makeFile("canon.jpg", 1000), makeFile("neuf.jpg", 2000)], {});
  ok(r.reused && r.reused.length === 1 && calls.zip === z1 + 1 && r.files.length === 1, "uploadZip enveloppé : réutilisé filtré avant le ZIP");
  const t0 = calls.saveText;
  r = await global.OmegaDrive.saveText("export.txt", "bonjour", "text/plain", {});
  ok(r.ok === true && calls.saveText === t0 + 1, "saveText enveloppé : décision consultée, envoi inchangé ensuite");

  /* 8. install() idempotent + uninstall() restaure */
  const inst = Pipeline.install();
  ok(inst.ok === true && inst.raison === "deja-branche", "install idempotent : déjà branché");
  const un = Pipeline.uninstall();
  ok(un.ok === true && Pipeline.isInstalled() === false, "uninstall : branchement retiré");
  const c1 = calls.compressed;
  await global.OmegaDrive.uploadCompressed(makeFile("canon.jpg", 1000), {});
  ok(calls.compressed === c1 + 1, "après uninstall : uploadCompressed d'origine, sans décision");
  const re = Pipeline.install();
  ok(re.ok === true && re.raison === "branche", "ré-installation possible");

  /* 9. upload() sans OmegaDrive : refus honnête, jamais de crash */
  Pipeline.uninstall();
  const savedDrive = global.OmegaDrive;
  delete global.OmegaDrive;
  r = await Pipeline.upload(makeFile("x.jpg", 10), {});
  ok(r.ok === false && r.reason === "drive-non-disponible", "upload sans OmegaDrive : drive-non-disponible");
  global.OmegaDrive = savedDrive;
  Pipeline.install();

  console.log("\n" + n + "/" + n + " tests OK — pipeline d'envoi OMEGA AI v1.0.0");
})().catch((e) => { console.error("ÉCHEC :", e && e.message); process.exit(1); });
