# Yassine NASR · tableau de bord et PDF

## Responsabilités et code

Dans frontend/src/App.jsx, launch envoie l’audit, follow suit son identifiant, reopen recharge un rapport et exportPDF produit le document. React gère les états, Recharts les courbes, jsPDF et AutoTable le rapport. App.css adapte la navigation au mobile. public/app.js gère l’espace compte.

## Démonstration

Montrer le projet, les deux adresses si plusieurs audits sont actifs, puis les filtres par gravité et critère. Ouvrir Voir, lire la capture, le sélecteur et l’extrait. Exporter le PDF, ouvrir le fichier et revenir à l’historique.

## À dire

« Je conserve chaque progression par identifiant. Le rapport sélectionné affiche les pages du worker et reste accessible par la session du propriétaire. La courbe reprend les scores du projet. »

## Questions

**Comment éviter qu’un audit écrase le précédent ?** jobs conserve les états et selected désigne le rapport actif. Chaque résultat reste en base.

**Comment éviter les captures déformées ?** exportPDF applique le même facteur à la largeur et à la hauteur, puis ajoute la pagination.

**Pourquoi garder un tableau en plus du graphique ?** Un lecteur peut retrouver les valeurs exactes et les rapports sans devoir interpréter une courbe.
