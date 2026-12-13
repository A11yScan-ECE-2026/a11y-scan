# Soutenance de 25 minutes

Avant de commencer, noter le tag réellement exécuté et la révision Git. Vérifier les comptes, le navigateur, le relais Stripe et l’éditeur. Les changements de la branche d’intégration sont absents de v1.0.0.

## Présentation · 10 minutes

- 00:00–03:20 · Amine présente le besoin, l’équipe, les comptes et la réservation d’un crédit.
- 03:20–06:40 · Brahim suit une URL de la file au navigateur. Expliquer le choix de limiter les requêtes et la conséquence pour les ressources tierces.
- 06:40–10:00 · Yassine décrit le score, les captures et le PDF. Montrer les résultats mesurés, les limites du minimum et les options avancées encore à faire.

## Démonstration · 10 minutes

- 10:00–12:00 · Brahim demande l’URL finale autorisée au jury. Dans Tableau de bord, choisir le projet et lancer l’analyse. Lire l’identifiant, l’adresse et la progression. Si le site refuse la visite, expliquer pourquoi et proposer la [page W3C](https://www.w3.org/WAI/demos/bad/before/home.html).
- 12:00–14:00 · Yassine ouvre le rapport, filtre un critère, montre le code, la capture et la correction. Télécharger et ouvrir le PDF. Si le score vaut 100, préciser les limites et illustrer une anomalie avec un rapport précédent.
- 14:00–17:00 · Brahim lance `http://test-site/` en gratuit. Yassine montre le score et la capture. Dans `test-site/index.html`, ajouter `alt="Boule de pâte sur le plan de travail"` sur l’image. Enregistrer et relancer exactement `http://test-site/`. Comparer les deux entrées de l’historique. Annuler uniquement l’ajout et enregistrer. Les trois crédits gratuits sont utilisés.
- 17:00–20:00 · Amine ouvre Mon compte, lance Checkout test et montre le webhook signé puis les quotas. Voir le [guide Stripe](../../README.md#stripe-test). Si les clés sont absentes, annoncer clairement la limite et montrer les tests isolés.

## FAQ · 5 minutes

De 20:00 à 25:00, chacun répond sur sa partie. Garder ouverts rules.js, audits.js et App.jsx pour pouvoir modifier le code. Préparer la [FAQ](QUESTIONS-JURY.md).
