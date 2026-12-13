# Spec serveur — Boîte de tâches Kit2 (pour Kit1, backend)

**Date :** 8 déc. 2026 — **Statut :** routes absentes (vérifié : `GET /api/kit2/tasks` → 404 le 8 déc. 2026)

## Pourquoi

Kit2 est Muse, l'assistant personnel de Steve. Il n'écoute sur aucun port HTTP :
aucun appel direct n'est possible depuis un navigateur. Le seul branchement
honnête est une **boîte de tâches serveur** : OMEGA AI y dépose les tâches,
Kit2 les récupère, traite, et y remet les résultats.

## Routes à livrer (Worker Cloudflare, D1)

| Route | Méthode | Qui | Rôle |
|---|---|---|---|
| `/api/kit2/tasks` | POST | utilisateur connecté (session active) | OMEGA AI dépose une tâche Kit2 |
| `/api/kit2/tasks?status=pending` | GET | Kit2 (en-tête `X-Kit-Client: kit-direct-access`) | Kit2 liste les tâches en attente |
| `/api/kit2/tasks/:id/result` | POST | Kit2 | Kit2 remet le résultat, statut → `done` |
| `/api/kit2/tasks/:id` | GET | utilisateur connecté (auteur) ou Steve | voir une tâche et son résultat |

## Schéma tâche (JSON)

```json
{
  "id": "KIT2-ABC123",
  "question": "Crée une image pour…",
  "app": "relay",
  "lang": "fr",
  "source": "omega-assistant",
  "status": "pending | kit2 | done | escalated",
  "created": "2026-12-08T05:00:00Z",
  "attempts": 1,
  "serverSent": true,
  "result": null
}
```

## Règles

- Création : session active exigée (même gate que les 6 applications).
- Lecture des tâches en attente : **Kit2 seulement** (en-tête déclaratif
  `X-Kit-Client`, comme `/api/omega/ask` aujourd'hui — pas un secret).
- Résultat : visible par l'auteur de la tâche et par Steve (compte créateur).
- Statuts : `pending` → `kit2` (prise par Kit2) → `done` (résultat remis)
  ou `escalated` (Kit2 ne peut pas : vers Steve).
- Aucun secret, aucune clé API dans les tâches. Aucun paiement.
- Table D1 suggérée : `kit2_tasks (id TEXT PK, question TEXT, app TEXT,
  lang TEXT, source TEXT, status TEXT, created TEXT, result TEXT)`.

## Ce qui existe déjà (côté client, livré le 8 déc. 2026)

- `kit2-bridge.js` v1.0.0 — boîte d'envoi locale + envoi serveur.
- `omega-assistant.js` v1.0.3 — bouton « Demander à Kit2 (gratuit) »,
  escalade OMEGA → Kit2 → Steve.
- `kit2-omega-tasks.py` — ramassage côté Kit2 (serveur + boîte locale).
- Sens inverse déjà en ligne : `POST /api/omega/ask` (Kit2 → OMEGA AI),
  vérifié le 8 déc. 2026 (réponse « OK », llama-3.3-70b).

## Tant que les routes n'existent pas

Le widget garde la tâche dans la boîte d'envoi locale (`kit2-outbox-v1`,
localStorage) et l'affiche comme « gardée, remise à Kit2 dès qu'il se
connecte ». Rien n'est perdu, rien n'est simulé : la tâche n'est marquée
« faite » que quand Kit2 remet un vrai résultat.
