# Brahim NAIT MOHAND · exploration

## Responsabilités et code

BullMQ lit les tâches dans Redis. Dans worker/src, worker.js lance Chromium, audit.js contient runAudit et crawler.js contient crawl. Lire aussi resolveTarget dans network.js, readTarget dans targets.js et loadRobots dans robots.js. Le moteur actif est rules.js à la racine.

## Démonstration

Coller une adresse autorisée, montrer la progression et le rendu JavaScript. Expliquer la profondeur et le plafond transmis par Amine. Montrer la capture et la ligne img dans test-site/index.html. Ajouter le texte alternatif, enregistrer et demander à Yassine de comparer les scores. Restaurer la ligne.

## À dire

« Je prends une URL et un budget de pages. Pour chaque page autorisée, Chromium construit le DOM. Je publie la progression puis le rapport dans Redis. Le serveur l’enregistre pour que React puisse le relire. »

## Questions

**Comment éviter une boucle ?** Une file explore les liens par profondeur et un ensemble seen retient les adresses déjà rencontrées.

**Une redirection peut-elle changer de site ?** Le transport refuse un changement d’origine et revérifie le chemin. Utiliser l’adresse finale publique.

**Pourquoi une page peut-elle être incomplète ?** Les scripts tiers et les requêtes autres que GET sont bloqués. La page peut aussi charger du contenu après le délai d’observation.
