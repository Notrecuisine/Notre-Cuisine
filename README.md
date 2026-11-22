# Notre Cuisine — prototype V1

Cette première version est une application web installable (PWA), pensée pour iPhone.

## Fonctionnalités incluses
- Ajouter, modifier et supprimer des recettes.
- Recherche dans les noms **et dans les ingrédients** (ex. `semoule`).
- Filtrer par catégorie.
- Notation de difficulté de 1 (très facile) à 5 (très difficile).
- Filtrer sur une difficulté précise ; le raccourci « Recettes faciles (1/5) » affiche les recettes notées 1.
- Favoris, temps de préparation/cuisson, portions.
- Ajustement indicatif des quantités selon le nombre de personnes.
- Liste de courses et planning hebdomadaire.
- Notes personnelles.
- Import/export de sauvegarde JSON.
- Sauvegarde locale dans le navigateur de l'appareil.

## Important : partage multi-personnes
Le partage avec invitation et synchronisation n'est **pas encore activé** dans ce prototype. Les données sont enregistrées localement sur l'appareil. Pour rendre l'espace commun réellement collaboratif, il faudra déployer l'application en HTTPS et connecter une base de données avec authentification et droits d'accès (par exemple Supabase). Ne partagez pas ce prototype en pensant que les recettes se synchronisent déjà entre les membres.

## Tester sur ordinateur
Ouvrir `index.html` dans un navigateur récent. Pour le service worker/PWA, utiliser un hébergement HTTPS ou un serveur local.

## Installer sur iPhone
1. Déployer le dossier sur un hébergement HTTPS.
2. Ouvrir l'adresse dans Safari.
3. Toucher Partager, puis « Sur l'écran d'accueil ».
4. Ouvrir l'icône Notre Cuisine.

## Prochaine étape recommandée
Créer le projet Supabase, configurer l'authentification par invitation e-mail, les tables `households`, `members`, `recipes`, `recipe_notes`, `shopping_items` et `meal_plan`, puis activer les règles RLS pour que seuls les membres d'un même espace puissent accéder à ses données.

## Limites du prototype
- L'import depuis URL et la reconnaissance de texte sur photo ne sont pas automatisés : le champ URL est mémorisé et la photo peut être jointe à la fiche.
- La mise à l'échelle des ingrédients fonctionne pour les quantités numériques en début de ligne ; les conversions culinaires complexes nécessitent une validation.
- Les images d'exemple sont chargées depuis Unsplash si aucune photo n'est ajoutée.
