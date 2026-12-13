# A11y Scan

Auditeur d’accessibilité web du hackathon ECE Paris, sujet 3. Amine ABOUTITE, Brahim NAIT MOHAND et Yassine NASR.

## Démarrage

Avec Docker Desktop en mode Linux, lancer `docker compose up` à la racine du dépôt. Ouvrir [A11y Scan](http://localhost:18081). Aucun secret nécessaire pour les audits. Sous Windows, `Demarrer.cmd` ouvre le navigateur et `Arreter.cmd` conserve les données. Après une modification du code applicatif, utiliser `docker compose up -d --build`. Le site de test est monté directement.

Créer un compte avec une adresse de démonstration et un mot de passe de 10 caractères au minimum, puis un projet. Un clone neuf ne contient aucun compte. Pour la démo, préparer deux comptes distincts, un pour les essais et un pour le jury. Garder les mots de passe hors du dépôt.

Dans **Tableau de bord**, saisir l’URL complète d’un site autorisé. Chaque envoi renvoie un identifiant. Suivre plusieurs analyses, filtrer les anomalies, ouvrir **Voir** puis **Exporter le rapport PDF**. Sélectionner le projet pour retrouver ses résultats parmi les 100 derniers audits terminés du compte. L’analyse HTML de l’espace compte fonctionne hors ligne avec JavaScript désactivé.

## Architecture

```text
Navigateur → Express → SQLite (comptes, sessions, crédits, projets, rapports)
                ↓ ↑
          BullMQ / Redis ↔ worker → Chromium → règles DOM et captures
Stripe test → webhook signé → relecture de l’abonnement → SQLite
```

[Architecture](docs/soutenance/ARCHITECTURE.md) · [Décisions](docs/adr/) · [OpenAPI](docs/openapi.json)

| Offre | Projets | Audits par mois UTC | Pages par audit URL |
|---|---:|---:|---:|
| Gratuit | 1 | 3 | 1 |
| Pro | 10 | 50 | 25 |

La réservation et le contrôle du quota partagent une instruction SQLite. Un refus de mise en file ou une exception de l’analyse HTML restitue le crédit. Un échec après acceptation par le worker consomme le crédit. Une résiliation effective limite les nouvelles demandes et conserve les données.

## Périmètre et score

Le worker utilise Chromium, deux traitements simultanés et un parcours en largeur de profondeur 2 par défaut. Les URL publiques HTTP(S) utilisent les ports standard et une IPv4 publique vérifiée puis fixée. Seule exception interne, `http://test-site/`. Robots.txt est lu avant le crawl. Les sauts sont limités à quatre sur la même origine. En cas de changement de protocole ou de domaine, saisir directement l’adresse finale autorisée. Les ressources tierces, WebSockets et requêtes autres que GET sont bloqués. Cela peut modifier le rendu. Certains sites bloquent les robots.

`rules.js` exécute 18 contrôles maison A et AA sur le DOM rendu. Ils couvrent le titre de page, la langue et son format, les images, les boutons, les liens, les champs, les titres vides, les cadres, les boutons image, les références ARIA, le focus masqué, les cases ARIA, les pistes de sous-titres, le contraste, le focus visible, les régions principales en double et les petites cibles voisines.

**Page** = `max(0, 100 − 10 × critiques − 5 × moyennes)`. **Site** = moyenne arrondie des scores des pages analysées. Les pages exclues ne comptent pas. Jusqu’à 8 captures par page et 24 par audit. Les gravités sont des priorités internes. Un score de 100 signifie qu’aucun problème n’a été détecté par ces contrôles. La qualité des alternatives, les vidéos sonores, les exceptions de taille, les arrière-plans complexes et la navigation complète au clavier nécessitent une vérification humaine.

## Stripe test

1. Dans le [bac à sable Stripe](https://dashboard.stripe.com/test/apikeys), récupérer la clé secrète de test. Dans le catalogue, créer un produit Pro avec prix récurrent mensuel et copier l’identifiant du prix. Activer le portail client et la résiliation dans le même environnement.
2. Si `.env` est absent, copier `.env.example` vers `.env`. Saisir `STRIPE_SECRET_KEY` (préfixe sk_test_) et `STRIPE_PRICE_ID` (préfixe price_).
3. Avec [Stripe CLI](https://docs.stripe.com/cli), lancer `stripe login` puis `stripe listen --forward-to http://localhost:18081/api/webhook`. Reporter le secret whsec_ du relais dans `STRIPE_WEBHOOK_SECRET` et laisser le terminal ouvert. Lancer `docker compose up -d app`.
4. Dans Mon compte, choisir Passer à Pro · Test. Utiliser uniquement la [carte de test](https://docs.stripe.com/testing) 4242 4242 4242 4242 avec date future et CVC fictif. Vérifier la réception du webhook et actualiser les quotas. Ouvrir le portail et résilier. Si la fin est différée, Pro reste actif jusqu’à échéance.
5. Le paiement hébergé reste à valider. Les tests utilisent les signatures du SDK et des réponses Stripe de test isolées. Le retour navigateur ne donne aucun droit.

## Vérification

```powershell
docker compose build
docker compose up -d
docker compose exec -T app npm run lint
docker compose exec -T app npm test
docker compose exec -T worker npm test
docker compose exec -T app node scripts/verify-worker.cjs
```

La construction lance le lint et le build React. L’intégration utilise une base en mémoire et une file avec identifiants distincts. Elle active les plafonds Pro dans cette base pour vérifier le crawl multipage. Sans Redis, le serveur lancé seul avec Node refuse les audits URL. La simulation est réservée aux tests et aux anciennes données identifiées.

## Soutenance

[Diapositives à ouvrir localement](docs/soutenance/SLIDES.html) · [Scénario](docs/soutenance/SCENARIO-DEMONSTRATION.md) · [FAQ](docs/soutenance/QUESTIONS-JURY.md) · [Résultats et limites](docs/soutenance/CONFORMITE-PROFESSEUR.md) · [Feuille de route](docs/roadmap.md)

Les audits, comptes, quotas, historique et exports sont disponibles. La validation Stripe hébergée et les huit briques avancées restent à faire.
