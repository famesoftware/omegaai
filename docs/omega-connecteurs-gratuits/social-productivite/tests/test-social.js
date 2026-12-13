'use strict';
/**
 * test-social.js — Tests des connecteurs gratuits social/productivité.
 * Exécuter : node tests/test-social.js  (depuis social-productivite/)
 * ZÉRO réseau, ZÉRO clé : fetch simulé partout.
 * Vérifie pour chaque client : URLs construites exactes, blocage quand un
 * paramètre manque, gestion d'erreur (404/429/403), refus explicite des
 * accès fermés (Reddit sans auth, publication Nostr / DEV.to sans clé…).
 */
const assert = require('node:assert/strict');
const { construireUrl } = require('../clients/_commun');
const { createGithubClient } = require('../clients/github');
const { createMastodonClient } = require('../clients/mastodon');
const { createRedditClient } = require('../clients/reddit');
const { createRssClient, parseFeed } = require('../clients/rss');
const { createTelegramClient } = require('../clients/telegram');
const { createBlueskyClient } = require('../clients/bluesky');
const { createNotionClient } = require('../clients/notion');
const { createTrelloClient } = require('../clients/trello');
const { createDiscordClient } = require('../clients/discord');
const { createPublicationOrganiqueClient } = require('../clients/publication-organique');
const { createHackerNewsClient } = require('../clients/hackernews');
const { createDevToClient } = require('../clients/devto');
const { createWikipediaClient } = require('../clients/wikipedia');
const { createStackExchangeClient } = require('../clients/stackexchange');
const { createLemmyClient } = require('../clients/lemmy');
const { createGitlabClient } = require('../clients/gitlab');
const { createSlackClient } = require('../clients/slack');
const { createTodoistClient } = require('../clients/todoist');
const { createAsanaClient } = require('../clients/asana');
const { createAirtableClient } = require('../clients/airtable');
const { createMatrixClient } = require('../clients/matrix');
const { createNostrClient } = require('../clients/nostr');
const { CONNECTEURS_SOCIAL, SITES_16, getConnecteur, listerParSite, listerSansCle } = require('../connecteurs-social');

// ── Mock fetch ────────────────────────────────────────────────────────────
function reponseJson(donnees, status) {
  const s = status === undefined ? 200 : status;
  return {
    ok: s >= 200 && s < 300, status: s,
    headers: { get: () => null },
    json: async () => donnees,
    text: async () => (typeof donnees === 'string' ? donnees : JSON.stringify(donnees)),
  };
}
function reponseTexte(texte, status) {
  const s = status === undefined ? 200 : status;
  return {
    ok: s >= 200 && s < 300, status: s,
    headers: { get: () => null },
    json: async () => { throw new Error('pas du JSON'); },
    text: async () => texte,
  };
}

/** Crée un fetch simulé : handler(url, options) → réponse. Journalise les appels. */
function creerMock(handler) {
  const journal = [];
  const fetchImpl = async (url, options) => {
    journal.push({ url, options: options || {} });
    return handler(String(url), options || {});
  };
  fetchImpl.journal = journal;
  fetchImpl.dernierUrl = () => journal[journal.length - 1].url;
  fetchImpl.dernierCorps = () => JSON.parse(journal[journal.length - 1].options.body || '{}');
  return fetchImpl;
}
/** Mock générique : renvoie `donnees` pour toute URL (sauf routes spéciales). */
function mockSimple(donnees) {
  return creerMock(() => reponseJson(donnees));
}

const TOKEN_TELEGRAM = `123456789:${'A'.repeat(35)}`;
const URL_DISCORD = `https://discord.com/api/webhooks/123456789012345678/${'A'.repeat(30)}`;
const URL_SLACK = 'https://hooks.slack.com/services/TEAMID/CHANNELID/TOKENTEST';

// ── Runner ────────────────────────────────────────────────────────────────
let passes = 0;
let echecs = 0;
const echecsListe = [];

async function test(nom, fn) {
  try {
    await fn();
    passes += 1;
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs += 1;
    echecsListe.push(`${nom} — ${e.message}`);
    console.log(`  ✗ ${nom}\n    → ${e.message}`);
  }
}

async function rejette(promesse, morceau) {
  await assert.rejects(promesse, (e) => {
    assert.ok(e.message.includes(morceau), `message « ${e.message} » ne contient pas « ${morceau} »`);
    return true;
  });
}

async function main() {
  console.log('Tests connecteurs social / productivité — OMEGA AI (fetch simulé, zéro réseau)');
  console.log('─'.repeat(70));

  console.log('\n[ _commun ]');
  await test('construireUrl garde le chemin de la base (/v1, /api/v3…)', () => {
    assert.equal(construireUrl('https://api.notion.com/v1', '/pages/abc'), 'https://api.notion.com/v1/pages/abc');
    assert.equal(construireUrl('https://api.telegram.org/botTOKEN', '/sendMessage'), 'https://api.telegram.org/botTOKEN/sendMessage');
    assert.equal(construireUrl('https://lemmy.world/api/v3', '/post/list', { limit: 20 }), 'https://lemmy.world/api/v3/post/list?limit=20');
  });

  console.log('\n[ github — rang 6 ]');
  await test('getRepo : URL exacte', async () => {
    const f = mockSimple({ full_name: 'thefamecorporation/thefamecorporation' });
    const c = createGithubClient({ fetchImpl: f });
    const r = await c.getRepo('thefamecorporation', 'thefamecorporation');
    assert.equal(f.dernierUrl(), 'https://api.github.com/repos/thefamecorporation/thefamecorporation');
    assert.equal(r.full_name, 'thefamecorporation/thefamecorporation');
  });
  await test('listIssues : URL + state=open + per_page', async () => {
    const f = mockSimple([]);
    const c = createGithubClient({ fetchImpl: f });
    await c.listIssues('o', 'r', { per_page: 5 });
    assert.ok(f.dernierUrl().includes('/repos/o/r/issues?state=open&per_page=5'), f.dernierUrl());
  });
  await test('getRepo bloque sans owner', async () => {
    const c = createGithubClient({ fetchImpl: mockSimple({}) });
    await rejette(c.getRepo('', 'r'), 'owner');
  });
  await test('getRepo bloque un owner invalide', async () => {
    const c = createGithubClient({ fetchImpl: mockSimple({}) });
    await rejette(c.getRepo('a/b', 'r'), 'owner');
  });
  await test('404 → erreur française « introuvable »', async () => {
    const f = creerMock(() => reponseJson({ message: 'Not Found' }, 404));
    const c = createGithubClient({ fetchImpl: f });
    await rejette(c.getRepo('o', 'r'), 'introuvable');
  });
  await test('searchRepos exige une requête', async () => {
    const c = createGithubClient({ fetchImpl: mockSimple({}) });
    await rejette(c.searchRepos('  '), 'query');
  });

  console.log('\n[ mastodon — rang 8 ]');
  await test('publicTimeline : URL exacte, sans auth', async () => {
    const f = mockSimple([]);
    const c = createMastodonClient({ fetchImpl: f });
    await c.publicTimeline({ limit: 5 });
    assert.equal(f.dernierUrl(), 'https://mastodon.social/api/v1/timelines/public?limit=5');
  });
  await test('hashtagTimeline : URL exacte, # retiré', async () => {
    const f = mockSimple([]);
    const c = createMastodonClient({ fetchImpl: f });
    await c.hashtagTimeline('#musique');
    assert.equal(f.dernierUrl(), 'https://mastodon.social/api/v1/timelines/tag/musique?limit=20');
  });
  await test('instance invalide rejetée à la création', () => {
    assert.throws(() => createMastodonClient({ instance: 'https://mastodon.social/x' }), /instance Mastodon invalide/);
  });
  await test('postStatus sans token : bloqué, message OAuth', async () => {
    const c = createMastodonClient({ fetchImpl: mockSimple({}) });
    await rejette(c.postStatus('bonjour'), 'OAuth requis');
  });
  await test('429 → erreur « limite de débit »', async () => {
    const f = creerMock(() => reponseJson({}, 429));
    const c = createMastodonClient({ fetchImpl: f });
    await rejette(c.publicTimeline(), 'limite de débit');
  });

  console.log('\n[ reddit — rang 22 : JSON public FERMÉ ]');
  await test('lireSansAuthentification refuse explicitement (28 mai 2026)', async () => {
    const c = createRedditClient({ fetchImpl: mockSimple({}) });
    await rejette(c.lireSansAuthentification('music'), '28 mai 2026');
  });
  await test('getAccessToken : POST + Basic', async () => {
    const f = mockSimple({ access_token: 'TOK', token_type: 'bearer' });
    const c = createRedditClient({ fetchImpl: f, clientId: 'id123', clientSecret: 'sec456' });
    const r = await c.getAccessToken();
    assert.equal(f.dernierUrl(), 'https://www.reddit.com/api/v1/access_token');
    assert.ok(String(f.journal[0].options.headers.Authorization).startsWith('Basic '));
    assert.equal(r.access_token, 'TOK');
  });
  await test('getAccessToken bloque sans identifiants', async () => {
    const c = createRedditClient({ fetchImpl: mockSimple({}) });
    await rejette(c.getAccessToken(), 'OAuth requis');
  });
  await test('getSubredditPosts bloque sans token + subreddit invalide', async () => {
    const c = createRedditClient({ fetchImpl: mockSimple({}), clientId: 'i', clientSecret: 's' });
    await rejette(c.getSubredditPosts('music', {}, null), 'accessToken OAuth obligatoire');
    await rejette(c.getSubredditPosts('a-b', {}, 'TOK'), 'subreddit invalide');
  });
  await test('getSubredditPosts : URL oauth exacte', async () => {
    const f = mockSimple({ data: {} });
    const c = createRedditClient({ fetchImpl: f, clientId: 'i', clientSecret: 's' });
    await c.getSubredditPosts('music', { sort: 'hot', limit: 5 }, 'TOK');
    assert.equal(f.dernierUrl(), 'https://oauth.reddit.com/r/music/hot?limit=5');
  });

  console.log('\n[ rss — rang 1 ]');
  const XML_RSS = '<?xml version="1.0"?><rss version="2.0"><channel><title>Blog Fame</title><link>https://exemple.ca</link><item><title>Sortie EP</title><link>https://exemple.ca/ep</link><pubDate>Mon, 08 Dec 2026 00:00:00 GMT</pubDate><description><![CDATA[Un nouvel EP.]]></description></item></channel></rss>';
  const XML_ATOM = '<feed xmlns="http://www.w3.org/2005/Atom"><title>Actu</title><entry><title>Article 1</title><link href="https://exemple.ca/a1"/><updated>2026-12-08T00:00:00Z</updated><summary>Résumé.</summary></entry></feed>';
  await test('parseFeed RSS : titre, lien, date, item', () => {
    const flux = parseFeed(XML_RSS);
    assert.equal(flux.titre, 'Blog Fame');
    assert.equal(flux.items.length, 1);
    assert.equal(flux.items[0].titre, 'Sortie EP');
    assert.equal(flux.items[0].lien, 'https://exemple.ca/ep');
    assert.equal(flux.items[0].description, 'Un nouvel EP.');
  });
  await test('parseFeed Atom : entry + link href', () => {
    const flux = parseFeed(XML_ATOM);
    assert.equal(flux.items.length, 1);
    assert.equal(flux.items[0].lien, 'https://exemple.ca/a1');
    assert.equal(flux.items[0].titre, 'Article 1');
  });
  await test('parseFeed refuse le HTML / XML invalide', () => {
    assert.throws(() => parseFeed('<html><body>pas un flux</body></html>'), /Flux RSS\/Atom invalide/);
  });
  await test('fetchFeed : URL exacte + maxItems', async () => {
    const f = creerMock(() => reponseTexte(XML_RSS));
    const c = createRssClient({ fetchImpl: f });
    const flux = await c.fetchFeed('https://exemple.ca/flux.xml', { maxItems: 1 });
    assert.equal(f.dernierUrl(), 'https://exemple.ca/flux.xml');
    assert.equal(flux.items.length, 1);
  });
  await test('fetchFeed refuse une URL non http(s)', async () => {
    const c = createRssClient({ fetchImpl: mockSimple({}) });
    await rejette(c.fetchFeed('ftp://exemple.ca/flux'), 'http:// ou https://');
  });

  console.log('\n[ telegram — rang 14 ]');
  await test('création bloque sans token', () => {
    assert.throws(() => createTelegramClient({}), /token de bot obligatoire/);
  });
  await test('création refuse un token mal formé', () => {
    assert.throws(() => createTelegramClient({ token: 'pasuntoken' }), /Token Telegram invalide/);
  });
  await test('sendMessage : URL + corps exacts', async () => {
    const f = mockSimple({ ok: true, result: { message_id: 1 } });
    const c = createTelegramClient({ fetchImpl: f, token: TOKEN_TELEGRAM });
    await c.sendMessage('12345', 'Bonjour OMEGA');
    assert.equal(f.dernierUrl(), `https://api.telegram.org/bot${TOKEN_TELEGRAM}/sendMessage`);
    assert.deepEqual(f.dernierCorps(), { chat_id: 12345, text: 'Bonjour OMEGA' });
  });
  await test('sendMessage refuse > 4096 caractères', async () => {
    const c = createTelegramClient({ fetchImpl: mockSimple({}), token: TOKEN_TELEGRAM });
    await rejette(c.sendMessage('1', 'x'.repeat(4097)), '4 096 caractères');
  });
  await test('getMe : URL exacte', async () => {
    const f = mockSimple({ ok: true, result: { username: 'omega_bot' } });
    const c = createTelegramClient({ fetchImpl: f, token: TOKEN_TELEGRAM });
    await c.getMe();
    assert.equal(f.dernierUrl(), `https://api.telegram.org/bot${TOKEN_TELEGRAM}/getMe`);
  });

  console.log('\n[ bluesky — rang 9 ]');
  await test('getProfile public : URL exacte', async () => {
    const f = mockSimple({ handle: 'stevefame.bsky.social' });
    const c = createBlueskyClient({ fetchImpl: f });
    await c.getProfile('stevefame.bsky.social');
    assert.equal(f.dernierUrl(), 'https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=stevefame.bsky.social');
  });
  await test('getAuthorFeed : URL exacte', async () => {
    const f = mockSimple({ feed: [] });
    const c = createBlueskyClient({ fetchImpl: f });
    await c.getAuthorFeed('alice.bsky.social', { limit: 5 });
    assert.equal(f.dernierUrl(), 'https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=alice.bsky.social&limit=5');
  });
  await test('getTimeline sans auth : bloqué', async () => {
    const c = createBlueskyClient({ fetchImpl: mockSimple({}) });
    await rejette(c.getTimeline(), 'authentification requise');
  });
  await test('createPost refuse > 300 caractères', async () => {
    const c = createBlueskyClient({ fetchImpl: mockSimple({}), identifier: 'a.bsky.social', appPassword: 'xxxx-xxxx' });
    await rejette(c.createPost('x'.repeat(301)), '300 caractères');
  });

  console.log('\n[ notion — rang 15 ]');
  await test('création bloque sans token', () => {
    assert.throws(() => createNotionClient({}), /token d'intégration obligatoire/);
  });
  await test('getPage : URL exacte + en-têtes', async () => {
    const f = mockSimple({ object: 'page' });
    const c = createNotionClient({ fetchImpl: f, token: 'secret_abc' });
    await c.getPage('a'.repeat(32));
    assert.equal(f.dernierUrl(), `https://api.notion.com/v1/pages/${'a'.repeat(32)}`);
    assert.equal(f.journal[0].options.headers.Authorization, 'Bearer secret_abc');
    assert.equal(f.journal[0].options.headers['Notion-Version'], '2022-06-28');
  });
  await test('queryDatabase : POST + page_size', async () => {
    const f = mockSimple({ results: [] });
    const c = createNotionClient({ fetchImpl: f, token: 'secret_abc' });
    await c.queryDatabase('b'.repeat(32), { page_size: 5 });
    assert.equal(f.journal[0].options.method, 'POST');
    assert.equal(f.dernierCorps().page_size, 5);
  });

  console.log('\n[ trello — rang 16 ]');
  await test('création bloque sans clé/token', () => {
    assert.throws(() => createTrelloClient({ key: 'k' }), /clé API.*token|token utilisateur/);
  });
  await test('getBoards : URL avec key + token', async () => {
    const f = mockSimple([]);
    const c = createTrelloClient({ fetchImpl: f, key: 'CLE', token: 'TOK' });
    await c.getBoards();
    assert.ok(f.dernierUrl().startsWith('https://api.trello.com/1/members/me/boards?'), f.dernierUrl());
    assert.ok(f.dernierUrl().includes('key=CLE') && f.dernierUrl().includes('token=TOK'));
  });

  console.log('\n[ discord — rang 12 ]');
  await test('création refuse une URL non-webhook', () => {
    assert.throws(() => createDiscordClient({ webhookUrl: 'https://exemple.ca/hook' }), /URL de webhook Discord invalide/);
  });
  await test('sendMessage 204 → { ok: true, envoye: true }', async () => {
    const f = creerMock(() => ({ ok: true, status: 204, headers: { get: () => null }, json: async () => { throw new Error('vide'); }, text: async () => '' }));
    const c = createDiscordClient({ fetchImpl: f, webhookUrl: URL_DISCORD });
    const r = await c.sendMessage({ content: 'Alerte OMEGA' });
    assert.deepEqual(r, { ok: true, envoye: true });
    assert.equal(f.dernierUrl(), URL_DISCORD);
  });
  await test('sendMessage refuse le vide et > 2000 caractères', async () => {
    const c = createDiscordClient({ fetchImpl: mockSimple({}), webhookUrl: URL_DISCORD });
    await rejette(c.sendMessage({}), 'content ou embeds');
    await rejette(c.sendMessage({ content: 'x'.repeat(2001) }), '2 000 caractères');
  });

  console.log('\n[ publication-organique — rang 11 ]');
  await test('preparerPublication valide → canaux Muse', () => {
    const c = createPublicationOrganiqueClient();
    const r = c.preparerPublication({ texte: 'Nouvelle sortie !', reseaux: ['facebook', 'instagram'], hashtags: ['R3R', 'musique'] });
    assert.equal(r.statut, 'brouillon-valide');
    assert.equal(r.canaux[0].via, 'Connecteur Muse facebook_cli (déjà connecté)');
    assert.deepEqual(r.hashtags, ['R3R', 'musique']);
  });
  await test('Instagram > 2200 caractères bloqué', () => {
    const c = createPublicationOrganiqueClient();
    assert.throws(() => c.preparerPublication({ texte: 'x'.repeat(2201), reseaux: ['instagram'] }), /2 200 caractères/);
  });
  await test('réseau inconnu bloqué ; publier() refuse directement', async () => {
    const c = createPublicationOrganiqueClient();
    assert.throws(() => c.preparerPublication({ texte: 'x', reseaux: ['tiktok'] }), /Réseau inconnu/);
    await rejette(c.publier(), 'Publication directe impossible');
  });

  console.log('\n[ hackernews — rang 2 ]');
  await test('topStories : IDs puis items', async () => {
    const f = creerMock((url) => {
      if (url.includes('topstories.json')) return reponseJson([111, 222]);
      if (url.includes('/item/111.json')) return reponseJson({ id: 111, title: 'A' });
      if (url.includes('/item/222.json')) return reponseJson({ id: 222, title: 'B' });
      return reponseJson(null, 404);
    });
    const c = createHackerNewsClient({ fetchImpl: f });
    const items = await c.topStories({ limit: 2 });
    assert.equal(items.length, 2);
    assert.equal(items[0].title, 'A');
    assert.ok(f.journal[0].url.includes('topstories.json'));
  });
  await test('search : URL Algolia exacte', async () => {
    const f = mockSimple({ hits: [] });
    const c = createHackerNewsClient({ fetchImpl: f });
    await c.search('omega ai', { hitsPerPage: 5 });
    assert.equal(f.dernierUrl(), 'https://hn.algolia.com/api/v1/search?query=omega+ai&hitsPerPage=5');
  });

  console.log('\n[ devto — rang 4 ]');
  await test('listArticles : URL exacte', async () => {
    const f = mockSimple([]);
    const c = createDevToClient({ fetchImpl: f });
    await c.listArticles({ tag: 'javascript', per_page: 5 });
    assert.equal(f.dernierUrl(), 'https://dev.to/api/articles?per_page=5&tag=javascript');
  });
  await test('createArticle sans clé : bloqué', async () => {
    const c = createDevToClient({ fetchImpl: mockSimple({}) });
    await rejette(c.createArticle({ title: 'T', body_markdown: 'B' }), 'api-key requise');
  });

  console.log('\n[ wikipedia — rang 3 ]');
  await test('getSummary FR : URL exacte', async () => {
    const f = mockSimple({ title: 'Python' });
    const c = createWikipediaClient({ fetchImpl: f, langue: 'fr' });
    await c.getSummary('Python');
    assert.equal(f.dernierUrl(), 'https://fr.wikipedia.org/api/rest_v1/page/summary/Python');
  });
  await test('search : URL Action API', async () => {
    const f = mockSimple({ query: {} });
    const c = createWikipediaClient({ fetchImpl: f, langue: 'en' });
    await c.search('Fame', { limit: 5 });
    assert.ok(f.dernierUrl().includes('/w/api.php?action=query&list=search&srsearch=Fame&srlimit=5&format=json'), f.dernierUrl());
  });
  await test('langue invalide rejetée', () => {
    assert.throws(() => createWikipediaClient({ langue: 'français' }), /Langue Wikipedia invalide/);
  });

  console.log('\n[ stackexchange — rang 10 ]');
  await test('listQuestions : URL exacte, site par défaut', async () => {
    const f = mockSimple({ items: [], quota_remaining: 299 });
    const c = createStackExchangeClient({ fetchImpl: f });
    await c.listQuestions({ tagged: 'javascript', pagesize: 5 });
    assert.equal(f.dernierUrl(), 'https://api.stackexchange.com/2.3/questions?order=desc&sort=activity&site=stackoverflow&pagesize=5&tagged=javascript');
  });

  console.log('\n[ lemmy — rang 5 ]');
  await test('listPosts : URL exacte', async () => {
    const f = mockSimple({ posts: [] });
    const c = createLemmyClient({ fetchImpl: f });
    await c.listPosts({ community_name: 'musique', sort: 'Hot', limit: 10 });
    assert.equal(f.dernierUrl(), 'https://lemmy.world/api/v3/post/list?limit=10&community_name=musique&sort=Hot');
  });
  await test('listPosts refuse limit > 50 (lemmy.world)', async () => {
    const c = createLemmyClient({ fetchImpl: mockSimple({}) });
    await rejette(c.listPosts({ limit: 100 }), 'limit');
  });
  await test('getSite : URL exacte', async () => {
    const f = mockSimple({ site_view: {} });
    const c = createLemmyClient({ fetchImpl: f });
    await c.getSite();
    assert.equal(f.dernierUrl(), 'https://lemmy.world/api/v3/site');
  });

  console.log('\n[ gitlab — rang 7 ]');
  await test('listPublicProjects : URL exacte', async () => {
    const f = mockSimple([]);
    const c = createGitlabClient({ fetchImpl: f });
    await c.listPublicProjects({ per_page: 5 });
    assert.equal(f.dernierUrl(), 'https://gitlab.com/api/v4/projects?visibility=public&per_page=5');
  });
  await test('getProject encode le chemin groupe/projet', async () => {
    const f = mockSimple({ id: 1 });
    const c = createGitlabClient({ fetchImpl: f });
    await c.getProject('groupe/projet');
    assert.equal(f.dernierUrl(), 'https://gitlab.com/api/v4/projects/groupe%2Fprojet');
  });

  console.log('\n[ slack — rang 13 ]');
  await test('création refuse une URL non-Slack', () => {
    assert.throws(() => createSlackClient({ webhookUrl: 'https://exemple.ca/x' }), /URL de webhook Slack invalide/);
  });
  await test('sendMessage → « ok »', async () => {
    const f = creerMock(() => reponseTexte('ok'));
    const c = createSlackClient({ fetchImpl: f, webhookUrl: URL_SLACK });
    const r = await c.sendMessage({ text: 'Alerte OMEGA' });
    assert.deepEqual(r, { ok: true, envoye: true });
    assert.equal(f.dernierUrl(), URL_SLACK);
  });
  await test('sendMessage refuse sans text', async () => {
    const c = createSlackClient({ fetchImpl: mockSimple({}), webhookUrl: URL_SLACK });
    await rejette(c.sendMessage({}), 'text');
  });

  console.log('\n[ todoist — rang 17 ]');
  await test('création bloque sans token', () => {
    assert.throws(() => createTodoistClient({}), /token personnel obligatoire/);
  });
  await test('listTasks : URL exacte + Bearer', async () => {
    const f = mockSimple({ results: [] });
    const c = createTodoistClient({ fetchImpl: f, token: 'TOK' });
    await c.listTasks({ filter: 'today' });
    assert.equal(f.dernierUrl(), 'https://api.todoist.com/api/v1/tasks?filter=today');
    assert.equal(f.journal[0].options.headers.Authorization, 'Bearer TOK');
  });
  await test('createTask exige content', async () => {
    const c = createTodoistClient({ fetchImpl: mockSimple({}), token: 'TOK' });
    await rejette(c.createTask({}), 'content');
  });

  console.log('\n[ asana — rang 18 ]');
  await test('création bloque sans token', () => {
    assert.throws(() => createAsanaClient({}), /token personnel obligatoire/);
  });
  await test('createTask : POST + data.name', async () => {
    const f = mockSimple({ data: { gid: '1' } });
    const c = createAsanaClient({ fetchImpl: f, token: 'TOK' });
    await c.createTask({ name: 'Sortie EP', projects: ['123'] });
    assert.equal(f.dernierUrl(), 'https://app.asana.com/api/1.0/tasks');
    assert.equal(f.dernierCorps().data.name, 'Sortie EP');
  });

  console.log('\n[ airtable — rang 19 ]');
  await test('création bloque sans token ; baseId validé', () => {
    assert.throws(() => createAirtableClient({ baseId: `app${'A'.repeat(14)}` }), /token personnel obligatoire/);
    assert.throws(() => createAirtableClient({ token: 'TOK', baseId: 'mauvaise' }), /baseId Airtable invalide/);
  });
  await test('listRecords : URL exacte', async () => {
    const f = mockSimple({ records: [] });
    const baseId = `app${'A'.repeat(14)}`;
    const c = createAirtableClient({ fetchImpl: f, token: 'TOK', baseId });
    await c.listRecords('Suivi', { maxRecords: 5 });
    assert.equal(f.dernierUrl(), `https://api.airtable.com/v0/${baseId}/Suivi?maxRecords=5`);
  });
  await test('createRecords refuse > 10 enregistrements', async () => {
    const baseId = `app${'A'.repeat(14)}`;
    const c = createAirtableClient({ fetchImpl: mockSimple({}), token: 'TOK', baseId });
    await rejette(c.createRecords('T', Array.from({ length: 11 }, () => ({ fields: {} }))), '1 à 10 enregistrements');
  });

  console.log('\n[ matrix — rang 20 ]');
  await test('listPublicRooms : POST sans auth, URL exacte', async () => {
    const f = mockSimple({ chunk: [] });
    const c = createMatrixClient({ fetchImpl: f });
    await c.listPublicRooms({ limit: 10 });
    assert.equal(f.dernierUrl(), 'https://matrix.org/_matrix/client/v3/publicRooms');
    assert.equal(f.journal[0].options.method, 'POST');
  });
  await test('getRoomMessages sans token : bloqué (login d\'abord)', async () => {
    const c = createMatrixClient({ fetchImpl: mockSimple({}) });
    await rejette(c.getRoomMessages('!abc:matrix.org'), 'accessToken requis');
  });
  await test('login : URL + corps exacts', async () => {
    const f = mockSimple({ access_token: 'TOK' });
    const c = createMatrixClient({ fetchImpl: f });
    await c.login({ user: '@steve:matrix.org', password: 'secret' });
    assert.equal(f.dernierUrl(), 'https://matrix.org/_matrix/client/v3/login');
    assert.equal(f.dernierCorps().type, 'm.login.password');
  });

  console.log('\n[ nostr — rang 21 ]');
  await test('buildReq : message REQ NIP-01 valide', () => {
    const c = createNostrClient({});
    const msg = JSON.parse(c.buildReq('sub1', { kinds: [1], limit: 10 }));
    assert.deepEqual(msg, ['REQ', 'sub1', { kinds: [1], limit: 10 }]);
  });
  await test('buildReq refuse des authors non-hex', () => {
    const c = createNostrClient({});
    assert.throws(() => c.buildReq('s', { authors: ['pasuneclé'] }), /authors/);
  });
  await test('validerEvenement : OK puis champ manquant refusé', () => {
    const c = createNostrClient({});
    const ev = { id: 'x', pubkey: 'a'.repeat(64), created_at: 1, kind: 1, tags: [], content: 'bonjour', sig: 's' };
    assert.equal(c.validerEvenement(ev), true);
    assert.throws(() => c.validerEvenement({ ...ev, sig: undefined }), /sig/);
  });
  await test('publier() refuse : signature requise, jamais en code', async () => {
    const c = createNostrClient({});
    await rejette(c.publier(), 'signature Schnorr');
  });
  await test('relais non-wss refusé', () => {
    assert.throws(() => createNostrClient({ relais: ['https://relay.damus.io'] }), /Relais Nostr invalide/);
  });

  console.log('\n[ registre — connecteurs-social.js ]');
  await test('28 entrées, rangs 1 à 28 uniques et triés', () => {
    assert.equal(CONNECTEURS_SOCIAL.length, 28);
    const rangs = CONNECTEURS_SOCIAL.map((c) => c.rang);
    assert.deepEqual(rangs, Array.from({ length: 28 }, (_, i) => i + 1));
  });
  await test('chaque entrée a un siteSpecialiste parmi les 16 slugs', () => {
    for (const c of CONNECTEURS_SOCIAL) {
      assert.ok(c.siteSpecialiste && SITES_16.includes(c.siteSpecialiste.slug), `${c.id} : siteSpecialiste invalide`);
      assert.ok(c.siteSpecialiste.tacheAidee, `${c.id} : tacheAidee manquante`);
    }
  });
  await test('les 10 premiers sont sans clé ; Reddit n\'en fait pas partie', () => {
    const sansCle = listerSansCle();
    assert.ok(sansCle.every((c) => c.sansCle === true));
    assert.ok(!sansCle.some((c) => c.id === 'reddit'), 'Reddit ne doit pas être en sans-clé');
    assert.equal(getConnecteur('reddit').niveau, 5);
    assert.ok(getConnecteur('reddit').limites.includes('28 mai 2026'));
  });
  await test('rattachements clés : relay, xchange, famesoftware, bunkers, business', () => {
    assert.equal(getConnecteur('github').siteSpecialiste.slug, 'famesoftware');
    assert.equal(getConnecteur('telegram').siteSpecialiste.slug, 'relay');
    assert.equal(getConnecteur('publication-organique').siteSpecialiste.slug, 'relay');
    assert.equal(getConnecteur('mastodon').siteSpecialiste.slug, 'xchange');
    assert.equal(getConnecteur('wikipedia').siteSpecialiste.slug, 'bunkers-os-zeta');
    assert.equal(getConnecteur('notion').siteSpecialiste.slug, 'business-ultimum');
    assert.ok(listerParSite('relay').length >= 9, 'Relay doit avoir au moins 9 connecteurs');
    assert.ok(listerParSite('xchange').length >= 4, 'XchanGe doit avoir au moins 4 connecteurs');
    assert.ok(listerParSite('bunkers-os-zeta').length >= 4);
    assert.ok(listerParSite('business-ultimum').length >= 5);
    assert.ok(listerParSite('famesoftware').length >= 2);
  });
  await test('aucun client pour les rangs bloqués/payants (23-28)', () => {
    for (const c of CONNECTEURS_SOCIAL.filter((x) => x.niveau === 6)) {
      assert.equal(c.client, null, `${c.id} ne doit pas avoir de client`);
    }
  });

  console.log('\n' + '─'.repeat(70));
  console.log(`Résultat : ${passes} réussis, ${echecs} échoués.`);
  if (echecs > 0) {
    console.log('Échecs :');
    for (const e of echecsListe) console.log(`  - ${e}`);
    process.exitCode = 1;
  } else {
    console.log('Tous les tests passent. Zéro réseau, zéro clé.');
  }
}

main().catch((e) => {
  console.error('Erreur fatale du fichier de test :', e);
  process.exit(1);
});
