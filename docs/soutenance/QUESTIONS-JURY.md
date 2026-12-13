# Questions du jury

**Pourquoi une file ?** Le crawl prend plusieurs secondes. Une réponse 202 libère la requête et chaque identifiant conserve son propre suivi.

**Deux clics peuvent-ils dépasser le quota ?** La condition et l’insertion partagent une seule instruction SQLite. Les demandes concurrentes voient les réservations déjà inscrites.

**Que se passe-t-il si le site échoue ?** Un travail accepté consomme un crédit. Si la file refuse le travail, le crédit est rendu. L’interface indique l’échec.

**Comment évitez-vous une page privée ?** Le worker vérifie l’origine et les IPv4, conserve l’adresse validée et refuse les changements d’origine. Le site Docker est une exception explicite.

**Pourquoi 93 pour le site de test multipage ?** Les pages valent 90, 90 et 100. La moyenne de 280 divisé par trois donne 93 après arrondi.

**Une image avec alt vide est-elle conforme ?** Cela dépend de son rôle. Une image décorative peut avoir une alternative vide. Une image qui transmet une information doit avoir un équivalent utile.

**Pourquoi une capture manque-t-elle ?** L’élément peut être invisible, avoir disparu ou dépasser le budget. Le sélecteur et l’extrait restent dans le rapport.

**Pourquoi deux écrans ?** L’espace compte conserve les formulaires HTML natifs. React affiche les analyses détaillées. Ils partagent la session, les projets et les données de l’API.

**Comment distinguer un test Stripe d’un vrai parcours hébergé ?** Les tests locaux vérifient la signature avec le SDK et contrôlent les réponses simulées. Il faut aussi montrer Checkout test, la livraison du webhook et la modification réelle des limites.

**Pourquoi éviter de promettre la conformité ?** Un programme ne peut pas évaluer seul la pertinence des textes, le contexte et toute l’expérience clavier. Une revue humaine complète les résultats.
