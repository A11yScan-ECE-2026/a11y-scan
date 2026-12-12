# a11y-scan

Contribution d’Amine Aboutite.

L’audit HTML analyse une page dans Chromium hors ligne. **L’audit par URL fonctionne en simulation locale** et passe de la file au résultat fictif sans visiter le site saisi.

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

1. Créer le compte fictif `amine.demo@example.org` avec `Demo-A11y-2026!`, puis le projet **Randonnée**. Pour répéter avec trois crédits, utiliser une nouvelle adresse fictive, par exemple `amine.demo2@example.org`.
2. Lancer l’audit HTML. Montrer le **75/100**, un sélecteur, l’extrait HTML et la capture. Cliquer sur **Corriger l’image de démo**, puis relancer. Le score passe à **85/100**.
3. Dans **Audit par URL**, saisir `https://example.org/`. Observer **En file**, **En cours** et **Terminé**, avec **90/100 (simulation)** dans l’historique.
4. Relancer pour afficher le refus au quatrième audit du mois. Recharger pour retrouver le projet et les scores. Ouvrir une fenêtre privée et créer `jury.demo@example.org` pour voir un profil séparé.

## Architecture

```text
Navigateur ── cookie de session / JSON ──► Express ──► SQLite
              HTML ─────────────────────► Chromium hors ligne ─► rules.js
              URL ──► réservation ─────► file de simulation ───► résultat SQLite
              suivi ◄────────────────── GET /api/audits/:id
              Stripe test ── webhook signé ──► relecture Stripe ──► offre SQLite
```

| Offre | Projets | Audits par mois UTC | Pages par audit URL |
|---|---:|---:|---:|
| Gratuit | 1 | 3 | 1 |
| Pro | 10 | 50 | 25 |

Les limites de projets et d’audits sont appliquées par des insertions SQLite conditionnelles. Un audit URL accepté réserve un crédit, y compris si son traitement échoue ensuite. Un refus de mise en file ou une exception de l’analyse HTML restitue le crédit. Un changement d’offre s’applique aux nouvelles demandes. Les projets et les audits existants restent consultables après résiliation.

### Interfaces pour Brahim et Yacine

- **Brahim** reçoit le contrat proposé `{ auditId, projectId, url, maxPages }`. Passer l’adaptateur `{ mode: 'worker', enqueue(job, updates) }` à `create` dans `server.js`. La résolution de `enqueue` signifie « accepté ». Un rejet signifie « jamais accepté ». Après acceptation, le traitement utilise `start()` avant de travailler, `progress(0…99)`, puis `complete(result)` ou `fail()`. Si `start()` renvoie `false`, le job est déjà pris ou terminé. Corréler par `auditId`, borner le crawl et transmettre les résultats à l’API via un canal interne de confiance. Le serveur vérifie la forme du résultat et le nombre de pages retournées. Au redémarrage du processus local, la simulation remet les audits interrompus en file à 0 % sans débiter de crédit supplémentaire.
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

## Intégration restante

- **Brahim** · Valider et brancher le contrat de file et de remontée des résultats. Vérifier le crawl d’un site choisi par le jury dans Playwright, avec même domaine, profondeur, robots.txt, plafond de pages et progression.
- **Yacine** · Comparer les scores, les captures et le PDF avec les résultats du worker sur plusieurs pages.
- **Stripe test** · Renseigner les trois paramètres du bac à sable et jouer Checkout, webhooks et résiliation sur une session Stripe réelle en mode test.

## Tableau de bord React

Docker Compose construit le tableau de bord. Créez un compte et un projet via la page principale, puis ouvrez `/dashboard/` sur le même port. Lancez un audit URL pour suivre sa progression et exporter le résultat. Le mode simulation est indiqué dans le tableau et le PDF.

Sans Docker, lancez `npm ci --prefix frontend` puis `npm run build --prefix frontend` avant `npm start`.

Depuis Historique, ouvrez le rapport HTML à 75, affichez une capture avec Voir, puis exportez le PDF. Revenez à l’accueil pour corriger l’image et relancer. Le rapport suivant doit afficher 85. Les vingt derniers audits terminés sont accessibles au propriétaire.

Le score HTML local commence à 100. Chaque alerte retire son poids (10 ou 5 points), avec un minimum de zéro. Les huit premières alertes disposent d’une capture. Le score URL simulé de 90 est fictif. Le tableau affiche le score transmis par le moteur. La formule du site sera à confirmer avec le worker.

[Feuille de route](docs/roadmap.md) · [Répétition et FAQ](docs/soutenance.md)
