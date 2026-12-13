/**
 * themealdb.js — Connecteur recettes TheMealDB pour OMEGA AI.
 * Gratuit, sans inscription. Clé publique de test « 1 » dans le chemin
 * (clé partagée, pas une clé personnelle — aucune clé en dur à protéger).
 * Limite vérifiée le 8 déc. 2026 : aucune limite publiée pour la clé de
 * test ; clé partagée = peut être limitée sans prévenir. Une clé de
 * supporter (Patreon) débloque les fins de base complètes, le multi-
 * ingrédient et l'usage commercial.
 * PIÈGE : une recherche sans résultat renvoie HTTP 200 avec {"meals":null}
 * (et non un tableau vide) — ce client traduit en erreur INTROUVABLE.
 * Ingrédients : 20 champs plats strIngredient1..20 + strMeasure1..20.
 * Endpoints vérifiés (clé de test 1) :
 *   - https://www.themealdb.com/api/json/v1/1/search.php?s=..
 *   - https://www.themealdb.com/api/json/v1/1/lookup.php?i=..
 *   - https://www.themealdb.com/api/json/v1/1/random.php
 *   - https://www.themealdb.com/api/json/v1/1/filter.php?c=..|a=..|i=..
 *   - https://www.themealdb.com/api/json/v1/1/categories.php
 * Docs : https://www.themealdb.com/api.php
 */

'use strict';

const {
  ErreurConnecteur,
  exiger,
  construireUrl,
  appelerJson,
} = require('./_http.js');

const ID = 'themealdb';
const BASE = 'https://www.themealdb.com/api/json/v1/1';

function normaliserRepas(m) {
  const ingredients = [];
  for (let i = 1; i <= 20; i++) {
    const nom = m[`strIngredient${i}`];
    const mesure = m[`strMeasure${i}`];
    if (nom && String(nom).trim()) {
      ingredients.push({ ingredient: String(nom).trim(), mesure: mesure ? String(mesure).trim() : null });
    }
  }
  return {
    id: m.idMeal || null,
    nom: m.strMeal || null,
    categorie: m.strCategory || null,
    cuisine: m.strArea || null,
    instructions: m.strInstructions || null,
    image: m.strMealThumb || null,
    video: m.strYoutube || null,
    ingredients,
    source: m.strSource || null,
  };
}

function creerClientThemealdb(options) {
  const fetchImpl = (options && options.fetchImpl) || globalThis.fetch;

  function exigerRepas(d, message) {
    if (!d || !Array.isArray(d.meals) || d.meals.length === 0) {
      throw new ErreurConnecteur('INTROUVABLE', message, ID);
    }
    return d.meals.map(normaliserRepas);
  }

  /** Recherche de recettes par nom. */
  async function rechercher(nom) {
    exiger(nom, 'nom', ID);
    const url = construireUrl(`${BASE}/search.php`, { s: String(nom).trim() });
    const d = await appelerJson(fetchImpl, url, ID);
    return exigerRepas(d, `Aucune recette trouvée pour « ${nom} ».`);
  }

  /** Une recette par son ID TheMealDB. */
  async function parId(id) {
    if (id === undefined || id === null || id === '') {
      throw new ErreurConnecteur('PARAMETRE_MANQUANT', 'Paramètre manquant : « id » est obligatoire.', ID);
    }
    const numerique = Number(id);
    if (!Number.isInteger(numerique) || numerique <= 0) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', `Identifiant invalide : « ${id} ». Attendu : un entier positif.`, ID);
    }
    const url = construireUrl(`${BASE}/lookup.php`, { i: numerique });
    const d = await appelerJson(fetchImpl, url, ID);
    const repas = exigerRepas(d, `Aucune recette avec l'identifiant ${numerique}.`);
    return repas[0];
  }

  /** Une recette au hasard. */
  async function hasard() {
    const d = await appelerJson(fetchImpl, `${BASE}/random.php`, ID);
    const repas = exigerRepas(d, 'Aucune recette au hasard disponible.');
    return repas[0];
  }

  /** Recettes par catégorie, cuisine ou ingrédient (un seul critère). */
  async function filtrer(critere) {
    if (!critere || typeof critere !== 'object') {
      throw new ErreurConnecteur('PARAMETRE_MANQUANT', 'Paramètre manquant : fournissez un seul critère : { categorie }, { cuisine } ou { ingredient }.', ID);
    }
    const { categorie, cuisine, ingredient } = critere;
    const fournis = [categorie, cuisine, ingredient].filter(Boolean).length;
    if (fournis !== 1) {
      throw new ErreurConnecteur('PARAMETRE_INVALIDE', 'Filtre invalide : fournissez exactement un critère : { categorie }, { cuisine } ou { ingredient }.', ID);
    }
    const parametres = {};
    if (categorie) parametres.c = String(categorie).trim();
    if (cuisine) parametres.a = String(cuisine).trim();
    if (ingredient) parametres.i = String(ingredient).trim();
    const url = construireUrl(`${BASE}/filter.php`, parametres);
    const d = await appelerJson(fetchImpl, url, ID);
    if (!d || !Array.isArray(d.meals)) {
      throw new ErreurConnecteur('INTROUVABLE', 'Aucune recette pour ce filtre.', ID);
    }
    return d.meals.map((m) => ({ id: m.idMeal, nom: m.strMeal, image: m.strMealThumb || null }));
  }

  /** Liste des catégories de recettes. */
  async function categories() {
    const d = await appelerJson(fetchImpl, `${BASE}/categories.php`, ID);
    if (!d || !Array.isArray(d.categories)) {
      throw new ErreurConnecteur('REPONSE_INVALIDE', 'La réponse TheMealDB est incompréhensible.', ID);
    }
    return d.categories.map((c) => ({ id: c.idCategory, nom: c.strCategory, description: c.strCategoryDescription || null }));
  }

  return { id: ID, rechercher, parId, hasard, filtrer, categories };
}

module.exports = { creerClientThemealdb };
