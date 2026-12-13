'use strict';
/**
 * test-images-design.js — Tests des 24 connecteurs IMAGES, DESIGN & VIDÉO (OMEGA AI).
 * Exécution : node tests/test-images-design.js
 * ZÉRO réseau, ZÉRO clé : fetch simulé uniquement.
 * Vérifie pour chaque client : URLs construites exactes, blocage quand un
 * paramètre manque (requête vide, clé absente, limite hors bornes), gestion
 * d'erreur (401/402/429 → message FR), normalisation des résultats.
 * Vérifie aussi le registre : 24 connecteurs, rangs 1–24 uniques,
 * siteSpecialiste valide parmi les 16 sites, 18 sans compte, Pexels bloqué.
 */
const assert = require('node:assert/strict');
const path = require('node:path');

const DIR = path.join(__dirname, '..');
const C = (f) => require(path.join(DIR, 'clients', f));
const REG = require(path.join(DIR, 'connecteurs-images-design.js'));

let passees = 0;
let total = 0;
const appels = [];

function test(nom, fn) {
  total += 1;
  return Promise.resolve()
    .then(fn)
    .then(() => { passees += 1; console.log(`  ✓ ${nom}`); })
    .catch((e) => { console.log(`  ✗ ${nom}\n    → ${e.message}`); process.exitCode = 1; });
}

function reponse({ ok = true, status = 200, json = {}, texte = '', octets = 0, contentType = 'application/json', retryAfter = null } = {}) {
  return {
    ok, status,
    json: async () => json,
    text: async () => texte,
    arrayBuffer: async () => new ArrayBuffer(octets),
    headers: { get: (nom) => {
      const n = String(nom).toLowerCase();
      if (n === 'content-type') return contentType;
      if (n === 'retry-after') return retryAfter;
      return null;
    } },
  };
}

/** fetch simulé : enregistre l'appel, répond avec le JSON donné (ou selon l'URL). */
function fauxFetch(repondre) {
  return async (url, options = {}) => {
    appels.push({ url, options });
    if (typeof repondre === 'function') return repondre(url, options);
    // Réponse déjà construite (ex. reponse({ ok: false, status: 429 })) : la retourner telle quelle.
    if (repondre && typeof repondre === 'object' && 'ok' in repondre) return repondre;
    return reponse({ json: repondre });
  };
}

function dernierAppel() { return appels[appels.length - 1]; }
function paramsDe(url) { return new URL(url).searchParams; }
function cheminDe(url) { const u = new URL(url); return u.pathname + u.search; }

async function attendErreur(promesse, morceau) {
  try {
    await promesse;
  } catch (e) {
    assert.ok(e.message.includes(morceau), `message « ${e.message} » devrait contenir « ${morceau} »`);
    return e;
  }
  assert.fail('aucune erreur levée (une erreur était attendue)');
}

function synchroneErreur(fn, morceau) {
  try {
    fn();
  } catch (e) {
    assert.ok(e.message.includes(morceau), `message « ${e.message} » devrait contenir « ${morceau} »`);
    return;
  }
  assert.fail('aucune erreur levée (une erreur était attendue)');
}

(async () => {
  console.log('— Connecteurs IMAGES, DESIGN & VIDÉO — tests (fetch simulé, zéro réseau) —\n');

  // ---------- 1. Placehold.co (URL builder) ----------
  console.log('Placehold.co');
  await test('URL exacte avec couleurs, format et texte', () => {
    const { buildUrl } = C('placehold.js');
    assert.equal(buildUrl({ width: 600, height: 400, background: '102033', foreground: 'eafffb', format: 'svg', text: 'Test' }), 'https://placehold.co/600x400/102033/eafffb.svg?text=Test');
  });
  await test('URL par défaut 600x400 svg', () => {
    const { buildUrl } = C('placehold.js');
    assert.equal(buildUrl({}), 'https://placehold.co/600x400/cccccc.svg');
  });
  await test('couleur invalide bloquée', () => synchroneErreur(() => C('placehold.js').buildUrl({ background: 'zzz' }), 'couleur hexadécimale'));
  await test('format invalide bloqué', () => synchroneErreur(() => C('placehold.js').buildUrl({ format: 'tiff' }), 'format'));

  // ---------- 2. DummyImage ----------
  console.log('DummyImage');
  await test('URL exacte (texte après &text=)', () => {
    const { buildUrl } = C('dummyimage.js');
    assert.equal(buildUrl({ width: 600, height: 400, background: '102033', foreground: 'eafffb', format: 'png', text: 'Test' }), 'https://dummyimage.com/600x400/102033/eafffb.png&text=Test');
  });
  await test('largeur 0 bloquée', () => synchroneErreur(() => C('dummyimage.js').buildUrl({ width: 0 }), 'width'));

  // ---------- 3. Lorem Picsum ----------
  console.log('Lorem Picsum');
  await test('listImages : URL exacte /v2/list', async () => {
    const { createPicsumClient } = C('picsum.js');
    const client = createPicsumClient({ fetchImpl: fauxFetch([{ id: '237', author: 'André', width: 5000, height: 3333, url: 'https://unsplash.com/photos/x', download_url: 'https://fastly.picsum.photos/id/237/5000/3333.jpg' }]) });
    const r = await client.listImages({ page: 2, limit: 5 });
    assert.equal(dernierAppel().url, 'https://picsum.photos/v2/list?page=2&limit=5');
    assert.equal(r.resultats[0].auteur, 'André');
    assert.equal(r.resultats[0].source, 'picsum');
  });
  await test('imageUrl par id et par seed', () => {
    const { imageUrl } = C('picsum.js');
    assert.equal(imageUrl({ id: 237, width: 400, height: 300 }), 'https://picsum.photos/id/237/400/300');
    assert.equal(imageUrl({ seed: 'stevefame', width: 400, height: 300 }), 'https://picsum.photos/seed/stevefame/400/300');
  });
  await test('blur hors bornes (11) bloqué', () => synchroneErreur(() => C('picsum.js').imageUrl({ blur: 11 }), 'blur'));
  await test('limit 101 bloqué', async () => {
    const { createPicsumClient } = C('picsum.js');
    const client = createPicsumClient({ fetchImpl: fauxFetch([]) });
    await attendErreur(client.listImages({ limit: 101 }), 'limit');
  });
  await test('getInfo sans id ni seed bloqué', async () => {
    const { createPicsumClient } = C('picsum.js');
    const client = createPicsumClient({ fetchImpl: fauxFetch({}) });
    await attendErreur(client.getInfo({}), 'id');
  });

  // ---------- 4. UI Avatars ----------
  console.log('UI Avatars');
  await test('URL exacte avec nom, couleurs, taille', () => {
    const { buildUrl } = C('ui-avatars.js');
    const u = new URL(buildUrl({ name: 'Jane Doe', background: 'd95207', color: 'fff', size: 128, format: 'png' }));
    assert.equal(u.origin + u.pathname, 'https://ui-avatars.com/api/');
    assert.equal(u.searchParams.get('name'), 'Jane Doe');
    assert.equal(u.searchParams.get('background'), 'd95207');
    assert.equal(u.searchParams.get('size'), '128');
  });
  await test('nom vide bloqué', () => synchroneErreur(() => C('ui-avatars.js').buildUrl({ name: '  ' }), 'name'));
  await test('taille 513 bloquée', () => synchroneErreur(() => C('ui-avatars.js').buildUrl({ name: 'A', size: 513 }), 'size'));

  // ---------- 5. DiceBear ----------
  console.log('DiceBear');
  await test('URL exacte 9.x avec style et seed', () => {
    const { buildUrl } = C('dicebear.js');
    assert.equal(buildUrl({ seed: 'Jane', style: 'avataaars', format: 'svg' }), 'https://api.dicebear.com/9.x/avataaars/svg?seed=Jane');
  });
  await test('seed vide bloqué', () => synchroneErreur(() => C('dicebear.js').buildUrl({ seed: '' }), 'seed'));
  await test('format invalide bloqué', () => synchroneErreur(() => C('dicebear.js').buildUrl({ seed: 'x', format: 'bmp' }), 'format'));

  // ---------- 6. LoremFlickr ----------
  console.log('LoremFlickr');
  await test('URL exacte avec mot-clé', () => {
    const { buildUrl } = C('loremflickr.js');
    assert.equal(buildUrl({ width: 320, height: 240, keywords: 'dog' }), 'https://loremflickr.com/320/240/dog');
    assert.equal(buildUrl({ width: 320, height: 240, keywords: 'dog', grayscale: true }), 'https://loremflickr.com/g/320/240/dog');
  });

  // ---------- 7. The Color API ----------
  console.log('The Color API');
  await test('identify : URL exacte + normalisation', async () => {
    const { createColorApiClient } = C('thecolorapi.js');
    const client = createColorApiClient({ fetchImpl: fauxFetch({ hex: { value: '#0047AB', clean: '0047AB' }, name: { value: 'Cobalt' }, rgb: { value: 'rgb(0, 71, 171)' }, hsl: { value: 'hsl(215, 100%, 34%)' }, hsv: { value: 'hsv(215, 100%, 67%)' }, cmyk: { value: 'cmyk(100, 58, 0, 33)' }, contrast: { value: '#ffffff' } }) });
    const c = await client.identify('0047AB');
    assert.equal(dernierAppel().url, 'https://www.thecolorapi.com/id?hex=0047AB');
    assert.equal(c.nom, 'Cobalt');
    assert.equal(c.hex, '#0047AB');
  });
  await test('identify accepte le # initial', async () => {
    const { createColorApiClient } = C('thecolorapi.js');
    const client = createColorApiClient({ fetchImpl: fauxFetch({ hex: { value: '#0047AB', clean: '0047AB' }, name: { value: 'Cobalt' } }) });
    await client.identify('#0047AB');
    assert.ok(dernierAppel().url.includes('hex=0047AB'));
  });
  await test('hex invalide bloqué', async () => {
    const { createColorApiClient } = C('thecolorapi.js');
    const client = createColorApiClient({ fetchImpl: fauxFetch({}) });
    await attendErreur(client.identify('zzz'), 'hex');
  });
  await test('scheme : mode invalide bloqué', async () => {
    const { createColorApiClient } = C('thecolorapi.js');
    const client = createColorApiClient({ fetchImpl: fauxFetch({ colors: [] }) });
    await attendErreur(client.scheme('0047AB', { mode: 'arc-en-ciel' }), 'mode');
  });
  await test('scheme : URL exacte + couleurs', async () => {
    const { createColorApiClient } = C('thecolorapi.js');
    const client = createColorApiClient({ fetchImpl: fauxFetch({ colors: [{ hex: { value: '#0047AB', clean: '0047AB' }, name: { value: 'Cobalt' } }] }) });
    const s = await client.scheme('0047AB', { mode: 'triad', count: 3 });
    assert.ok(dernierAppel().url.includes('/scheme?hex=0047AB&mode=triad&count=3'));
    assert.equal(s.couleurs[0].nom, 'Cobalt');
  });

  // ---------- 8. Google Fonts ----------
  console.log('Google Fonts (CSS2)');
  await test('buildCssUrl exacte (2 poids, display=swap)', () => {
    const { buildCssUrl } = C('google-fonts.js');
    assert.equal(
      buildCssUrl([{ family: 'Inter', weights: [400, 700] }]),
      'https://fonts.googleapis.com/css2?family=Inter:wght@400;700&display=swap'
    );
    assert.equal(
      buildCssUrl([{ family: 'Playfair Display', weights: [700] }]),
      'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&display=swap'
    );
  });
  await test('aucune famille bloquée', () => synchroneErreur(() => C('google-fonts.js').buildCssUrl([]), 'famille'));
  await test('fetchCss : URL + contenu', async () => {
    const { createGoogleFontsClient } = C('google-fonts.js');
    const client = createGoogleFontsClient({ fetchImpl: fauxFetch(reponse({ texte: '@font-face{}', contentType: 'text/css' })) });
    const r = await client.fetchCss([{ family: 'Inter', weights: [400] }]);
    assert.ok(r.url.startsWith('https://fonts.googleapis.com/css2?'));
    assert.equal(r.css, '@font-face{}');
  });

  // ---------- 9. Pollinations ----------
  console.log('Pollinations');
  await test('buildImageUrl exacte (prompt encodé, seed, taille)', () => {
    const { buildImageUrl } = C('pollinations.js');
    assert.equal(
      buildImageUrl('a cat in space', { width: 512, height: 512, seed: 7 }),
      'https://image.pollinations.ai/prompt/a%20cat%20in%20space?width=512&height=512&seed=7'
    );
  });
  await test('prompt vide bloqué', () => synchroneErreur(() => C('pollinations.js').buildImageUrl('  '), 'prompt'));
  await test('largeur 1024 bloquée (max 768)', () => synchroneErreur(() => C('pollinations.js').buildImageUrl('chat', { width: 1024 }), 'width'));
  await test('generate OK : octets + content-type image', async () => {
    const { createPollinationsClient } = C('pollinations.js');
    const client = createPollinationsClient({ fetchImpl: fauxFetch(reponse({ octets: 29000, contentType: 'image/jpeg' })) });
    const r = await client.generate('a cat in space', { width: 512, height: 512 });
    assert.ok(r.url.startsWith('https://image.pollinations.ai/prompt/a%20cat%20in%20space'));
    assert.equal(r.octets, 29000);
    assert.equal(r.contentType, 'image/jpeg');
  });
  await test('generate 402 : message FR limite 45 s + Retry-After', async () => {
    const { createPollinationsClient } = C('pollinations.js');
    const client = createPollinationsClient({ fetchImpl: fauxFetch(reponse({ ok: false, status: 402, retryAfter: '45' })) });
    await attendErreur(client.generate('chat'), '45 secondes');
  });

  // ---------- 10. Openverse ----------
  console.log('Openverse');
  await test('searchImages : URL exacte + licence_type=commercial + attribution', async () => {
    const { createOpenverseClient } = C('openverse.js');
    const client = createOpenverseClient({ fetchImpl: fauxFetch({ result_count: 1, results: [{ id: 'abc', title: 'Chat', url: 'https://example.com/chat.jpg', thumbnail: 'https://example.com/t.jpg', foreign_landing_url: 'https://example.com/page', creator: 'Alice', license: 'CC BY', license_url: 'https://creativecommons.org/licenses/by/4.0/', attribution: 'Chat par Alice, CC BY' }] }) });
    const r = await client.searchImages('chat', { perPage: 5 });
    const p = paramsDe(dernierAppel().url);
    assert.equal(new URL(dernierAppel().url).pathname, '/v1/images/');
    assert.equal(p.get('q'), 'chat');
    assert.equal(p.get('page_size'), '5');
    assert.equal(p.get('license_type'), 'commercial');
    assert.equal(r.resultats[0].licence, 'CC BY');
    assert.equal(r.resultats[0].attribution, 'Chat par Alice, CC BY');
  });
  await test('requête vide bloquée', async () => {
    const { createOpenverseClient } = C('openverse.js');
    const client = createOpenverseClient({ fetchImpl: fauxFetch({ results: [] }) });
    await attendErreur(client.searchImages(''), 'requête');
  });
  await test('perPage 21 bloqué (max anonyme 20)', async () => {
    const { createOpenverseClient } = C('openverse.js');
    const client = createOpenverseClient({ fetchImpl: fauxFetch({ results: [] }) });
    await attendErreur(client.searchImages('chat', { perPage: 21 }), 'perPage');
  });
  await test('429 : message FR avec limites anonymes', async () => {
    const { createOpenverseClient } = C('openverse.js');
    const client = createOpenverseClient({ fetchImpl: fauxFetch(reponse({ ok: false, status: 429 })) });
    await attendErreur(client.searchImages('chat'), '200 requêtes/jour');
  });
  await test('searchAudio : endpoint /v1/audio/', async () => {
    const { createOpenverseClient } = C('openverse.js');
    const client = createOpenverseClient({ fetchImpl: fauxFetch({ result_count: 0, results: [] }) });
    await client.searchAudio('piano');
    assert.equal(new URL(dernierAppel().url).pathname, '/v1/audio/');
  });

  // ---------- 11. Wikimedia Commons ----------
  console.log('Wikimedia Commons');
  await test('searchImages : URL avec origin=* et filetype:bitmap', async () => {
    const { createWikimediaClient } = C('wikimedia-commons.js');
    const client = createWikimediaClient({ fetchImpl: fauxFetch({ query: { pages: [{ pageid: 1, index: 1, title: 'File:Chat.jpg', imageinfo: [{ url: 'https://upload.wikimedia.org/chat.jpg', thumburl: 'https://upload.wikimedia.org/thumb/chat.jpg', descriptionurl: 'https://commons.wikimedia.org/wiki/File:Chat.jpg', width: 800, height: 600, mime: 'image/jpeg', extmetadata: { LicenseShortName: { value: 'CC BY-SA 4.0' }, Artist: { value: '<a>Alice</a>' } } }] }] } }) });
    const r = await client.searchImages('chat', { limit: 5 });
    const u = new URL(dernierAppel().url);
    assert.equal(u.hostname, 'commons.wikimedia.org');
    assert.equal(u.searchParams.get('origin'), '*');
    assert.equal(u.searchParams.get('generator'), 'search');
    assert.equal(u.searchParams.get('gsrsearch'), 'chat filetype:bitmap');
    assert.equal(u.searchParams.get('gsrnamespace'), '6');
    assert.equal(dernierAppel().options.headers['Api-User-Agent'], 'OMEGA-AI-Fame-Software/1.0');
    assert.equal(r.resultats[0].licence, 'CC BY-SA 4.0');
    assert.equal(r.resultats[0].auteur, 'Alice');
    assert.equal(r.resultats[0].titre, 'Chat.jpg');
  });
  await test('searchVideos : filetype:video', async () => {
    const { createWikimediaClient } = C('wikimedia-commons.js');
    const client = createWikimediaClient({ fetchImpl: fauxFetch({ query: { pages: [] } }) });
    await client.searchVideos('océan');
    assert.equal(new URL(dernierAppel().url).searchParams.get('gsrsearch'), 'océan filetype:video');
  });
  await test('fileType invalide bloqué', async () => {
    const { createWikimediaClient } = C('wikimedia-commons.js');
    const client = createWikimediaClient({ fetchImpl: fauxFetch({}) });
    await attendErreur(client.searchFiles('chat', { fileType: 'pdf' }), 'fileType');
  });

  // ---------- 12. NASA ----------
  console.log('NASA');
  await test('search : URL exacte + normalisation data[0]/links', async () => {
    const { createNasaClient } = C('nasa.js');
    const client = createNasaClient({ fetchImpl: fauxFetch({ collection: { metadata: { total_hits: 1 }, items: [{ data: [{ nasa_id: 'PIA24439', title: 'Bootprint', description: 'Apollo 11', date_created: '1969-07-20', center: 'JSC', media_type: 'image' }], links: [{ rel: 'preview', href: 'https://images-assets.nasa.gov/image/PIA24439/thumb.jpg' }] }] } }) });
    const r = await client.search('apollo', { mediaType: 'image', pageSize: 2 });
    const p = paramsDe(dernierAppel().url);
    assert.equal(p.get('q'), 'apollo');
    assert.equal(p.get('media_type'), 'image');
    assert.equal(p.get('page_size'), '2');
    assert.equal(r.resultats[0].id, 'PIA24439');
    assert.equal(r.total, 1);
  });
  await test('mediaType invalide bloqué', async () => {
    const { createNasaClient } = C('nasa.js');
    const client = createNasaClient({ fetchImpl: fauxFetch({}) });
    await attendErreur(client.search('x', { mediaType: 'pdf' }), 'mediaType');
  });
  await test('getAsset : /asset/{nasa_id}', async () => {
    const { createNasaClient } = C('nasa.js');
    const client = createNasaClient({ fetchImpl: fauxFetch({ collection: { items: [{ href: 'https://example.com/a.jpg' }, { href: 'https://example.com/b.jpg' }] } }) });
    const r = await client.getAsset('PIA24439');
    assert.ok(dernierAppel().url.endsWith('/asset/PIA24439'));
    assert.equal(r.fichiers.length, 2);
  });

  // ---------- 13. The Met ----------
  console.log('The Met');
  await test('searchIds : v1.1/search + hasImages', async () => {
    const { createMetClient } = C('met.js');
    const client = createMetClient({ fetchImpl: fauxFetch({ total: 2, objectIDs: [436535, 436536] }) });
    const r = await client.searchIds('rembrandt');
    assert.ok(dernierAppel().url.includes('/v1.1/search?q=rembrandt&hasImages=true'));
    assert.deepEqual(r.objectIDs, [436535, 436536]);
  });
  await test('searchIds sans résultat : objectIDs null → []', async () => {
    const { createMetClient } = C('met.js');
    const client = createMetClient({ fetchImpl: fauxFetch({ total: 0, objectIDs: null }) });
    const r = await client.searchIds('zzzxxqqnope');
    assert.deepEqual(r.objectIDs, []);
  });
  await test('getObject : normalisation CC0', async () => {
    const { createMetClient } = C('met.js');
    const client = createMetClient({ fetchImpl: fauxFetch({ objectID: 436535, title: 'Self-Portrait', artistDisplayName: 'Rembrandt', objectDate: '1660', medium: 'Oil', isPublicDomain: true, primaryImage: 'https://images.metmuseum.org/a.jpg', primaryImageSmall: 'https://images.metmuseum.org/a-small.jpg', objectURL: 'https://www.metmuseum.org/art/collection/search/436535' }) });
    const o = await client.getObject(436535);
    assert.ok(dernierAppel().url.endsWith('/v1/objects/436535'));
    assert.equal(o.licence.slice(0, 3), 'CC0');
    assert.equal(o.domainePublic, true);
  });

  // ---------- 14. Art Institute of Chicago ----------
  console.log('Art Institute of Chicago');
  await test('searchArtworks : URL + IIIF + en-tête AIC-User-Agent', async () => {
    const { createArticClient } = C('artic.js');
    const client = createArticClient({ fetchImpl: fauxFetch({ pagination: { total: 1 }, config: { iiif_url: 'https://www.artic.edu/iiif/2' }, data: [{ id: 27992, title: 'A Sunday on La Grande Jatte', artist_display: 'Georges Seurat', date_display: '1884–1886', image_id: 'abc123', is_public_domain: true }] }) });
    const r = await client.searchArtworks('seurat', { limit: 5 });
    const p = paramsDe(dernierAppel().url);
    assert.equal(p.get('q'), 'seurat');
    assert.equal(p.get('limit'), '5');
    assert.equal(dernierAppel().options.headers['AIC-User-Agent'], 'OMEGA-AI-Fame-Software/1.0');
    assert.equal(r.resultats[0].url, 'https://www.artic.edu/iiif/2/abc123/full/843,/0/default.jpg');
    assert.equal(r.resultats[0].domainePublic, true);
  });
  await test('limit 101 bloqué', async () => {
    const { createArticClient } = C('artic.js');
    const client = createArticClient({ fetchImpl: fauxFetch({}) });
    await attendErreur(client.searchArtworks('x', { limit: 101 }), 'limit');
  });

  // ---------- 15. Cleveland ----------
  console.log('Cleveland Museum of Art');
  await test('searchArtworks : cc0=1 + has_image=1 + images.web.url', async () => {
    const { createClevelandClient } = C('cleveland.js');
    const client = createClevelandClient({ fetchImpl: fauxFetch({ info: { total: 1 }, data: [{ id: 92937, title: 'Water Lilies', creation_date: '1906', share_license_status: 'CC0', creators: [{ description: 'Claude Monet' }], images: { web: { url: 'https://openaccess-cdn.clevelandart.org/92937_web.jpg' } }, url: 'https://www.clevelandart.org/art/92937' }] }) });
    const r = await client.searchArtworks('monet');
    const p = paramsDe(dernierAppel().url);
    assert.equal(p.get('cc0'), '1');
    assert.equal(p.get('has_image'), '1');
    assert.equal(r.resultats[0].url, 'https://openaccess-cdn.clevelandart.org/92937_web.jpg');
    assert.equal(r.resultats[0].auteur, 'Claude Monet');
  });
  await test('getArtwork par accession 1958.39', async () => {
    const { createClevelandClient } = C('cleveland.js');
    const client = createClevelandClient({ fetchImpl: fauxFetch({ data: { id: 1, title: 'T', share_license_status: 'CC0', images: { web: { url: 'https://x/y.jpg' } } } }) });
    await client.getArtwork('1958.39');
    assert.ok(dernierAppel().url.endsWith('/artworks/1958.39'));
  });

  // ---------- 16. SMK ----------
  console.log('SMK');
  await test('searchArtworks : /art/search/?keys=', async () => {
    const { createSmkClient } = C('smk.js');
    const client = createSmkClient({ fetchImpl: fauxFetch({ found: 1, items: [{ object_number: 'kms1', titles: [{ title: 'The Fall of the Titans' }], artist: ['Cornelis Cornelisz. van Haarlem'], production_date: '1588-1590', public_domain: true, image_thumbnail: 'https://api.smk.dk/t.jpg', image_native: 'https://api.smk.dk/n.jpg' }] }) });
    const r = await client.searchArtworks('titans', { rows: 5 });
    const p = paramsDe(dernierAppel().url);
    assert.equal(p.get('keys'), 'titans');
    assert.equal(p.get('rows'), '5');
    assert.equal(r.resultats[0].titre, 'The Fall of the Titans');
    assert.equal(r.resultats[0].domainePublic, true);
  });
  await test('rows 2001 bloqué', async () => {
    const { createSmkClient } = C('smk.js');
    const client = createSmkClient({ fetchImpl: fauxFetch({}) });
    await attendErreur(client.searchArtworks('x', { rows: 2001 }), 'rows');
  });

  // ---------- 17. V&A ----------
  console.log('V&A');
  await test('searchObjects : URL + image IIIF framemark', async () => {
    const { createVamClient } = C('vam.js');
    const client = createVamClient({ fetchImpl: fauxFetch({ info: { record_count: 1 }, records: [{ systemNumber: 'O94917', _primaryTitle: 'Teapot', objectType: 'Teapot', _primaryMaker: { name: 'Wedgwood' }, _primaryDate: '1800', _primaryImageId: '2006AF1234' }] }) });
    const r = await client.searchObjects('teapot', { pageSize: 10 });
    const p = paramsDe(dernierAppel().url);
    assert.equal(p.get('q'), 'teapot');
    assert.equal(p.get('page_size'), '10');
    assert.equal(r.resultats[0].url, 'https://framemark.vam.ac.uk/collections/2006AF1234/full/!600,600/0/default.jpg');
    assert.ok(r.resultats[0].licence.includes('non commercial'));
  });
  await test('pageSize 101 bloqué', async () => {
    const { createVamClient } = C('vam.js');
    const client = createVamClient({ fetchImpl: fauxFetch({}) });
    await attendErreur(client.searchObjects('x', { pageSize: 101 }), 'pageSize');
  });

  // ---------- 18. Internet Archive ----------
  console.log('Internet Archive');
  await test('search : advancedsearch.php + mediatype:movies', async () => {
    const { createInternetArchiveClient } = C('internet-archive.js');
    const client = createInternetArchiveClient({ fetchImpl: fauxFetch({ response: { numFound: 1, docs: [{ identifier: 'apollo11', title: ['Apollo 11'], creator: ['NASA'], date: '1969', downloads: 123, mediatype: 'movies' }] } }) });
    const r = await client.search('apollo 11', { mediatype: 'movies', rows: 5 });
    const u = new URL(dernierAppel().url);
    assert.equal(u.pathname, '/advancedsearch.php');
    assert.equal(u.searchParams.get('q'), 'apollo 11 AND mediatype:movies');
    assert.equal(u.searchParams.get('output'), 'json');
    assert.equal(r.resultats[0].url, 'https://archive.org/details/apollo11');
    assert.equal(r.resultats[0].type, 'video');
  });
  await test('mediatype invalide bloqué', async () => {
    const { createInternetArchiveClient } = C('internet-archive.js');
    const client = createInternetArchiveClient({ fetchImpl: fauxFetch({}) });
    await attendErreur(client.search('x', { mediatype: 'pdf' }), 'mediatype');
  });
  await test('getMetadata : /metadata/{id} + fichiers download', async () => {
    const { createInternetArchiveClient } = C('internet-archive.js');
    const client = createInternetArchiveClient({ fetchImpl: fauxFetch({ metadata: { title: 'Apollo 11', creator: 'NASA' }, files: [{ name: 'film.mp4', format: 'MPEG4' }] }) });
    const r = await client.getMetadata('apollo11');
    assert.ok(dernierAppel().url.endsWith('/metadata/apollo11'));
    assert.equal(r.fichiers[0].url, 'https://archive.org/download/apollo11/film.mp4');
  });

  // ---------- 19. Pixabay ----------
  console.log('Pixabay');
  await test('searchImages : clé en paramètre + per_page + safesearch', async () => {
    const { createPixabayClient } = C('pixabay.js');
    const client = createPixabayClient({ apiKey: 'CLE-TEST', fetchImpl: fauxFetch({ totalHits: 1, hits: [{ id: 1, tags: 'fleurs jaunes', largeImageURL: 'https://cdn.pixabay.com/large.jpg', webformatURL: 'https://cdn.pixabay.com/web.jpg', pageURL: 'https://pixabay.com/photos/1', user: 'Alice', imageWidth: 1280, imageHeight: 800 }] }) });
    const r = await client.searchImages('fleurs jaunes', { perPage: 10 });
    const p = paramsDe(dernierAppel().url);
    assert.equal(p.get('key'), 'CLE-TEST');
    assert.equal(p.get('q'), 'fleurs jaunes');
    assert.equal(p.get('per_page'), '10');
    assert.equal(r.resultats[0].url, 'https://cdn.pixabay.com/large.jpg');
  });
  await test('clé absente bloquée (factory)', () => synchroneErreur(() => C('pixabay.js').createPixabayClient({}), 'Clé API Pixabay manquante'));
  await test('perPage 2 bloqué (Pixabay renvoie 400 pour 1-2)', async () => {
    const { createPixabayClient } = C('pixabay.js');
    const client = createPixabayClient({ apiKey: 'CLE', fetchImpl: fauxFetch({ hits: [] }) });
    await attendErreur(client.searchImages('x', { perPage: 2 }), 'perPage');
  });
  await test('searchVideos : endpoint /api/videos/', async () => {
    const { createPixabayClient } = C('pixabay.js');
    const client = createPixabayClient({ apiKey: 'CLE', fetchImpl: fauxFetch({ totalHits: 1, hits: [{ id: 2, tags: 'océan', duration: 12, user: 'Bob', pageURL: 'https://pixabay.com/videos/2', videos: { large: { url: 'https://cdn.pixabay.com/v-large.mp4', width: 1920, height: 1080 }, medium: { url: 'https://cdn.pixabay.com/v-med.mp4' } } }] }) });
    const r = await client.searchVideos('océan');
    assert.ok(dernierAppel().url.startsWith('https://pixabay.com/api/videos/'));
    assert.equal(r.resultats[0].url, 'https://cdn.pixabay.com/v-large.mp4');
    assert.equal(r.resultats[0].type, 'video');
  });
  await test('401 : message FR clé invalide', async () => {
    const { createPixabayClient } = C('pixabay.js');
    const client = createPixabayClient({ apiKey: 'MAUVAISE', fetchImpl: fauxFetch(reponse({ ok: false, status: 401 })) });
    await attendErreur(client.searchImages('x'), 'clé API invalide');
  });

  // ---------- 20. Unsplash ----------
  console.log('Unsplash');
  await test('searchPhotos : URL + en-têtes Client-ID / Accept-Version v1', async () => {
    const { createUnsplashClient } = C('unsplash.js');
    const client = createUnsplashClient({ apiKey: 'CLE-TEST', fetchImpl: fauxFetch({ total: 1, results: [{ id: 'abc', alt_description: 'Montagne', description: null, urls: { regular: 'https://images.unsplash.com/regular.jpg', small: 'https://images.unsplash.com/small.jpg', raw: 'https://images.unsplash.com/raw.jpg' }, links: { html: 'https://unsplash.com/photos/abc', download_location: 'https://api.unsplash.com/photos/abc/download' }, user: { name: 'Alice', links: { html: 'https://unsplash.com/@alice' } }, width: 4000, height: 3000 }] }) });
    const r = await client.searchPhotos('montagne', { perPage: 10 });
    const p = paramsDe(dernierAppel().url);
    assert.equal(p.get('query'), 'montagne');
    assert.equal(p.get('per_page'), '10');
    assert.equal(dernierAppel().options.headers.Authorization, 'Client-ID CLE-TEST');
    assert.equal(dernierAppel().options.headers['Accept-Version'], 'v1');
    assert.equal(r.resultats[0].attribution, 'Photo par Alice sur Unsplash');
    assert.equal(r.resultats[0].telechargementSuiviUrl, 'https://api.unsplash.com/photos/abc/download');
  });
  await test('clé absente bloquée (factory)', () => synchroneErreur(() => C('unsplash.js').createUnsplashClient({}), 'Clé API Unsplash manquante'));
  await test('perPage 31 bloqué (max 30)', async () => {
    const { createUnsplashClient } = C('unsplash.js');
    const client = createUnsplashClient({ apiKey: 'CLE', fetchImpl: fauxFetch({ results: [] }) });
    await attendErreur(client.searchPhotos('x', { perPage: 31 }), 'perPage');
  });
  await test('429 : message FR limite démo 50/h', async () => {
    const { createUnsplashClient } = C('unsplash.js');
    const client = createUnsplashClient({ apiKey: 'CLE', fetchImpl: fauxFetch(reponse({ ok: false, status: 429 })) });
    await attendErreur(client.searchPhotos('x'), '50 requêtes/heure');
  });

  // ---------- 21. GIPHY ----------
  console.log('GIPHY');
  await test('searchGifs : api_key en paramètre + limit + rating', async () => {
    const { createGiphyClient } = C('giphy.js');
    const client = createGiphyClient({ apiKey: 'CLE-TEST', fetchImpl: fauxFetch({ pagination: { total_count: 1 }, data: [{ id: 'g1', title: 'Chat', url: 'https://giphy.com/gifs/g1', username: 'alice', images: { original: { url: 'https://media.giphy.com/g1.gif', width: '480', height: '270' }, fixed_width: { url: 'https://media.giphy.com/g1-200w.gif' }, fixed_width_small: { url: 'https://media.giphy.com/g1-100w.gif' } } }] }) });
    const r = await client.searchGifs('chat', { limit: 5 });
    const p = paramsDe(dernierAppel().url);
    assert.equal(p.get('api_key'), 'CLE-TEST');
    assert.equal(p.get('q'), 'chat');
    assert.equal(p.get('limit'), '5');
    assert.equal(p.get('rating'), 'g');
    assert.equal(r.resultats[0].url, 'https://media.giphy.com/g1.gif');
    assert.equal(r.resultats[0].type, 'gif');
  });
  await test('clé absente bloquée (factory)', () => synchroneErreur(() => C('giphy.js').createGiphyClient({}), 'Clé API GIPHY manquante'));
  await test('limit 51 bloqué (max 50)', async () => {
    const { createGiphyClient } = C('giphy.js');
    const client = createGiphyClient({ apiKey: 'CLE', fetchImpl: fauxFetch({ data: [] }) });
    await attendErreur(client.searchGifs('x', { limit: 51 }), 'limit');
  });
  await test('trendingGifs : endpoint /gifs/trending', async () => {
    const { createGiphyClient } = C('giphy.js');
    const client = createGiphyClient({ apiKey: 'CLE', fetchImpl: fauxFetch({ data: [] }) });
    await client.trendingGifs();
    assert.ok(dernierAppel().url.includes('/gifs/trending?'));
  });

  // ---------- 22. Coverr ----------
  console.log('Coverr');
  await test('searchVideos : x-api-key + filtre is_premium:false + page 0', async () => {
    const { createCoverrClient } = C('coverr.js');
    const client = createCoverrClient({ apiKey: 'CLE-TEST', fetchImpl: fauxFetch([{ id: 'v1', title: 'Coucher de soleil', is_premium: false, duration: 15, urls: { poster: 'https://storage.coverr.co/poster.jpg', mp4_preview: 'https://storage.coverr.co/preview.mp4' } }]) });
    const r = await client.searchVideos('sunset', { pageSize: 10 });
    const p = paramsDe(dernierAppel().url);
    assert.equal(new URL(dernierAppel().url).pathname, '/videos');
    assert.equal(p.get('query'), 'sunset');
    assert.equal(p.get('page'), '0');
    assert.equal(p.get('filter'), 'is_premium:false');
    assert.equal(dernierAppel().options.headers['x-api-key'], 'CLE-TEST');
    assert.equal(r.resultats[0].url, 'https://storage.coverr.co/preview.mp4');
    assert.equal(r.resultats[0].type, 'video');
  });
  await test('clé absente bloquée (factory)', () => synchroneErreur(() => C('coverr.js').createCoverrClient({}), 'Clé API Coverr manquante'));
  await test('recordDownload : PATCH /videos/:id/stats/downloads', async () => {
    const { createCoverrClient } = C('coverr.js');
    const client = createCoverrClient({ apiKey: 'CLE', fetchImpl: fauxFetch({}) });
    const ok = await client.recordDownload('v1');
    assert.equal(ok, true);
    assert.equal(dernierAppel().options.method, 'PATCH');
    assert.ok(dernierAppel().url.endsWith('/videos/v1/stats/downloads'));
  });
  await test('sort invalide bloqué', async () => {
    const { createCoverrClient } = C('coverr.js');
    const client = createCoverrClient({ apiKey: 'CLE', fetchImpl: fauxFetch([]) });
    await attendErreur(client.searchVideos('x', { sort: 'hasard' }), 'sort');
  });

  // ---------- 23. Cloudflare Workers AI ----------
  console.log('Cloudflare Workers AI');
  await test('generateImage : POST + Bearer + corps prompt/steps', async () => {
    const { createCloudflareWorkersAiClient } = C('cloudflare-workers-ai.js');
    const client = createCloudflareWorkersAiClient({ accountId: 'ACC123', apiToken: 'TOK456', fetchImpl: fauxFetch({ success: true, result: { image: 'iVBORw0KGgo=' } }) });
    const r = await client.generateImage('pochette album rouge et noir', { steps: 4, seed: 42 });
    const appel = dernierAppel();
    assert.equal(appel.url, 'https://api.cloudflare.com/client/v4/accounts/ACC123/ai/run/%40cf%2Fblack-forest-labs%2Fflux-1-schnell');
    assert.equal(appel.options.method, 'POST');
    assert.equal(appel.options.headers.Authorization, 'Bearer TOK456');
    const corps = JSON.parse(appel.options.body);
    assert.equal(corps.prompt, 'pochette album rouge et noir');
    assert.equal(corps.steps, 4);
    assert.equal(corps.seed, 42);
    assert.equal(r.imageBase64, 'iVBORw0KGgo=');
  });
  await test('accountId absent bloqué (factory)', () => synchroneErreur(() => C('cloudflare-workers-ai.js').createCloudflareWorkersAiClient({ apiToken: 'T' }), 'accountId'));
  await test('apiToken absent bloqué (factory)', () => synchroneErreur(() => C('cloudflare-workers-ai.js').createCloudflareWorkersAiClient({ accountId: 'A' }), 'apiToken'));
  await test('steps 9 bloqué (max 8)', async () => {
    const { createCloudflareWorkersAiClient } = C('cloudflare-workers-ai.js');
    const client = createCloudflareWorkersAiClient({ accountId: 'A', apiToken: 'T', fetchImpl: fauxFetch({}) });
    await attendErreur(client.generateImage('x', { steps: 9 }), 'steps');
  });
  await test('success=false : message d’erreur Cloudflare', async () => {
    const { createCloudflareWorkersAiClient } = C('cloudflare-workers-ai.js');
    const client = createCloudflareWorkersAiClient({ accountId: 'A', apiToken: 'T', fetchImpl: fauxFetch({ success: false, errors: [{ message: 'quota dépassé' }] }) });
    await attendErreur(client.generateImage('x'), 'quota dépassé');
  });

  // ---------- 24. Pexels ----------
  console.log('Pexels');
  await test('searchPhotos : URL /v1/search + Authorization brute', async () => {
    const { createPexelsClient } = C('pexels.js');
    const client = createPexelsClient({ apiKey: 'CLE-TEST', fetchImpl: fauxFetch({ total_results: 1, photos: [{ id: 1, alt: 'Nature', src: { large: 'https://images.pexels.com/large.jpg', medium: 'https://images.pexels.com/med.jpg', original: 'https://images.pexels.com/orig.jpg' }, url: 'https://www.pexels.com/photo/1', photographer: 'Alice', photographer_url: 'https://www.pexels.com/@alice', width: 4000, height: 3000 }] }) });
    const r = await client.searchPhotos('nature', { perPage: 15 });
    const p = paramsDe(dernierAppel().url);
    assert.equal(p.get('query'), 'nature');
    assert.equal(dernierAppel().options.headers.Authorization, 'CLE-TEST');
    assert.equal(r.resultats[0].auteur, 'Alice');
  });
  await test('clé absente bloquée (factory)', () => synchroneErreur(() => C('pexels.js').createPexelsClient({}), 'Clé API Pexels manquante'));
  await test('perPage 81 bloqué (max 80)', async () => {
    const { createPexelsClient } = C('pexels.js');
    const client = createPexelsClient({ apiKey: 'CLE', fetchImpl: fauxFetch({ photos: [] }) });
    await attendErreur(client.searchPhotos('x', { perPage: 81 }), 'perPage');
  });
  await test('searchVideos : nouvel endpoint /v1/videos/search', async () => {
    const { createPexelsClient } = C('pexels.js');
    const client = createPexelsClient({ apiKey: 'CLE', fetchImpl: fauxFetch({ total_results: 1, videos: [{ id: 2, duration: 10, width: 1920, height: 1080, url: 'https://www.pexels.com/video/2', image: 'https://images.pexels.com/thumb.jpg', user: { name: 'Bob', url: 'https://www.pexels.com/@bob' }, video_files: [{ link: 'https://videos.pexels.com/v.mp4', width: 1920, height: 1080 }], video_pictures: [{ picture: 'https://images.pexels.com/pic.jpg' }] }] }) });
    const r = await client.searchVideos('océan');
    assert.ok(dernierAppel().url.includes('/v1/videos/search?'));
    assert.equal(r.resultats[0].url, 'https://videos.pexels.com/v.mp4');
    assert.equal(r.resultats[0].type, 'video');
  });
  await test('429 : message FR limites 200/h et 20 000/mois', async () => {
    const { createPexelsClient } = C('pexels.js');
    const client = createPexelsClient({ apiKey: 'CLE', fetchImpl: fauxFetch(reponse({ ok: false, status: 429 })) });
    await attendErreur(client.searchPhotos('x'), '20 000 requêtes/mois');
  });

  // ---------- Registre ----------
  console.log('Registre connecteurs-images-design.js');
  await test('24 connecteurs, rangs 1–24 uniques et consécutifs', () => {
    assert.equal(REG.CONNECTEURS.length, 24);
    const rangs = REG.CONNECTEURS.map((c) => c.rangSimplicite).sort((a, b) => a - b);
    assert.deepEqual(rangs, Array.from({ length: 24 }, (_, i) => i + 1));
  });
  await test('chaque connecteur a id, nom, fichier, auth, limites, endpoints, activation, sources, siteSpecialiste', () => {
    for (const c of REG.CONNECTEURS) {
      for (const champ of ['id', 'nom', 'fichier', 'auth', 'limites', 'siteSpecialiste', 'tacheSpecialiste']) {
        assert.ok(c[champ], `${c.id} : champ « ${champ} » manquant`);
      }
      assert.ok(Array.isArray(c.endpoints) && c.endpoints.length > 0, `${c.id} : endpoints manquants`);
      assert.ok(Array.isArray(c.activation) && c.activation.length > 0, `${c.id} : activation manquante`);
      assert.ok(Array.isArray(c.sources) && c.sources.length > 0, `${c.id} : sources manquantes`);
      assert.ok(Array.isArray(c.sitesSecondaires), `${c.id} : sitesSecondaires manquant`);
      assert.equal(c.gratuit, true, `${c.id} : doit être gratuit`);
      assert.ok(!c.limites.includes('inconnu'), `${c.id} : limite non vérifiée`);
    }
  });
  await test('siteSpecialiste valide parmi les 16 sites (registre-16.json)', () => {
    for (const c of REG.CONNECTEURS) {
      assert.ok(REG.SITES_VALIDES.includes(c.siteSpecialiste), `${c.id} : siteSpecialiste « ${c.siteSpecialiste} » invalide`);
      for (const s of c.sitesSecondaires) assert.ok(REG.SITES_VALIDES.includes(s), `${c.id} : site secondaire « ${s} » invalide`);
    }
    assert.equal(REG.SITES_VALIDES.length, 16);
  });
  await test('18 connecteurs sans compte, 5 à clé gratuite, 1 à token', () => {
    assert.equal(REG.listSansCompte().length, 18);
    assert.equal(REG.CONNECTEURS.filter((c) => c.niveau === 'compte-gratuit-cle').length, 5);
    assert.equal(REG.CONNECTEURS.filter((c) => c.niveau === 'compte-gratuit-token').length, 1);
  });
  await test('sans-clé avant clé gratuite (rangs 1–18 sans compte)', () => {
    const tries = REG.listParSimplicite();
    for (let i = 0; i < 18; i++) assert.equal(tries[i].niveau, 'sans-compte', `rang ${i + 1} (${tries[i].id}) devrait être sans compte`);
    assert.equal(tries[23].id, 'pexels');
  });
  await test('Pexels bloqué (nouvelles clés en pause)', () => {
    const p = REG.getConnecteur('pexels');
    assert.equal(p.statut, 'bloque-nouvelle-cle');
    assert.ok(p.bloque.join(' ').includes('PAUSE'));
  });
  await test('listParSite(r3rproduction) contient pollinations, unsplash, cloudflare', () => {
    const ids = REG.listParSite('r3rproduction').map((c) => c.id);
    for (const attendu of ['pollinations', 'unsplash', 'cloudflare-workers-ai', 'met']) assert.ok(ids.includes(attendu), `r3rproduction devrait inclure ${attendu}`);
  });
  await test('listParSite(xchange) contient picsum, openverse, pixabay', () => {
    const ids = REG.listParSite('xchange').map((c) => c.id);
    for (const attendu of ['picsum', 'openverse', 'pixabay', 'coverr']) assert.ok(ids.includes(attendu), `xchange devrait inclure ${attendu}`);
  });
  await test('resume() : totaux cohérents', () => {
    const r = REG.resume();
    assert.equal(r.total, 24);
    assert.equal(r.sansCompte, 18);
    assert.equal(r.conducteur, 'omega-ai');
    assert.equal(r.bloques.length, 2); // pexels bloqué + loremflickr instable
    assert.ok(r.parSiteSpecialiste.find((e) => e.site === 'r3rproduction').connecteurs.length >= 5);
  });
  await test('aucun fichier client ne contient de clé en dur (motif API_KEY=…)', () => {
    const fs = require('node:fs');
    const clients = fs.readdirSync(path.join(DIR, 'clients')).filter((f) => f.endsWith('.js'));
    assert.ok(clients.length >= 24, `attendu ≥ 24 fichiers clients, trouvé ${clients.length}`);
    for (const f of clients) {
      const contenu = fs.readFileSync(path.join(DIR, 'clients', f), 'utf8');
      assert.ok(!/apiKey\s*=\s*['"][A-Za-z0-9]{10,}['"]/.test(contenu), `${f} : clé en dur suspecte`);
      assert.ok(!/sk-[A-Za-z0-9]{10,}/.test(contenu), `${f} : clé sk- en dur suspecte`);
    }
  });

  console.log(`\n${passees}/${total} tests réussis.`);
  if (passees !== total) { console.log('ÉCHEC : corrigez les tests en échec ci-dessus.'); process.exitCode = 1; }
  else { console.log('TOUS LES TESTS PASSENT — zéro réseau, zéro clé.'); }
})();
