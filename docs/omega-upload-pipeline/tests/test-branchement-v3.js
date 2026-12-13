/* Tests d'intégration — OMEGA AI, branchement v3.0.0 + pipeline (8 déc. 2026)
   Usage : node docs/omega-upload-pipeline/tests/test-branchement-v3.js
   Sortie 0 si tout passe. Charge les VRAIS modules, dans l'ordre exact
   d'index.html (socle v2.2, puis v3, puis pipeline), et vérifie que le
   conducteur détecte tout et que decideUpload() réel fonctionne avec le
   VRAI manifeste hot-cold d'OMEGA AI. */
"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const WS = path.resolve(__dirname, "../../../..");
const V22 = path.join(WS, "autogestion-omega-16");
const V3 = path.join(WS, "omega-autonomie-v3");
/* Le manifeste servi par OMEGA AI : celui généré pour omega-ai (chantier A/3). */
const manifestPath = path.join(WS, "chantier-a3-chaud-froid/push/omega-ai/assets/hot-cold-manifest.json");
const manifestJson = fs.readFileSync(manifestPath, "utf-8");

global.fetch = async () => ({ ok: true, json: async () => JSON.parse(manifestJson) });
global.OmegaDrive = {
  uploadCompressed: async (f) => ({ ok: true, id: "c1", name: f.name }),
  uploadZip: async (files) => ({ ok: true, id: "z1", name: "omega-fichiers.zip", files: files.map((f) => f.name) }),
  saveText: async (n) => ({ ok: true, id: "t1", name: n })
};

let n = 0;
function ok(cond, msg) { n++; assert.ok(cond, msg); console.log("OK " + n + " — " + msg); }

(async function main() {
  /* Ordre exact d'index.html : socle v2.2, puis v3, puis pipeline. */
  require(path.join(V22, "routeur-v2.js"));
  require(path.join(V22, "file-taches.js"));
  require(path.join(V22, "omega-conducteur.js"));
  require(path.join(V22, "assistants-gratuits.js"));
  require(path.join(V22, "omega-ultra-nano.js"));
  require(path.join(V3, "memoire/omega-memory.js"));
  require(path.join(V3, "auto-analyse/assets/js/omega-auto-analyse.js"));
  require(path.join(V3, "auto-amelioration/assets/js/omega-self-improve.js"));
  require(path.join(V3, "auto-amelioration/assets/js/omega-task-queue.js"));
  require(path.join(V3, "autogestion-v3/assets/js/omega-autogestion-v3.js"));
  require(path.join(WS, "chantier-a3-chaud-froid/assets/js/fame-hot-cold.js"));
  const Pipeline = require("../../../assets/js/omega-upload-pipeline.js");

  ok(typeof globalThis.FameAutogestion === "object", "socle v2.2 chargé : routeur");
  ok(typeof globalThis.OmegaMemory === "object", "v3 chargé : mémoire persistante");
  ok(typeof globalThis.OmegaAutoAnalyse === "object", "v3 chargé : auto-analyse");
  ok(typeof globalThis.OmegaSelfImprove === "object", "v3 chargé : auto-amélioration");
  ok(typeof globalThis.OmegaTaskQueue === "object", "v3 chargé : file de tâches");
  ok(typeof globalThis.OmegaAutogestionV3 === "object", "v3 chargé : conducteur");
  ok(typeof globalThis.FameHotCold === "object", "chaud/froid chargé : FameHotCold");

  const system = globalThis.OmegaAutogestionV3.creerSysteme();
  const dash = system.tableauDeBord();
  ok(dash.niveauAutonomie === 4, "niveau d'autonomie 4 (Autonome), pas 0 : " + dash.niveauNom);
  ok(dash.modulesPresents === dash.modulesTotal, "tous les modules détectés : " + dash.modulesPresents + "/" + dash.modulesTotal);
  ok(dash.drive.compte === "famesoftwaresupport@gmail.com" && dash.drive.totalGo === 100, "tableau de bord : Drive Kit2 100 Go");
  ok(Array.isArray(dash.sitesAssistants) && dash.sitesAssistants.length === 16, "16 sites assistants");
  ok(typeof system.planifierQuotidien === "function" && system.planifierQuotidien().plan.length === 4, "plan quotidien : 4 tâches (00:00, 09:00, continu x2)");

  /* Pipeline réel : decideUpload() avec le vrai FameHotCold. */
  ok(Pipeline.isInstalled() === true, "pipeline branché automatiquement");
  const wav = new Blob([new Uint8Array(100)], { type: "audio/wav" }); wav.name = "prise.wav";
  const d = await Pipeline.decide(wav);
  ok(d.decision === "cold-drive", "decide réel : WAV -> cold-drive");
  const jpg = new Blob([new Uint8Array(50)], { type: "image/jpeg" }); jpg.name = "photo.jpg";
  const d2 = await Pipeline.decide(jpg);
  ok(d2.decision === "upload-hot", "decide réel : nouveau JPG -> upload-hot");
  const r = await Pipeline.upload(wav, {});
  ok(r.ok === true && r.decision === "cold-drive", "upload réel : fichier froid regroupé en ZIP");

  console.log("\n" + n + "/" + n + " tests OK — branchement v3.0.0 + pipeline OMEGA AI");
})().catch((e) => { console.error("ÉCHEC :", e && e.stack || e); process.exit(1); });
