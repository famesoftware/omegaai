'use strict';
/**
 * rss.js — RSS 2.0 / Atom générique (gratuit, sans clé, sans compte).
 * Aucune API, aucun quota : la seule limite est celle du site qui publie
 * le flux (respecter son robots.txt et ne pas le marteler — espacer les
 * lectures, ex. toutes les 15-60 min). Parseur minimal sans dépendance,
 * suffisant pour les flux de blogs / médias / communiqués de l'écosystème.
 * Limites honnêtes : pas de recherche plein texte, pas d'historique au-delà
 * de ce que le flux expose, certains flux tronquent le contenu.
 */
const { erreur, exigerChaine, exigerEntier, appelerTexte } = require('./_commun');

function nettoyerCdata(texte) {
  return String(texte || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim();
}
function texteSansBalises(texte) {
  return nettoyerCdata(texte).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}
function extraireBloc(bloc, balise) {
  // <balise ...>contenu</balise> ou <balise ... /> ; insensible à la casse, espaces et attributs.
  const re = new RegExp(`<${balise}(?:\\s[^>]*)?>([\\s\\S]*?)</${balise}>`, 'i');
  const m = bloc.match(re);
  return m ? nettoyerCdata(m[1]) : null;
}
function extraireLien(bloc) {
  // Atom : <link href="..." /> ; RSS : <link>url</link>
  const mHref = bloc.match(/<link[^>]*href=["']([^"']+)["'][^>]*\/?>/i);
  if (mHref) return mHref[1].trim();
  const lien = extraireBloc(bloc, 'link');
  return lien ? lien.trim() : null;
}
function extraireDate(bloc) {
  return extraireBloc(bloc, 'pubDate') || extraireBloc(bloc, 'published')
    || extraireBloc(bloc, 'updated') || extraireBloc(bloc, 'dc:date') || null;
}

/**
 * Parse un flux RSS 2.0 (<item>) ou Atom (<entry>). Pur, sans réseau.
 * @returns {{titre: string|null, lien: string|null, description: string|null, items: Array}}
 */
function parseFeed(xmlTexte) {
  const xml = exigerChaine(xmlTexte, 'contenu XML du flux');
  if (!/<(rss|feed)[\s>]/.test(xml)) {
    throw erreur('Flux RSS/Atom invalide : racine <rss> ou <feed> introuvable. Vérifier que l\'URL pointe bien vers un flux XML, pas une page HTML.');
  }
  const estAtom = /<feed[\s>]/.test(xml);
  const baliseItem = estAtom ? 'entry' : 'item';
  const titreFlux = extraireBloc(xml, 'title');
  const lienFlux = extraireLien(xml);
  const descriptionFlux = extraireBloc(xml, 'description') || extraireBloc(xml, 'subtitle');
  const items = [];
  const reItem = new RegExp(`<${baliseItem}(?:\\s[^>]*)?>([\\s\\S]*?)</${baliseItem}>`, 'gi');
  let m;
  while ((m = reItem.exec(xml)) !== null) {
    const bloc = m[1];
    const titre = extraireBloc(bloc, 'title');
    const lien = extraireLien(bloc);
    const description = extraireBloc(bloc, 'description') || extraireBloc(bloc, 'summary') || extraireBloc(bloc, 'content');
    const guid = extraireBloc(bloc, 'guid') || extraireBloc(bloc, 'id');
    const date = extraireDate(bloc);
    items.push({
      titre: titre ? texteSansBalises(titre) : null,
      lien,
      description: description ? texteSansBalises(description) : null,
      guid: guid ? texteSansBalises(guid) : null,
      date: date ? date.trim() : null,
    });
  }
  return {
    titre: titreFlux ? texteSansBalises(titreFlux) : null,
    lien: lienFlux,
    description: descriptionFlux ? texteSansBalises(descriptionFlux) : null,
    items,
  };
}

function createRssClient(options) {
  const opts = options || {};
  const fetchImpl = opts.fetchImpl || null;

  return {
    id: 'rss',
    parseFeed,
    /** Télécharge puis parse un flux. URL http(s) uniquement. */
    async fetchFeed(feedUrl, params) {
      const url = exigerChaine(feedUrl, 'URL du flux RSS/Atom');
      if (!/^https?:\/\/.+/i.test(url)) {
        throw erreur(`URL de flux invalide : « ${url} » (http:// ou https:// requis).`);
      }
      const p = params || {};
      const maxItems = p.maxItems === undefined ? 20 : exigerEntier(p.maxItems, 'maxItems', 1, 100);
      const xml = await appelerTexte(fetchImpl, url, { headers: { Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' } }, 'RSS/Atom');
      const flux = parseFeed(xml);
      flux.items = flux.items.slice(0, maxItems);
      return flux;
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createRssClient, parseFeed };
}
