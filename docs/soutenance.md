# Répétition à trois

## Présentation · 10 minutes

- Amine, 3 min 20. Décrire le besoin avec une image informative sans alternative. Expliquer comptes, API, quotas et Stripe.
- Brahim, 3 min 20. Montrer le schéma, la file, le cycle d’un audit et les contraintes du crawl. Préciser ce qui tourne réellement.
- Yassine, 3 min 20. Montrer les critères, le score, le tableau et le PDF. Résumer les briques minimum et avancées livrées, en cours et restantes.

Chacun explique une décision technique, une difficulté et sa propre contribution Git.

## Démo · 10 minutes

1. Amine, 2 min. Avec un compte de démonstration gratuit, ouvrir le projet et faire essayer le passage à Pro via Stripe test. Vérifier la mise à jour des quotas.
2. Brahim, 3 min. Sur la version taguée, lancer l’URL choisie par le jury et montrer la progression réelle. Vérifier le mode worker avant le passage.
3. Yassine, 3 min. Ouvrir les résultats, filtrer un critère, montrer le sélecteur, la capture et la correction, puis exporter le PDF.
4. Amine et Yassine, 2 min. Corriger une image sur le site contrôlé, relancer et comparer les scores. Préparer les deux versions de la page avant la répétition.

Pour répéter en mode worker, utilisez http://test-site/ puis http://test-site/fixed.html. Le score mesuré passe de 90 à 100. Le parcours HTML local offre une seconde démo, avec une hausse mesurée de 75 à 85. Si la connexion Stripe test reste indisponible, indiquez-le au jury.

## Questions · 5 minutes

**Pourquoi HTTP 202 ?** Le serveur accepte le travail et renvoie une adresse de suivi dans Location. Le résultat arrive plus tard.

**Comment protégez-vous les rapports ?** La session identifie le propriétaire. Chaque lecture filtre sur son identifiant et celui de l’audit.

**Que se passe-t-il si la file refuse le travail ?** L’audit passe en échec et le serveur restitue le crédit. La réservation SQL limite les demandes concurrentes.

**Pourquoi vérifier Stripe côté serveur ?** Le webhook signé permet de vérifier l’événement. Le serveur consulte ensuite l’état de l’abonnement avant de modifier les limites.

**Pourquoi une vérification humaine ?** Le moteur repère par exemple une alternative absente. La pertinence de la description demande une lecture en contexte.

**Comment prouver que les données viennent du bon audit ?** Comparer l’identifiant, l’URL, le mode et les résultats de la réponse API avec le tableau et le PDF.

**Quelle modification montrer en direct ?** Modifier le texte d’une correction dans rules.js, relancer le test correspondant et vérifier la nouvelle recommandation sur un nouvel audit.
