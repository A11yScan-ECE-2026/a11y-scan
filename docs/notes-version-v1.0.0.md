# Notes de version v1.0.0

## Fonctionnalités

- Comptes, projets, quotas par offre et suivi des audits via l’API.
- Audit HTML local et audit par URL des origines configurées, avec file BullMQ, Redis et worker Playwright.
- Contrôles d’accessibilité, progression, score par page et par site, historique, filtres et rapports PDF avec captures.
- Services Compose, tests automatiques et contrat OpenAPI.

## Périmètre de la démonstration

Le site de test inclus permet de comparer un audit à 90/100 et l’audit après correction à 100/100. Les autres sites doivent figurer dans la liste des origines approuvées. Le navigateur analyse les ressources de la même origine et le score couvre les contrôles exécutés. Stripe fonctionne avec des clés de test et sa validation hébergée demande une configuration du bac à sable.

## Avant publication

Obtenir la revue de la PR d’intégration, vérifier la CI après fusion sur main et faire un essai du paiement en mode test. Préparer les slides et les lier au README. Vérifier la protection de main, le tableau GitHub Project et l’accès de l’encadrant. Créer le tag v1.0.0 sur le commit validé.
