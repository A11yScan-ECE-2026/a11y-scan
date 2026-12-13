# Amine ABOUTITE · API et abonnements

## Responsabilités et code

Node.js, Express et SQLite gèrent les comptes, les projets et les quotas. Dans server.js, suivre create puis les routes register, login, me et audits. Dans audits.js, repérer reserve, usage et updates. Dans billing.js, lire createSession, webhook et hasPro.

## Démonstration

Montrer le compteur, la réponse 202 et le suivi depuis la session propriétaire. Expliquer le passage de la tâche à BullMQ via worker-queue.js. En test Stripe configuré, comparer les limites avant et après le webhook. Sinon montrer account.test.js et préciser que l’API distante y est remplacée.

## À dire

« Je vérifie le propriétaire avant de réserver le crédit. SQLite conserve ensuite l’identifiant qui permet à Yassine de retrouver le résultat produit par le worker de Brahim. »

## Questions

**Comment protéger le mot de passe ?** scrypt produit une empreinte avec un sel aléatoire. La session utilise un cookie HttpOnly et son empreinte est enregistrée en base.

**Pourquoi relire Stripe ?** Un événement peut être ancien ou arriver deux fois. Je contrôle sa signature, son identifiant et l’état actuel de l’abonnement au prix attendu.

**Où modifier le quota ?** Dans plans de audits.js. Adapter les tests et la documentation avant de reconstruire.
