/* Tests — Autogestion OMEGA AI v3.0.0, conducteur d'intégration (8 déc. 2026)
   Usage : node tests/test-autogestion-v3.js — sortie 0 si tout passe.
   Les modules v3 (mémoire, auto-analyse, auto-amélioration, file v3) sont
   simulés ici : les lots parallèles les livrent séparément ; le conducteur
   ne doit jamais exiger leur présence pour charger, seulement signaler
   honnêtement leur absence. Le socle v2.2 est réel (routeur, file, conducteur). */
"use strict";
const assert = require("assert");
const path = require("path");
const V3 = require("../assets/js/omega-autogestion-v3.js");
const routeur = require("../../../autogestion-omega-16/routeur-v2.js");
const FileTaches = require("../../../autogestion-omega-16/file-taches.js");
const Conducteur = require("../../../autogestion-omega-16/omega-conducteur.js");
const Assistants = require("../../../autogestion-omega-16/assistants-gratuits.js");
const UltraNano = require("../../../autogestion-omega-16/omega-ultra-nano.js");

let n = 0;
function ok(cond, msg) { n++; assert.ok(cond, msg); console.log("OK " + n + " — " + msg); }

/* Mocks des 4 modules v3 (contrats attendus des lots parallèles). */
const memoireStock = {};
const memoireMock = {
  VERSION: "1.0.0",
  enregistrer: (cle, valeur) => { memoireStock[cle] = valeur; return { ok: true, cle, persistant: true }; },
  lire: (cle) => (cle in memoireStock ? { ok: true, cle, valeur: memoireStock[cle] } : { ok: false, raison: "clé inconnue" })
};
const autoAnalyseMock = {
  VERSION: "1.0.0",
  analyser: (donnees) => ({ ok: true, sites: Array.isArray(donnees) ? donnees.length : 0, resume: "analyse simulée" })
};
const selfImproveMock = {
  VERSION: "1.0.0",
  ameliorer: () => ({ ok: true, changements: ["suggestion simulée"] })
};
const taskQueueMock = {
  VERSION: "1.0.0",
  creerFile: () => FileTaches.creerFile()
};
const driveMock = { usageOctets: () => 3480000000 };

/* 1. Constantes : version, Drive 100 Go, compte, dossier, 16 sites. */
ok(V3.VERSION === "1.0.0", "constantes : VERSION 1.0.0");
ok(V3.DRIVE_TOTAL_OCTETS === 107374182400, "constantes : Drive 100 Go = 107374182400 octets");
ok(V3.DRIVE_COMPTE === "famesoftwaresupport@gmail.com", "constantes : Drive famesoftwaresupport@gmail.com");
ok(V3.DRIVE_DOSSIER === "OMEGA AI", "constantes : dossier Drive « OMEGA AI »");
ok(V3.SITES_16.length === 16 && V3.SITES_16.includes("omega-ai") && V3.SITES_16.includes("xchange"),
  "constantes : 16 sites assistants, OMEGA AI et XchanGe présents");
ok(V3.MODULES_V3.length === 4, "constantes : 4 modules v3 attendus");
ok(V3.NIVEAUX.length === 5, "constantes : 5 niveaux d'autonomie (0 à 4)");

/* 2. Quota Drive : calcul pur, jamais inventé. */
let q = V3.driveQuota(null);
ok(q.etat === "inconnu" && q.utiliseOctets === null && q.libreOctets === null,
  "driveQuota : usage inconnu sans chiffre (jamais inventé)");
q = V3.driveQuota(3480000000);
ok(q.etat === "mesure" && q.libreOctets === 107374182400 - 3480000000,
  "driveQuota : libre = total - utilisé");
ok(Math.abs(q.pourcentageUtilise - 3.24) < 0.01 && Math.abs(q.utiliseGo - 3.24) < 0.01,
  "driveQuota : ~3,24 Go utilisés = 3,24 %");
ok(V3.driveQuota(-1).etat === "invalide", "driveQuota : usage négatif invalide");
ok(V3.driveQuota(107374182401).etat === "invalide", "driveQuota : usage > 100 Go invalide");
ok(V3.driveQuota("3 Go").etat === "invalide", "driveQuota : usage non numérique invalide");
q = V3.driveQuota(0);
ok(q.etat === "mesure" && q.libreGo === 100 && q.pourcentageUtilise === 0,
  "driveQuota : 0 octet utilisé = 100 Go libres");
q = V3.driveQuota(107374182400);
ok(q.libreOctets === 0 && q.pourcentageUtilise === 100, "driveQuota : Drive plein = 0 libre");

/* 3. Niveau d'autonomie : 0 sans v2.2, 1 avec v2.2 seule, 4 avec les 4 modules v3. */
ok(V3.niveauAutonomie({}) === 0, "niveau : 0 sans aucun module");
ok(V3.niveauAutonomie({ routeur, file: FileTaches }) === 1, "niveau : 1 avec v2.2 seule");
ok(V3.niveauAutonomie({ routeur, file: FileTaches, memoire: memoireMock }) === 2,
  "niveau : 2 avec mémoire");
ok(V3.niveauAutonomie({ routeur, file: FileTaches, memoire: memoireMock, autoAnalyse: autoAnalyseMock }) === 3,
  "niveau : 3 avec auto-analyse");
ok(V3.niveauAutonomie({ routeur, file: FileTaches, memoire: memoireMock, autoAnalyse: autoAnalyseMock, selfImprove: selfImproveMock }) === 4,
  "niveau : 4 avec auto-amélioration (autonomie complète locale)");
ok(V3.niveauAutonomie({ routeur }) === 0, "niveau : 0 avec routeur seul (file manquante)");

/* 4. Système v2.2 seule : niveau 1, modules v3 signalés absents, pas de crash. */
const sys22 = V3.creerSysteme({ routeur, file: FileTaches, conducteur: Conducteur });
ok(sys22.niveauAutonomie() === 1, "système v2.2 : niveau 1");
ok(sys22.niveauNom().startsWith("Assistée"), "système v2.2 : nom du niveau Assistée");
const st22 = sys22.statutModules();
ok(st22.length === 10, "statutModules : 10 lignes (5 v2.2 + 4 v3 + Drive)");
ok(st22.filter(m => m.present).length === 3, "statutModules v2.2 : 3 présents (routeur, file, conducteur)");
ok(st22.find(m => m.id === "memoire").present === false, "statutModules v2.2 : mémoire absente, signalée");
ok(st22.find(m => m.id === "autoAnalyse").fichier === "omega-auto-analyse.js",
  "statutModules : fichier auto-analyse nommé");

/* 5. Tableau de bord v2.2 : Drive inconnu, file vide, dernières analyses nulles. */
const dash22 = sys22.tableauDeBord();
ok(dash22.niveauAutonomie === 1, "dashboard v2.2 : niveau 1");
ok(dash22.drive.etat === "inconnu", "dashboard v2.2 : Drive inconnu (jamais inventé)");
ok(dash22.file.total === 0 && dash22.file.etat === "ok", "dashboard v2.2 : file vide, état ok");
ok(dash22.derniereAnalyse === null && dash22.derniereAmelioration === null,
  "dashboard v2.2 : aucune analyse ni amélioration enregistrée");
ok(dash22.limitesConnues.length === 3, "dashboard : 3 limites connues listées");

/* 6. Demandes : veto absolu, routage v2.2, demande vide. */
let r = sys22.demander("Je veux retirer mes fonds NDAX");
ok(r.statut === "veto", "demander : veto retraits NDAX");
r = sys22.demander("Active le kill switch");
ok(r.statut === "veto", "demander : veto kill switch");
r = sys22.demander("   ");
ok(r.statut === "a-qualifier", "demander : texte vide à qualifier");
r = sys22.demander("Fais une recherche en ligne sur Trois-Rivières");
ok(r.statut !== "veto" && r.tache && r.tache.site === "bunkers-os-zeta",
  "demander : recherche routée vers Bunkers OS Zeta (v2.2)");
ok(sys22.tableauDeBord().file.total >= 1, "dashboard : file mise à jour après une demande");

/* 7. Sans conducteur v2.2 : refus honnête, pas de routage inventé. */
const sysVide = V3.creerSysteme({});
r = sysVide.demander("Crée une image");
ok(r.statut === "bloque" && /absent/.test(r.reponse), "demander sans v2.2 : bloqué, raison donnée");
r = sysVide.demander("Retire mes fonds NDAX");
ok(r.statut === "veto", "demander sans v2.2 : veto toujours appliqué");
ok(sysVide.tableauDeBord().file.etat.includes("absent"), "dashboard sans file : état absent signalé");

/* 8. Auto-analyse sans module v3 : mise en file, pas d'analyse inventée. */
const sys22b = V3.creerSysteme({ routeur, file: FileTaches, conducteur: Conducteur });
r = sys22b.analyserQuotidien([]);
ok(r.ok === false && r.statut === "en-attente" && r.tache, "auto-analyse sans module : mise en file");
ok(sys22b.tableauDeBord().derniereAnalyse === null, "auto-analyse sans module : dernière analyse toujours nulle");
ok(sys22b.ameliorer().statut === "bloque", "auto-amélioration sans module : bloquée, rien modifié");
ok(sys22b.memoriser("k", "v").statut === "bloque", "mémoire sans module : non persistée, signalé");
ok(sys22b.rappeler("k").statut === "bloque", "mémoire sans module : lecture bloquée, signalée");

/* 9. Système complet (4 mocks v3) : niveau 4, analyse + mémoire + amélioration. */
const sysFull = V3.creerSysteme({ routeur, file: FileTaches, conducteur: Conducteur,
  assistants: Assistants, ultraNano: UltraNano,
  memoire: memoireMock, autoAnalyse: autoAnalyseMock, selfImprove: selfImproveMock,
  taskQueue: taskQueueMock, drive: driveMock });
ok(sysFull.niveauAutonomie() === 4, "système complet : niveau 4");
ok(sysFull.tableauDeBord().modulesPresents === 10, "système complet : 10/10 modules présents");
const dashFull = sysFull.tableauDeBord();
ok(dashFull.drive.etat === "mesure" && Math.abs(dashFull.drive.utiliseGo - 3.24) < 0.01,
  "dashboard complet : usage Drive mesuré via adaptateur (3,24 Go)");
r = sysFull.analyserQuotidien(new Array(16).fill({}));
ok(r.ok === true, "auto-analyse avec module : ok");
ok(sysFull.tableauDeBord().derniereAnalyse && sysFull.tableauDeBord().derniereAnalyse.sites === 16,
  "auto-analyse avec module : dernière analyse enregistrée (16 sites)");
r = sysFull.ameliorer({});
ok(r.ok === true, "auto-amélioration avec module : ok");
ok(sysFull.tableauDeBord().derniereAmelioration !== null, "auto-amélioration : dernière amélioration enregistrée");
ok(sysFull.memoriser("test", "42").ok === true, "mémoire avec module : enregistrée");
ok(sysFull.rappeler("test").valeur === "42", "mémoire avec module : relue");

/* 10. Balayage quotidien et plan : délégués au v2.2, cron signalé côté serveur. */
const bal = sys22.balayageQuotidien();
ok(Array.isArray(bal.tachesCreees) && bal.tachesCreees.length === 17,
  "balayage quotidien : 16 sites + Ultra-Nano = 17 tâches");
const plan = sysFull.planifierQuotidien();
ok(plan.plan.length === 4 && plan.cronServeurRequis === true,
  "plan quotidien : 4 entrées, cron serveur requis signalé");
ok(plan.plan[0].heure === "00:00" && plan.plan[1].heure === "09:00",
  "plan quotidien : analyse à minuit, balayage à 09 h");

/* 11. Aucun secret dans le module : pas de clé, token, mot de passe, client_secret. */
const fs = require("fs");
const src = fs.readFileSync(path.join(__dirname, "../assets/js/omega-autogestion-v3.js"), "utf8");
ok(!/client_secret|api[_-]?key|password|mot de passe|token\s*=\s*["'][A-Za-z0-9]/.test(src),
  "module : aucun secret en dur (clé, token, mot de passe)");
ok(src.includes("drive.file"), "module : portée Drive limitée à drive.file");

console.log("\n" + n + "/" + n + " tests passés — autogestion v3.0.0");
