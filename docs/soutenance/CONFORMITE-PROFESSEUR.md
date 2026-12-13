# Sujet 3 · vérification du 13 décembre 2026

## Minimum

| Brique | État et preuve |
|---|---|
| Crawl | Trois pages, profondeur bornée, robots.txt, Redis, deux audits publics simultanés et reprise après actualisation. |
| Rendu | Chromium exécute du JavaScript. Les dépendances tierces bloquées peuvent limiter le rendu. |
| Moteur | 18 contrôles maison A et AA. Les contrôles de focus, contraste, cibles et sous-titres sont partiels. |
| Anomalies | Critère, gravité, sélecteur, extrait et conseil. Captures limitées à huit par page et 24 par audit, selon visibilité. |
| Score | Calcul par page et moyenne du site documentés dans le README. |
| Tableau de bord | Projets, historique, courbe, filtres, réouverture et suivi testés. La courbe peut comparer des URL différentes du même projet. |
| Export | PDF sans alerte, avec une alerte, avec 42 alertes et multipage ouverts et contrôlés sur échantillons. |
| Comptes, API et abonnement | Comptes, isolation, quotas et API testés. Signature SDK et transitions testées avec doubles. Checkout, portail et résiliation hébergés restent à prouver. |

## Mesures locales

Durées observées depuis l’envoi jusqu’au constat de fin par le navigateur, arrondies. Les résultats externes peuvent varier.

| Adresse | Secondes | Pages | Score | Alertes | Captures | PDF |
|---|---:|---:|---:|---:|---:|---|
| https://www.w3.org/WAI/demos/bad/before/home.html | 9,97 | 1 | 0 | 42 | 8 | oui |
| https://www.w3.org/WAI/demos/bad/after/home.html | 1,61 | 1 | 100 | 0 | 0 | oui |
| http://test-site/ | 0,80 | 1 | 90 | 1 | 1 | oui |
| http://test-site/fixed.html | 0,66 | 1 | 100 | 0 | 0 | oui |
| http://test-site/ après ajout de alt | 0,66 | 1 | 100 | 0 | 0 | oui |
| http://test-site/ avec plafonds Pro en mémoire | 3,60 | 3 | 93 | 2 | 2 | oui |

La page initiale a été restaurée. Un 100 indique uniquement l’absence d’alertes détectées. Certaines images de mise en page peuvent être décoratives. Un texte alternatif présent mais faux peut passer le contrôle.

## Avancé

Aucune brique avancée complète revendiquée. Restent à faire les corrections IA, les simulations visuelles et d’ordre de lecture, le parcours Tab avec détection des pièges, la CLI et l’Action de régression avec badge, l’extension, les alertes planifiées, le brouillon RGAA et la mesure de précision sur corpus. Le contrôle axe-core ponctuel de notre interface ne mesure pas la précision du moteur.

## Règles communes

Version v1.0.0 existante. CI, Compose, ADR, OpenAPI et supports présents. GitHub a renvoyé main non protégée au diagnostic. Vérifier la relecture par un autre membre, la protection, le Project, l’invitation du professeur et la désignation du Product Owner et du responsable infra. Ne présenter comme taguée qu’une révision réellement publiée.
