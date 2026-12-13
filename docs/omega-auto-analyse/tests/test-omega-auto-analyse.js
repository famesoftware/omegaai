/* Tests omega-auto-analyse.js v1.0.0 — node, sans dépendance.
   Usage : node tests/test-omega-auto-analyse.js
   Le module est chargé depuis ../assets/js/omega-auto-analyse.js
   (disposition locale : tests/ voisin de assets/), ou depuis
   ../../../assets/js/omega-auto-analyse.js (disposition dépôt :
   tests sous docs/omega-auto-analyse/tests/). */
'use strict';
var M;
try { M = require('../assets/js/omega-auto-analyse.js'); }
catch (e) { M = require('../../../assets/js/omega-auto-analyse.js'); }
var ok = 0, ko = 0;
function t(nom, cond) {
  if (cond) { ok++; } else { ko++; console.log('ÉCHEC : ' + nom); }
}
function fauxStore(donnees) {
  var d = donnees || {};
  return { getItem: function (k) { return (k in d) ? d[k] : null; },
    setItem: function (k, v) { d[k] = String(v); }, _d: d };
}

/* --- Registre des 16 sites ------------------------------------------ */
t('version 1.0.0', M.VERSION === '1.0.0');
t('16 sites', M.SITES_16.length === 16);
t('slugs uniques', new Set(M.SITES_16.map(function (s) { return s.slug; })).size === 16);
t('urls uniques', new Set(M.SITES_16.map(function (s) { return s.url; })).size === 16);
t('toutes les urls https github.io', M.SITES_16.every(function (s) {
  return /^https:\/\/[a-z0-9-]+\.github\.io\//.test(s.url); }));
t('5 portails artistes', M.SITES_16.filter(function (s) { return s.categorie === 'artiste'; }).length === 5);
t('7 applications', M.SITES_16.filter(function (s) { return s.categorie === 'application'; }).length === 7);
t('4 portails groupe', M.SITES_16.filter(function (s) { return s.categorie === 'portail'; }).length === 4);
t('slugs artistes sans trait d union', ['famestyle', 'chikas', 'elpadredelacornus', 'kingcognacbear', 'ftn']
  .every(function (slug) { return M.SITES_16.some(function (s) { return s.slug === slug; }); }));
t('omega-ai present', M.SITES_16.some(function (s) { return s.slug === 'omega-ai'; }));
t('xchange present', M.SITES_16.some(function (s) { return s.slug === 'xchange'; }));
t('stevefame sur r3rproduction', M.SITES_16.filter(function (s) { return s.slug === 'stevefame'; })[0].url === 'https://r3rproduction.github.io/stevefame/');
t('drive compte designe', M.DRIVE_ACCOUNT === 'famesoftwaresupport@gmail.com');
t('drive dossier OMEGA AI', M.DRIVE_FOLDER === 'OMEGA AI');
t('intervalle 24 h', M.INTERVALLE_MS === 24 * 3600 * 1000);

/* --- Dates Toronto ---------------------------------------------------- */
var d1 = new Date(Date.UTC(2026, 11, 8, 20, 47, 0)); /* 8 déc. 15:47 EST */
t('jourISO hiver = 2026-12-08', M.jourISO(d1) === '2026-12-08');
t('minuit hiver = 9 dec 05:00 UTC', M.prochaineMinuitToronto(d1).getTime() === Date.UTC(2026, 11, 9, 5, 0, 0));
t('ms jusqu a minuit hiver', M.msJusquaMinuitToronto(d1) === (8 * 3600 + 13 * 60) * 1000);
var d2 = new Date(Date.UTC(2026, 6, 8, 20, 47, 0)); /* été, EDT */
t('minuit ete = 9 juillet 04:00 UTC', M.prochaineMinuitToronto(d2).getTime() === Date.UTC(2026, 6, 9, 4, 0, 0));
t('jour precedent 2026-12-08 -> 2026-12-07', M.jourPrecedentISO('2026-12-08') === '2026-12-07');
t('jour precedent 2027-01-01 -> 2026-12-31', M.jourPrecedentISO('2027-01-01') === '2026-12-31');
t('jour precedent invalide -> null', M.jourPrecedentISO('nimporte') === null);

/* --- Noms de fichiers ------------------------------------------------- */
var noms = M.nomsFichiers('2026-12-08');
t('chemin md analyses/2026-12-08.md', noms.cheminMd === 'analyses/2026-12-08.md');
t('chemin json analyses/2026-12-08.json', noms.cheminJson === 'analyses/2026-12-08.json');
t('chemin zip analyses/2026-12-08.zip', noms.cheminZip === 'analyses/2026-12-08.zip');
t('nom md envoye avec prefixe', noms.nomMd === 'analyses-2026-12-08.md');
t('nom zip envoye avec prefixe', noms.nomZip === 'analyses-2026-12-08.zip');

/* --- Empreinte + taille ----------------------------------------------- */
t('hash stable', M.hashTexte('abc') === M.hashTexte('abc'));
t('hash differente si texte different', M.hashTexte('abc') !== M.hashTexte('abd'));
t('hash vide definie', M.hashTexte('') === M.hashTexte(null) && M.hashTexte('').length === 8);
t('taille ascii', M.tailleOctets('abc') === 3);
t('taille utf-8 (é = 2 o)', M.tailleOctets('é') === 2);

/* --- Liens ------------------------------------------------------------ */
var html = '<a href="/chikas/">C</a><a href="https://example.com/x">E</a>' +
  '<a href="#">vide</a><a href="">vide2</a><a href="javascript:void(0)">js</a>' +
  '<a href="/chikas/">C encore</a><a href="mailto:a@b.c">mail</a>';
var liens = M.extraireLiens(html);
t('7 liens extraits', liens.length === 7);
t('suspect #', M.estSuspect('#'));
t('suspect vide', M.estSuspect(''));
t('suspect javascript:', M.estSuspect('javascript:void(0)'));
t('non suspect /chikas/', !M.estSuspect('/chikas/'));
t('non suspect mailto', !M.estSuspect('mailto:a@b.c'));
t('externe example.com', M.estExterne('https://example.com/x', 'https://r3rproduction.github.io/chikas/'));
t('interne meme origine', !M.estExterne('https://r3rproduction.github.io/chikas/', 'https://r3rproduction.github.io/chikas/'));
t('relatif non externe', !M.estExterne('/chikas/', 'https://r3rproduction.github.io/chikas/'));
var al = M.analyserLiens(liens, 'https://r3rproduction.github.io/chikas/');
t('analyse liens total 7', al.total === 7);
t('analyse liens uniques 6', al.uniques === 6);
t('analyse liens 1 doublon /chikas/ x2', al.nbDoublons === 1 && al.doublons[0].href === '/chikas/' && al.doublons[0].occurrences === 2);
t('analyse liens 3 suspects', al.nbSuspects === 3);
t('analyse liens 1 externe', al.externes === 1);

/* --- Analyse d'un site ----------------------------------------------- */
var site = M.SITES_16[0];
var res = M.analyserSite(site, { statut: 200, html: html, dureeMs: 120 });
t('site en ligne 200', res.enLigne === true && res.statut === 200);
t('site taille = octets html', res.tailleOctets === M.tailleOctets(html));
t('site empreinte = hash html', res.empreinte === M.hashTexte(html));
t('site nb suspects 3', res.nbLiensSuspects === 3);
t('site nb doublons 1', res.nbDoublons === 1);
var res404 = M.analyserSite(site, { statut: 404, html: '', erreur: null });
t('site 404 hors ligne', res404.enLigne === false && res404.statut === 404);
var resErr = M.analyserSite(site, {});
t('site sans mesure : statut null, injoignable', resErr.statut === null && resErr.enLigne === false);

/* --- Compteurs locaux -------------------------------------------------- */
var store = fauxStore({
  'fame-ecoutes-local-el-padre-v1': JSON.stringify({ total: 5 }),
  'fame-visitors-v1': JSON.stringify({
    chikas: { '2026-12-08': { views: 3, unique: true }, '2026-12-07': { views: 2, unique: true } },
    ftn: { '2026-12-08': { views: 1, unique: false } }
  })
});
/* Compteur chikas ajouté proprement ci-dessous. */
store._d['fame-ecoutes-local-chikas-v1'] = JSON.stringify({ total: 8, aujourd: 0 });
var cpt = M.lireCompteursLocaux(store, '2026-12-08');
t('ecoutes chikas = 8', cpt.ecoutes.chikas && cpt.ecoutes.chikas.total === 8);
t('ecoutes el-padre via alias = 5', cpt.ecoutes.elpadredelacornus && cpt.ecoutes.elpadredelacornus.total === 5);
t('ecoutes absentes = absentes (pas 0)', !('ftn' in cpt.ecoutes));
t('visiteurs chikas vues totales 5', cpt.visiteurs.chikas && cpt.visiteurs.chikas.vuesTotales === 5);
t('visiteurs chikas aujourd hui 3', cpt.visiteurs.chikas.vuesAujourdhui === 3);
t('visiteurs chikas unique aujourd hui', cpt.visiteurs.chikas.visiteurUniqueAujourdhui === true);
t('visiteurs ftn aujourd hui 1, pas unique', cpt.visiteurs.ftn.vuesAujourdhui === 1 && cpt.visiteurs.ftn.visiteurUniqueAujourdhui === false);
var cptVide = M.lireCompteursLocaux(fauxStore({}), '2026-12-08');
t('compteurs vides = objets vides', Object.keys(cptVide.ecoutes).length === 0 && Object.keys(cptVide.visiteurs).length === 0);
var cptCorrompu = M.lireCompteursLocaux(fauxStore({ 'fame-visitors-v1': '{pas json', 'fame-ecoutes-local-ftn-v1': '{pas json' }), '2026-12-08');
t('compteurs corrompus ignores sans planter', Object.keys(cptCorrompu.ecoutes).length === 0);

/* --- Rapport + comparaison -------------------------------------------- */
function fauxRapport(date, modifs) {
  var sites = M.SITES_16.map(function (s) {
    var r = { slug: s.slug, nom: s.nom, categorie: s.categorie, url: s.url,
      statut: 200, enLigne: true, tailleOctets: 1000, empreinte: 'aaa00001',
      liensTotal: 10, nbLiensSuspects: 0, nbDoublons: 0,
      ecoutesLocales: { total: 10 }, visiteursLocaux: { vuesTotales: 20 } };
    if (modifs && modifs[s.slug]) Object.assign(r, modifs[s.slug]);
    return r;
  });
  return { date: date, sites: sites };
}
var hier = fauxRapport('2026-12-07');
var auj = fauxRapport('2026-12-08', {
  chikas: { statut: 404, enLigne: false, tailleOctets: 0, empreinte: '00000000' },
  ftn: { nbLiensSuspects: 2, tailleOctets: 1600, empreinte: 'bbb00002', ecoutesLocales: { total: 12 } },
  famestyle: { tailleOctets: 400, empreinte: 'ccc00003' }
});
var comp = M.comparerRapports(hier, auj);
t('comparaison 16 entrees', comp.parSite.length === 16);
t('comparaison date comparee', comp.dateComparee === '2026-12-07');
var dChikas = comp.parSite.filter(function (d) { return d.slug === 'chikas'; })[0];
t('delta chikas 200 -> 404', dChikas.statutAvant === 200 && dChikas.statutApres === 404);
t('alerte critique chikas hors ligne', comp.alertes.some(function (a) { return a.niveau === 'critique' && a.slug === 'chikas'; }));
var dFtn = comp.parSite.filter(function (d) { return d.slug === 'ftn'; })[0];
t('delta ftn +2 suspects', dFtn.deltaLiensSuspects === 2);
t('delta ftn +2 ecoutes', dFtn.deltaEcoutes === 2);
t('alerte avertissement ftn suspects', comp.alertes.some(function (a) { return a.niveau === 'avertissement' && a.slug === 'ftn'; }));
var dFame = comp.parSite.filter(function (d) { return d.slug === 'famestyle'; })[0];
t('alerte avertissement famestyle taille -60 %', comp.alertes.some(function (a) { return a.niveau === 'avertissement' && a.slug === 'famestyle'; }));
t('empreinte changee detectee', dFame.empreinteChangee === true);
var compSansHier = M.comparerRapports(null, auj);
t('sans hier : pas de crash, 0 alerte hors-ligne ftn/chikas ? (chikas critique car pas de hier)',
  compSansHier.alertes.some(function (a) { return a.slug === 'chikas'; }));
var rapport = M.agregerRapport(auj.sites, { date: '2026-12-08', rapportHier: hier,
  now: new Date(Date.UTC(2026, 11, 8, 22, 0, 0)) });
t('rapport date', rapport.date === '2026-12-08');
t('rapport totaux en ligne 15/16', rapport.totaux.enLigne === 15 && rapport.totaux.horsLigne === 1);
t('rapport totaux suspects 2', rapport.totaux.liensSuspects === 2);
t('rapport alertes = comparaison', rapport.alertes.length === comp.alertes.length);
t('rapport limites presentes (cron serveur absent)', rapport.limites.some(function (l) { return /cron serveur/.test(l); }));
t('rapport drive compte', rapport.driveCompte === 'famesoftwaresupport@gmail.com');
var md = M.rapportMarkdown(rapport);
t('markdown titre date', md.indexOf('# Auto-analyse OMEGA AI — 2026-12-08') === 0);
t('markdown totaux 15 / 16', md.indexOf('15 / 16') !== -1);
t('markdown tableau Chikas 404', md.indexOf('Chikas | 404') !== -1);
t('markdown section Limites', md.indexOf('## Limites') !== -1);
t('markdown comparaison hier', md.indexOf('Comparaison avec 2026-12-07') !== -1);
var json = M.rapportJson(rapport);
t('json reparsable, meme date', JSON.parse(json).date === '2026-12-08');
var paquet = M.preparerPaquet(rapport);
t('paquet 2 fichiers', paquet.fichiers.length === 2);
t('paquet noms md/json', paquet.fichiers[0].nom === 'analyses-2026-12-08.md' && paquet.fichiers[1].nom === 'analyses-2026-12-08.json');
t('paquet taille > 0', paquet.tailleTotaleOctets > 0);

/* --- Stockage local ---------------------------------------------------- */
var store2 = fauxStore({});
t('sauvegarde locale ok', M.sauvegarderRapportLocal(rapport, store2) === true);
t('relecture locale meme date', M.chargerRapportLocal('2026-12-08', store2).date === '2026-12-08');
t('rapport hier lu via veille', M.chargerRapportHier('2026-12-08', store2) === null);
t('deja analyse aujourd hui', M.dejaAnalyseAujourdhui(store2, '2026-12-08') === true);
t('pas deja analyse un autre jour', M.dejaAnalyseAujourdhui(store2, '2026-12-09') === false);
M.sauvegarderRapportLocal(hier, store2);
t('rapport hier lu apres sauvegarde', M.chargerRapportHier('2026-12-08', store2).date === '2026-12-07');

/* --- Async : compression, mesure, analyse complète, Drive ------------- */
(async function () {
  var compTxt = await M.compresserTexte('{"a":1}'.repeat(200));
  t('compression gzip : plus petit que l original ou fallback propre',
    (compTxt.compresse && compTxt.tailleCompressee < compTxt.tailleOriginale) ||
    (!compTxt.compresse && compTxt.tailleCompressee === compTxt.tailleOriginale));

  var fauxFetch = function (url) {
    if (url.indexOf('chikas') !== -1)
      return Promise.resolve({ status: 404, text: function () { return Promise.resolve(''); } });
    if (url.indexOf('ftn') !== -1)
      return Promise.reject(new Error('network down'));
    return Promise.resolve({ status: 200,
      text: function () { return Promise.resolve('<html><a href="/x">x</a><a href="#">?</a></html>'); } });
  };
  var mes = await M.mesurerSite({ url: 'https://example.com/' }, fauxFetch);
  t('mesure 200 ok', mes.statut === 200 && mes.tailleOctets > 0 && mes.erreur === null);
  var mesErr = await M.mesurerSite({ url: 'https://x/ftn/' }, fauxFetch);
  t('mesure erreur reseau : statut null + erreur', mesErr.statut === null && !!mesErr.erreur);

  var store3 = fauxStore({});
  var rapp = await M.analyserTous(fauxFetch, { date: '2026-12-08', store: store3,
    now: new Date(Date.UTC(2026, 11, 8, 22, 0, 0)) });
  t('analyse complete 16 sites', rapp.sites.length === 16);
  t('analyse complete chikas 404', rapp.sites.filter(function (s) { return s.slug === 'chikas'; })[0].statut === 404);
  t('analyse complete ftn injoignable', rapp.sites.filter(function (s) { return s.slug === 'ftn'; })[0].statut === null);
  t('analyse complete 14 en ligne', rapp.totaux.enLigne === 14);
  t('analyse complete sauvegardee en local', M.chargerRapportLocal('2026-12-08', store3) !== null);

  var driveFaux = { isConnected: function () { return true; },
    uploadZip: function (fichiers, meta) {
      return Promise.resolve({ ok: true, id: 'zip-id-1', link: 'https://drive.google.com/file/d/zip-id-1/view' });
    },
    saveText: function () { return Promise.resolve({ ok: true, id: 'txt-id' }); } };
  var envoi = await M.enregistrerSurDrive(rapp, { drive: driveFaux });
  t('envoi drive zip ok', envoi.ok === true && envoi.raison === 'zip' && envoi.fichiers[0] === 'analyses-2026-12-08.zip');

  var driveSansZip = { isConnected: function () { return true; },
    saveText: function (nom) { return Promise.resolve({ ok: true, id: 'id-' + nom }); } };
  var envoi2 = await M.enregistrerSurDrive(rapp, { drive: driveSansZip });
  t('envoi drive fallback textes ok', envoi2.ok === true && envoi2.raison === 'textes' && envoi2.fichiers.length === 2);

  var driveDeco = { isConnected: function () { return false; } };
  var envoi3 = await M.enregistrerSurDrive(rapp, { drive: driveDeco });
  t('envoi drive non connecte : ok false, raison drive-non-connecte',
    envoi3.ok === false && envoi3.raison === 'drive-non-connecte');
  var envoi4 = await M.enregistrerSurDrive(rapp, { drive: null });
  t('envoi sans module drive : ok false', envoi4.ok === false && envoi4.raison === 'drive-non-connecte');

  var rapp2 = await M.analyserMaintenant(fauxFetch, { date: '2026-12-09', store: fauxStore({}),
    now: new Date(Date.UTC(2026, 11, 9, 22, 0, 0)), drive: driveFaux });
  t('analyserMaintenant renvoie rapport + envoiDrive', rapp2.date === '2026-12-09' && rapp2.envoiDrive && rapp2.envoiDrive.ok === true);

  console.log('\nTests omega-auto-analyse : ' + ok + ' OK, ' + ko + ' ÉCHEC, total ' + (ok + ko) + '.');
  process.exit(ko ? 1 : 0);
})().catch(function (e) { console.error('ERREUR FATALE TESTS :', e); process.exit(1); });
