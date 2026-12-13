# Lancer la démonstration

1. Ouvrir Docker Desktop et attendre le démarrage du moteur Linux. Utiliser le dossier contenant compose.yaml.
2. Double-cliquer sur Demarrer.cmd et attendre http://localhost:18081. Un premier lancement construit les images.
3. Vérifier le compte gratuit du jury, son projet et ses trois crédits. Utiliser un autre compte pour répéter. Tester le relais Stripe selon le [README](../../README.md#stripe-test).
4. Vérifier que test-site/index.html contient l’image sans attribut alt. Préparer l’éditeur et ouvrir le tableau de bord.
5. Pour arrêter, utiliser Arreter.cmd. Les données restent dans les volumes.

## Secours dans PowerShell

```powershell
docker compose up -d --wait
docker compose ps
docker compose exec -T redis redis-cli ping
docker compose logs --tail 20 app worker
Start-Process http://localhost:18081
```

Si le port est occupé, identifier la copie active avec `docker compose ls`. Si le code a changé, utiliser `docker compose up -d --build`. Si une redirection change de domaine, demander l’URL publique finale. Si robots.txt refuse le chemin, choisir une autre page autorisée. En cas de panne Internet, montrer le site Docker et signaler la limite au jury.
