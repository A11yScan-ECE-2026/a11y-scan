# A11y Scan • Édition locale pour Windows

Ouvrir Docker Desktop puis double-cliquer sur Demarrer.cmd. Créer un compte et un projet sur http://localhost:18081, ouvrir le tableau de bord et coller une URL publique finale avec https:// ou http://. Utiliser uniquement des sites que vous pouvez auditer. Arreter.cmd conserve les volumes. Cette copie a ses propres comptes. Pour Stripe, configurer le port 18081 aussi dans le relais.

Les domaines publics IPv4 sont activés par Compose. Les adresses privées, ports personnalisés, redirections et ressources tierces sont bloqués. Un site dépendant de ressources externes peut s’afficher partiellement. La page http://test-site/ reste disponible. L’offre gratuite autorise trois audits mensuels, une page par audit. Les indications de la version initiale ci-dessous utilisent le port par défaut pour un lancement manuel.

# a11y-scan

Projet du hackathon ECE réalisé par Amine Aboutite, Brahim Nait Mohand et Yassine Nasr.

Docker Compose démarre l’application, Redis, le worker Chromium et le site de test. L’audit par URL analyse les pages du site et renvoie des captures. Le mode Node seul conserve l’analyse HTML locale et simule le parcours URL lorsque REDIS_URL est absent.

## Démarrer

Avec Docker Desktop démarré, exécuter `docker compose up --build` et ouvrir [A11y Scan](http://localhost:3000). Les données persistent dans le volume Compose `store`.

Avec Node.js 24 et npm, depuis ce dossier, exécuter les commandes suivantes puis ouvrir la même adresse. SQLite se trouve dans `data/app.sqlite`.

```powershell
npm ci
npx playwright install chromium
npm start
```

Si le port 3000 est indisponible, ouvrir [le port 3001](http://localhost:3001) après avoir lancé l’une de ces commandes PowerShell.

```powershell
# Node.js
$env:APP_URL = 'http://localhost:3001'
$env:PORT = '3001'
npm start

# Docker Compose
$env:APP_URL = 'http://localhost:3001'
$env:HOST_PORT = '3001'
docker compose up --build
```

## Démonstration

1. Créez un compte de démo et un projet depuis [l’espace compte](http://localhost:3000).
2. Ouvrez le [tableau de bord React](http://localhost:3000/dashboard/) et lancez l’audit de `http://test-site/`. Cette adresse est accessible par le worker sur le réseau Docker. En offre gratuite, le site de démonstration obtient **90/100** et affiche l’image sans alternative.
3. Ouvrez l’anomalie et exportez le PDF. Auditez ensuite `http://test-site/fixed.html` pour voir le score de **100/100**. Pour une démonstration de correction en direct, ajoutez temporairement l’attribut alt dans `test-site/index.html`, relancez la même URL, puis restaurez la page de départ avant la prochaine répétition.
4. Le parcours HTML de secours à l’accueil fonctionne localement et passe de **75 à 85** après correction. Utilisez un compte distinct si vous avez consommé les trois crédits mensuels du compte gratuit.

## Architecture

```text
Navigateur ── cookie de session / JSON ──► Express ──► SQLite
              HTML ─────────────────────► Chromium hors ligne ─► rules.js
              URL ──► réservation ─────► BullMQ / Redis ──► worker Playwright ──► résultat SQLite
              suivi ◄────────────────── GET /api/audits/:id
              Stripe test ── webhook signé ──► relecture Stripe ──► offre SQLite
```

| Offre | Projets | Audits par mois UTC | Pages par audit URL |
|---|---:|---:|---:|
| Gratuit | 1 | 3 | 1 |
| Pro | 10 | 50 | 25 |

Les limites de projets et d’audits sont appliquées par des insertions SQLite conditionnelles. Un audit URL accepté réserve un crédit, y compris si son traitement échoue ensuite. Un refus de mise en file ou une exception de l’analyse HTML restitue le crédit. Un changement d’offre s’applique aux nouvelles demandes. Les projets et les audits existants restent consultables après résiliation.

### Interfaces pour Brahim et Yacine

- Le backend publie `{ auditId, projectId, url, maxPages }` avec un identifiant BullMQ dérivé de l’audit. Le worker consomme la file, publie la progression et renvoie le résultat à travers Redis. Le backend valide puis enregistre le rapport dans SQLite. Après redémarrage, il reprend le suivi des jobs encore conservés dans Redis.
- **Yacine** peut poster `{"project":1,"url":"https://example.org/"}` et lire l’URL de suivi dans l’en-tête `Location` du `202`. Interroger cette URL jusqu’à un état final, puis afficher `result.pages`, `result.errors` ou `error`. Le profil `GET /api/me` liste les audits terminés récents ayant un score. [OpenAPI](docs/openapi.json) et les réponses relevées avec un compte fictif fournissent des données pour le tableau de bord. [Audit en cours](docs/examples/audit-url-en-cours.json), [audit terminé](docs/examples/audit-url-termine.json)

### Cinq contrôles WCAG

Le moteur existant exécute les vérifications dans le DOM de Chromium hors ligne. Score de cette démo HTML = `max(0, 100 − somme des poids)`, avec 10 points pour une priorité haute et 5 pour une priorité moyenne. Les huit premiers signalements reçoivent une capture.

| Contrôle | Détection | Limite |
|---|---|---|
| Images, 1.1.1 | Alternative absente si aucun `alt` ni nom ARIA utilisable | `alt=""` est accepté pour les images décoratives. La qualité de l’alternative et le caractère décoratif restent à vérifier à la main. |
| Champs, 3.3.2 | Champs usuels sans libellé HTML associé ni nom détecté | Un nom ARIA ou `title` peut éviter le signalement. La présence d’instructions visibles est à contrôler à la main. Un placeholder seul est signalé. |
| Boutons, 4.1.2 | Boutons natifs et `role="button"` sans nom détecté | Un nom est une première vérification. La cohérence du libellé vocal, les états et l’interaction clavier demandent des tests distincts. |
| Liens, 2.4.4 | Liens `a[href]` sans texte, nom ARIA, alternative d’image ni titre détecté | Un lien nommé « ici » peut rester ambigu. Le contexte et la destination demandent une vérification manuelle. |
| Langue principale, 3.1.1 | `lang` absent ou blanc sur `html` | Le contrôle connexe du format ne vérifie pas que la langue déclarée correspond au contenu. |

Le calcul simplifié des noms couvre les cas courants. Le DOM généré par JavaScript, l’arbre d’accessibilité complet et les cas complexes de contenu masqué demandent une analyse complémentaire.

## Stripe en environnement test

1. Créer un prix récurrent dans le bac à sable Stripe et y activer le portail client avec résiliation. Exécuter `Copy-Item .env.example .env` pour créer le fichier de configuration local.
2. Dans un autre terminal, connecter Stripe CLI au même bac à sable avec `stripe login`, puis lancer `stripe listen --forward-to localhost:3000/api/webhook`. Adapter le port si nécessaire.
3. Dans `.env`, renseigner `STRIPE_SECRET_KEY` avec la clé `sk_test_`, `STRIPE_PRICE_ID` avec l’identifiant `price_` et `STRIPE_WEBHOOK_SECRET` avec le secret `whsec_` affiché par le relais. Redémarrer A11y Scan.
4. Cliquer sur **Passer à Pro · Test**. Dans Checkout, saisir la carte de test `4242 4242 4242 4242`, une date future et un CVC fictif. Après le retour, vérifier la livraison du webhook dans Stripe CLI puis actualiser le profil et contrôler les trois limites Pro. [Cartes de test Stripe](https://docs.stripe.com/testing#cards)
5. Ouvrir **Portail Stripe** et résilier. Si la résiliation est prévue à l’échéance, vérifier que le profil reste Pro. À la fin effective de l’abonnement, actualiser le profil et contrôler les limites gratuites. Pour une vérification immédiate, activer la résiliation immédiate dans le portail test ou résilier depuis le tableau de bord test.

Le retour de Checkout affiche l’attente de confirmation. Le webhook signé déclenche une relecture des abonnements actifs ou en essai du prix configuré. Un événement traité est mémorisé par identifiant dans la même transaction que l’offre. Les tests locaux vérifient la signature réelle du SDK et simulent les réponses de l’API Stripe. La configuration du bac à sable et le parcours hébergé restent à valider avec les clés.

## Vérification

```powershell
npm run lint
npm test
docker compose config --quiet
docker compose build
docker compose run --rm --no-deps app npm run lint
docker compose run --rm --no-deps app npm test
```

`account.test.js` couvre l’isolation des comptes, la concurrence au quota, le remboursement sur refus de file, la migration SQLite et Stripe. `scan.test.js` couvre les cinq règles, les captures et la correction. `ui.test.js` joue le parcours HTML et URL dans Chromium. GitHub Actions lance la construction, le lint et les tests pour les pull requests. L’exécution hébergée se vérifiera après intégration dans le dépôt d’équipe.

## Oral d’Amine · 90 secondes

**0–20 s · Compte et projet.** « Je suis Amine Aboutite. Sur A11y Scan, je me suis occupé des comptes, des quotas, du lancement des audits et de Stripe. Je crée le projet Randonnée. Côté serveur, le cookie de session identifie le compte et chaque projet et audit est filtré par propriétaire. »

**20–45 s · Correction HTML.** « Je lance d’abord notre audit HTML local. Chromium signale notamment une image sans alternative, avec le critère, le sélecteur et une capture. J’ajoute le texte alternatif et je relance. Le score passe de 75 à 85 et les deux mesures sont dans l’historique. »

**45–70 s · Lancement URL.** « Je lance maintenant l’audit URL. L’API réserve le crédit et crée la ligne d’audit dans une seule opération. Elle renvoie 202 et un identifiant. Le navigateur interroge cet identifiant pour afficher la progression. Ce parcours utilise une simulation locale, donc le 90 affiché est fictif. Si la file refuse le job, SQLite restitue le crédit. »

**70–90 s · Offre Pro.** « Le troisième audit épuise les crédits gratuits. Avec Stripe test, le lien Checkout démarre l’abonnement et le retour affiche l’attente. Seul un webhook signé suivi d’une vérification auprès de Stripe change l’offre. Le plafond de pages est fixé lors du lancement et transmis au worker. »

| Question du jury | Fichier à ouvrir |
|---|---|
| Où vérifies-tu à qui appartient le projet ou l’audit ? | `server.js` puis `audits.js` |
| Pourquoi deux requêtes simultanées respectent-elles le quota ? | `audits.js`, requête `INSERT … SELECT … RETURNING` |
| Comment brancher le worker réel ? | `audit-queue.js` et `docs/openapi.json` |
| Pourquoi le retour Checkout ne suffit-il pas ? | `billing.js`, fonctions `webhook` et `hasPro` |
| Comment modifier un contrôle et prouver le résultat ? | `rules.js` puis `node --test scan.test.js` |

## Vérification de l’intégration

Sur un clone propre, lancer `docker compose build`, puis `docker compose up -d redis test-site worker`. Exécuter `docker compose run --rm --no-deps app node scripts/verify-worker.cjs`. Le test vérifie le refus d’une origine hors liste, la capture dans React, le PDF, la hausse de score après correction, l’exploration de plusieurs pages et le respect de robots.txt. Le test active Pro dans une base de test en mémoire pour couvrir le budget multipage. Le parcours Checkout reste à valider avec les clés Stripe du bac à sable.

## Tableau de bord React

Docker Compose construit le tableau de bord. Créez un compte et un projet via la page principale, puis ouvrez `/dashboard/` sur le même port. Lancez un audit URL pour suivre sa progression et exporter le résultat. Le mode simulation est indiqué dans le tableau et le PDF.

Sans Docker, lancez `npm ci --prefix frontend` puis `npm run build --prefix frontend` avant `npm start`.

Depuis Historique, ouvrez le rapport HTML à 75, affichez une capture avec Voir, puis exportez le PDF. Revenez à l’accueil pour corriger l’image et relancer. Le rapport suivant doit afficher 85. Les vingt derniers audits terminés sont accessibles au propriétaire.

Le score HTML local commence à 100. Chaque alerte retire son poids (10 ou 5 points), avec un minimum de zéro. Les huit premières alertes disposent d’une capture. Le score URL simulé de 90 est fictif. Le worker applique la même formule à chaque page. Le score du site est la moyenne des scores des pages analysées, arrondie à l’entier. Il joint jusqu’à huit captures par page et 24 par audit.

[Feuille de route](docs/roadmap.md) · [Répétition et FAQ](docs/soutenance.md)

Les vérifications incluent le focus des contrôles visibles (2.4.7), les régions principales visibles en double (1.3.1) et les petites cibles voisines (2.5.8). Ces contrôles produisent des alertes partielles. Vérifiez manuellement les changements visuels complexes, la structure du contenu et les exceptions de taille ou d’espacement.