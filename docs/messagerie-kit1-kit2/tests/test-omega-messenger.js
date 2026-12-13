/* Tests Messager OMEGA AI Kit1 <-> Kit2 v1.0.0 — Node, sans navigateur.
   Lancer : node docs/messagerie-kit1-kit2/tests/test-omega-messenger.js
   Couvre : création (Kit2 seulement), anti-simulation Kit1, statuts,
   réponses, escalade 48 h, pièces jointes (original jamais stocké),
   export Drive, fusion dépôt. */
"use strict";

var M = require("../../../assets/js/omega-messenger.js");

var passed = 0, failed = 0;
function ok(cond, name) {
  if (cond) { passed++; console.log("OK  " + name); }
  else { failed++; console.log("FAIL " + name); }
}
function eq(a, b, name) { ok(a === b, name + " (attendu " + JSON.stringify(b) + ", obtenu " + JSON.stringify(a) + ")"); }

// FileReader simulé (navigateur absent en Node) pour prepareAttachment.
global.FileReader = function () {};
global.FileReader.prototype.readAsDataURL = function (blob) {
  var self = this;
  blob.arrayBuffer().then(function (buf) {
    self.result = "data:application/octet-stream;base64," + Buffer.from(buf).toString("base64");
    if (self.onload) self.onload();
  });
};

async function main() {
  M._test.reset();
  eq(M.version, "1.0.0", "version 1.0.0");
  eq(M.driveAccount, "famesoftwaresupport@gmail.com", "compte Drive OMEGA AI");
  eq(M.localSender, "Kit2", "expéditeur local = Kit2");
  eq(M.escalationHours, 48, "escalade 48 h");

  // 1. Création locale : expéditeur imposé Kit2, même si on demande Kit1.
  var m1 = M.createMessage({ from: "Kit1", subject: "Test Kit2", body: "Bonjour Kit1" });
  ok(!!m1, "création message local");
  eq(m1.from, "Kit2", "ANTI-SIMULATION : createMessage force Kit2 même si from=Kit1 demandé");
  eq(M.list("Kit1").length, 0, "aucun message Kit1 créable localement");
  eq(M.list().length, 1, "1 message en boîte");

  // 2. Message invalide rejeté.
  ok(M.createMessage({ subject: "", body: "x" }) === null, "sujet vide rejeté");
  ok(M.createMessage({ subject: "x", body: "" }) === null, "corps vide rejeté");

  // 3. Statuts lu / en cours / fait.
  eq(M.setStatus(m1.id, "en cours"), true, "statut en cours");
  eq(M.list("en-cours").length, 1, "filtre en cours");
  eq(M.setStatus(m1.id, "bidon"), false, "statut invalide rejeté");
  eq(M.setStatus(m1.id, "fait"), true, "statut fait");
  eq(M.list("faites").length, 1, "filtre faites");

  // 4. Fusion dépôt : seul un message RÉEL du fichier est accepté.
  var r = M.mergeRemote({ messages: [
    { id: "msg-kit1-001", from: "Kit1", subject: "Serveur livré", body: "Refresh livré.", date: "2026-12-08T20:00:00Z", status: "lu" },
    { id: "msg-kit1-bad", from: "Kit1", subject: "Sans corps", date: "2026-12-08T20:00:00Z" },
    { id: "msg-kit1-bad2", from: "Kit3", subject: "Intrus", body: "x", date: "2026-12-08T20:00:00Z" }
  ]});
  eq(r.added, 1, "fusion dépôt : 1 message Kit1 réel ajouté");
  eq(r.rejected, 2, "fusion dépôt : 2 entrées invalides rejetées");
  eq(M.list("Kit1").length, 1, "1 message Kit1 en boîte, venu du dépôt uniquement");
  eq(M.unreadCount(), 1, "1 non-lu Kit1");
  var kit1 = M.list("Kit1")[0];
  eq(kit1.source, "reel", "message Kit1 marqué source réelle");
  eq(kit1.to, "Kit2", "destinataire Kit1 -> Kit2");

  // 5. Réponse : crée un message Kit2 lié, original passé à fait.
  var rep = M.replyTo(kit1.id, "Reçu, je vérifie.");
  ok(!!rep, "réponse créée");
  eq(rep.from, "Kit2", "réponse expéditeur Kit2");
  eq(rep.inReplyTo, kit1.id, "réponse liée à l'original");
  eq(M.list("Kit1")[0].status, "fait", "original passé à fait après réponse");

  // 6. Fusion : le statut local « fait » est conservé (le dépôt ne rouvre pas).
  var r2 = M.mergeRemote({ messages: [
    { id: "msg-kit1-001", from: "Kit1", subject: "Serveur livré", body: "Refresh livré.", date: "2026-12-08T20:00:00Z", status: "lu" }
  ]});
  eq(r2.updated, 1, "fusion : message existant mis à jour");
  eq(M.list("Kit1")[0].status, "fait", "statut local fait conservé face au dépôt");

  // 7. Escalade 48 h : sans réponse + vieux + non fait => escalade.
  M._test.reset();
  var vieux = M.createMessage({ subject: "Vieux", body: "Sans réponse", date: new Date(Date.now() - 49 * 3600 * 1000).toISOString() });
  var esc = M.checkEscalations();
  eq(esc.length, 1, "message 49 h sans réponse escaladé");
  eq(M.escalations().length, 1, "filtre escalades");
  var recent = M.createMessage({ subject: "Récent", body: "OK", date: new Date().toISOString() });
  eq(M.checkEscalations().length, 0, "message récent non escaladé");
  M.replyTo(vieux.id, "Réponse tardive");
  eq(M.escalations().length, 0, "escalade levée après réponse (fait)");
  void recent;

  // 8. Pièces jointes : l'original n'est jamais stocké.
  var norm = M.normalizeMessage({
    id: "x", from: "Kit1", subject: "PJ", body: "voir PJ",
    date: "2026-12-08T20:00:00Z", status: "lu",
    attachments: [{ name: "doc.pdf", type: "application/pdf", originalSize: 5000000,
      compressedSize: 400000, zipName: "doc.zip", storedOriginal: true,
      dataCompressedBase64: "AAAA", originalData: "SECRET-ORIGINAL" }]
  });
  eq(norm.attachments[0].storedOriginal, false, "PJ normalisée : storedOriginal=false");
  ok(!("originalData" in norm.attachments[0]), "PJ normalisée : aucune donnée originale conservée");
  eq(norm.attachments[0].dataCompressedBase64, "AAAA", "PJ normalisée : données COMPRESSÉES conservées (base64)");
  var blob = new Blob(["hello messager"], { type: "text/plain" });
  blob.name = "note.txt";
  var att = await M.prepareAttachment(blob);
  eq(att.storedOriginal, false, "prepareAttachment : storedOriginal=false");
  eq(att.originalSize, 14, "prepareAttachment : taille originale analysée");
  ok(typeof att.dataCompressedBase64 === "string" && att.dataCompressedBase64.length > 0,
    "prepareAttachment : seules données compressées conservées (base64)");
  ok(!("originalData" in att), "prepareAttachment : aucune clé originalData");

  // 9. Export Drive.
  var exp = M.buildExport();
  eq(exp.driveAccount, "famesoftwaresupport@gmail.com", "export : compte Drive");
  ok(Array.isArray(exp.messages), "export : messages[]");
  var commit = JSON.parse(M.exportForCommit());
  ok(commit.messages.length === M.list().length, "export commit : tous les messages");
  ok(commit._protocole.indexOf("ne jamais inventer") !== -1 || commit._protocole.indexOf("JAMAIS") !== -1,
    "export commit : protocole anti-simulation inclus");

  // 10. syncFromRemote avec fetch simulé.
  M._test.reset();
  var sync = await M.syncFromRemote(function () {
    return Promise.resolve({ ok: true, json: function () {
      return Promise.resolve({ messages: [
        { id: "msg-kit1-sync", from: "Kit1", subject: "Sync", body: "Via fetch.", date: "2026-12-08T21:00:00Z", status: "lu" }
      ]});
    }});
  });
  eq(sync.added, 1, "syncFromRemote : 1 message Kit1 réel relevé");
  eq(M.list("Kit1").length, 1, "sync : boîte mise à jour");

  console.log("\n" + passed + " OK, " + failed + " FAIL");
  process.exit(failed ? 1 : 0);
}

main().catch(function (e) { console.error("ERREUR TEST", e); process.exit(1); });
