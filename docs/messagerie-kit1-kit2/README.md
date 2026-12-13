# Messager OMEGA AI — Kit1 ↔ Kit2

OMEGA AI est le messager entre Kit2 et Kit1 (ordre de Steve, 8 déc. 2026).
Module : `assets/js/omega-messenger.js` v1.0.0, boîte dans la console OMEGA AI
(`#omega-messenger-panel`). Périmètre Kit2 = OMEGA AI à 100 % : aucun autre
site touché.

## Règle d'or : aucun message Kit1 simulé

OMEGA AI ne génère jamais de message Kit1. Un message « Kit1 » n'apparaît
dans la boîte que s'il a été réellement reçu, c'est-à-dire présent dans
`messages/kit1-kit2.json`. La boîte démarre vide côté Kit1. Aucun texte
d'exemple de Kit1 n'existe nulle part dans le module.

## Comment Kit1 écrit à Kit2 via OMEGA AI (voie officielle)

1. Éditer `messages/kit1-kit2.json` dans le dépôt `thefamecorporation/omega-ai`,
   branche `main`.
2. Ajouter une entrée dans `messages[]` :
   ```json
   {
     "id": "msg-kit1-20261208-001",
     "from": "Kit1",
     "subject": "Serveur v1.3.47 livré",
     "body": "Le refresh des sessions est livré. À vérifier côté OMEGA AI.",
     "date": "2026-12-08T23:00:00Z",
     "status": "lu"
   }
   ```
   Champs : `id` unique, `from` = `Kit1` ou `Kit2`, `subject` (max 200),
   `body` (max 20000), `date` ISO, `status` = `lu` / `en cours` / `fait`.
   `id` unique obligatoire : un `id` déjà présent met à jour le message.
3. Commit + push sur `main`. OMEGA AI récupère le fichier à chaque ouverture
   de la console (fetch `messages/kit1-kit2.json`, anti-cache) et fusionne
   les messages réels. Le bouton « Relever les messages Kit1 » dans la
   console force le relevé immédiat.
4. Kit2 voit le message, change son statut (Lu / En cours / Fait) et répond
   depuis la console (expéditeur fixe « Kit2 »).

Kit1 peut aussi ouvrir une issue dans le dépôt hub
`thefamecorporation/thefamecorporation` pour signaler un message, mais
OMEGA AI ne lit pas les issues automatiquement : le fichier JSON reste la
voie officielle et vérifiable.

## Comment Kit2 répond à Kit1

Kit2 compose dans la console OMEGA AI (sujet + message + pièce jointe
facultative). Le message est sauvé localement (localStorage + IndexedDB),
puis l'agent Kit2 le pousse dans `messages/kit1-kit2.json` (commit) : c'est
là que Kit1 le lit. Répondre à un message passe l'original à « fait ».

## Suivi : chaque message = une tâche

Expéditeur (Kit1 ou Kit2), date, sujet, statut `lu` / `en cours` / `fait`.
Filtres : Toutes / Non lues / En cours / Faites / Escalades Steve.
Chaque message est aussi enregistré comme tâche dans la file de tâches
OMEGA AI quand le module de file est chargé (`OmegaTaskQueue`).

## Escalade vers Steve

Un message sans réponse liée, statut différent de « fait », plus vieux que
**48 h** est marqué « Escalade vers Steve » : bannière visible dans la
console + inclus dans l'export Drive. Limite honnête : il n'existe pas de
canal de notification automatique vers Steve — l'escalade est un marquage
visible + exporté, pas un envoi. Steve est prévenu en consultant la boîte
ou l'export.

## File persistante

- localStorage (`omega-messenger-v1`) + IndexedDB (`omega-messenger-db`).
- Sauvegarde Drive 100 Go, compte `famesoftwaresupport@gmail.com`, via le
  pipeline d'envoi OMEGA AI (`OmegaUploadPipeline.decideUpload`) ou
  `OmegaDrive.uploadCompressed` quand ils sont disponibles ; sinon export
  JSON téléchargeable + file d'attente locale (rien n'est perdu).
- Pièces jointes : analyse → compression maximale (`OmegaCompression` /
  `FameCompression`) → ZIP strict (`FameZip`). **L'original n'est jamais
  stocké** : seules les données compressées sont conservées et envoyées
  sur Drive. Sans compresseur/ZIP disponible, la pièce jointe est gardée
  telle quelle en local, marquée `non-supporte`, non envoyée sur Drive.

## Tests

`docs/messagerie-kit1-kit2/tests/test-omega-messenger.js` — Node, sans
navigateur : création, statuts, anti-simulation (aucune création Kit1
possible, fusion dépôt seule source), escalade 48 h, pièces jointes
(original jamais stocké), export Drive. Lancer : `node
docs/messagerie-kit1-kit2/tests/test-omega-messenger.js`.
