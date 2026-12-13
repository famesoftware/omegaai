# Spec serveur — Analyse quotidienne OMEGA AI + Ultra-Nano Data (Kit1)

Date : 8 déc. 2026. Demande de Steve : « demander à OMEGA AI une analyse
interne complète de toutes les données des 16 sites à chaque jour — on
allège toutes les données en Ultra-Nano Data size ».

Module client déjà livré : `omega-ultra-nano.js` v1.0.0 (encodeur /
décodeur Ultra-Nano, analyse par site, routine `analyserQuotidien`,
rapport Markdown). Branché dans le balayage quotidien du conducteur
(`omega-conducteur.js` : tâche `analyse-quotidienne-ultra-nano`, 09 h).

## 1. Déclencheur quotidien (Kit1)

Dans `wrangler.toml` du Worker fame-server :

```toml
[triggers]
crons = ["0 14 * * *"]   # 09 h 00 heure de Toronto en hiver (EST = UTC-5).
                         # En été (EDT = UTC-4) : "0 13 * * *" — à ajuster
                         # au changement d'heure, ou accepter 08 h / 10 h.
```

Le Worker expose `scheduled(event, env, ctx)` qui appelle la routine
d'analyse (même code que le module client, porté côté Worker — le module
est sans dépendance, il tourne tel quel sous Node/Workers).

## 2. Route manuelle — GET /api/omega/analyse-quotidienne

- Auth : rôle `owner` seulement (compte créateur de Steve). Toute autre
  session : 403. Sans session : 401.
- Déclenche la même analyse que le cron, pour le jour courant.
- Réponse 200 : le rapport JSON complet (voir §5).
- En cas d'échec partiel (un site sans données) : 200 quand même, avec
  `sitesManquants` listés — jamais de 500 qui cacherait le reste.

## 3. Données analysées (16 sites, D1)

| Site | Tables / sources D1 | Type | Rétention |
|---|---|---|---|
| famesoftware | `famesoftware_catalogue`, `connecteurs` | contenu | jamais supprimé |
| thefamecorporation | `tfc_pages`, `versions` | contenu | jamais supprimé |
| r3rproduction | `r3r_catalogue`, `r3r_mp3` | contenu | jamais supprimé |
| stevefame | `steve_discographie` | contenu | jamais supprimé |
| famestyle, chikas, elpadredelacornus, kingcognacbear, ftn | `artistes_catalogue` | contenu | jamais supprimé |
| relay | `relay_messages` | contenu | jamais supprimé |
| omega-ai | `omega_taches`, `omega_historique` | contenu + journal | journal brut 30 jours |
| marketpulse | `marketpulse_cours`, `marketpulse_ordres` | contenu + journal | journal brut 30 jours |
| business-ultimum | `bu_devis`, `bu_factures` | contenu | jamais supprimé |
| bunkers-os-zeta | `bunkers_journal` | journal | brut 30 jours, puis agrégé |
| wb1 | `wb1_comptes`, `wb1_transactions` | contenu | jamais supprimé |
| xchange | `xchange_posts`, `xchange_profils`, `xchange_messages` (enveloppes chiffrées seulement) | contenu | jamais supprimé |

Règles absolues :
- Le contenu utilisateur n'est JAMAIS supprimé : il est compacté
  (Ultra-Nano), jamais effacé.
- Seuls sont retirés : doublons exacts, clés vides partout, et les
  entrées périmées des caches (24 h) et des journaux bruts (30 jours,
  agrégés ensuite en totaux par jour — les totaux sont gardés).
- Les données sous veto (retraits NDAX, kill switch, journalisation,
  ouverture WB1, KYC/AML, verrouillage PIN) sont comptées seulement,
  jamais modifiées, jamais allégées.
- Les enveloppes chiffrées E2EE de la messagerie ne sont jamais
  déchiffrées par l'analyse : on compte leur nombre et leur taille,
  c'est tout.
- Aucune donnée personnelle n'entre dans le rapport : que des totaux
  et des ratios par site.

## 4. Format Ultra-Nano v1.0 (côté serveur, identique au client)

```
{ v:1, k:[clés], d:[table des chaînes répétées], b:{clé: base epoch},
  r:[[indexClé, valeur, indexClé, valeur, …]] }
```

- Clés → codes courts (ordre de première apparition).
- Chaînes répétées (≥ 2 fois, ≥ 3 caractères) → table unique.
- Dates ISO → secondes epoch, en delta depuis la plus petite du jeu.
- Booléens → 1/0. Valeurs nulles/vides → omises (lignes creuses).
- JSON sans espaces. Décodage exact (aller-retour testé).
- Les jeux compactés sont stockés tels quels (colonne `nano_json` ou
  objet R2 `ultra-nano/<site>/<date>.json`) ; l'original n'est remplacé
  qu'après un décodage de vérification réussi (aller-retour exact).

## 5. Rapport journalier

- JSON : retour de la route + objet R2 `ultra-nano/rapports/AAAA-MM-JJ.json`.
- Markdown : `docs/omega-ultra-nano/rapports/AAAA-MM-JJ.md` dans le dépôt
  `thefamecorporation/omega-ai` (poussé par Kit2, voir §6).
- Contenu : date, par site (lignes, octets avant/après, économies et
  ratio, doublons et périmés supprimés, alertes), totaux, sites sans
  données. Exemple réel : `rapports/analyse-quotidienne-omega-2026-12-08.md`.

## 6. Qui fait quoi

| Étape | Qui |
|---|---|
| Cron quotidien 09 h + route `/api/omega/analyse-quotidienne` | Kit1 (Worker) |
| Encodage Ultra-Nano côté serveur (même algorithme que le client) | Kit1 |
| Rapport Markdown poussé chaque jour dans `omega-ai` | Kit2 (récupère le JSON du Worker et le pousse) |
| Vérification visuelle du rapport par Steve | Steve |

## 7. Checklist d'acceptation (Kit1 → Kit2)

- [ ] Cron `0 14 * * *` actif dans `wrangler.toml`.
- [ ] `GET /api/omega/analyse-quotidienne` (session owner) → 200 avec
      les 16 sites, `totaux.ratioPct` et `sitesManquants`.
- [ ] Même route sans session → 401 ; session client → 403.
- [ ] Un jeu compacté se décode à l'identique (aller-retour exact).
- [ ] Aucune ligne de contenu utilisateur supprimée (comptage avant/après).
- [ ] Enveloppes E2EE comptées seulement, jamais déchiffrées.
- [ ] Rapport JSON du jour présent dans R2 (`ultra-nano/rapports/`).
