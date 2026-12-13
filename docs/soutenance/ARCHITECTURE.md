# Du clic au rapport

1. Le navigateur envoie un cookie de session à Express. Le serveur cherche son empreinte dans SQLite et vérifie que le projet appartient au compte.
2. `POST /api/audits` reçoit un projet et une URL. `reserve` insère une ligne uniquement si le quota du mois le permet. L’API renvoie HTTP 202 et un en-tête Location.
3. BullMQ écrit le travail dans Redis. Le worker traite deux audits en parallèle dans des contextes Chromium séparés. Il vérifie la destination, lit robots.txt et suit les liens en largeur.
4. `page.evaluate` applique les contrôles de rules.js au DOM après chargement du JavaScript. Le worker entoure certains éléments, capture la fenêtre, calcule la moyenne et publie le résultat.
5. `track` suit le travail. Express valide le format et enregistre le rapport dans SQLite. React consulte `GET /api/audits/{id}` environ toutes les 600 ms. Après actualisation, `GET /api/me` renvoie les tâches en attente et l’historique.
6. Le navigateur produit le PDF avec jsPDF et AutoTable. Les captures JPEG sont intégrées avec leurs proportions.

## Données

Un utilisateur possède plusieurs sessions, projets et audits. Chaque audit référence un projet. Le mois UTC et le champ charged déterminent les crédits consommés. La table stripe_events mémorise les événements traités. Le volume store garde SQLite et queue-data garde Redis.

## Deux parcours distincts

Le HTML saisi passe dans un Chromium hors ligne, JavaScript désactivé. Les URL passent par le worker. Stripe Checkout fonctionne sur une page hébergée. Seule la relecture de l’abonnement après notification signée permet de modifier l’offre.
