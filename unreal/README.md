# Civilisation Jeannette · Unreal Engine 5.9

Port expérimental de la branche France. Le dépôt public contient les scripts, pas les modèles Meshy ni leurs textures, les fichiers de scène générés, les identifiants ou les liens de transfert privés.

## Ouvrir la rue sur le poste de développement

Ouvrir `unreal/CivJeannette.uproject` avec Unreal 5.9. Si le projet n’apparaît pas dans « Mes projets », passer par « Parcourir ». Dans le tiroir de contenu, ouvrir la carte `/Game/RuePilote` ; sélectionner « Caméra isométrique » dans la scène pour retrouver le cadrage de présentation.

La rue montée sur le poste de développement comprend la maison normande, le café, Camille et Léonie, la chaussée et ses trottoirs. Le cadrage orthographique a été vérifié dans l’éditeur après correction du chevauchement avec le terrain du modèle. La carte et les imports restent locaux.

## Reconstituer la scène à partir des sources

1. Déposer le paquet privé dans `unreal/SourceAssets/` : `maison-normande.glb`, `cafe-normand.glb`, `camille-marche.glb`, `leonie-marche.glb`.
2. Dans l’éditeur, exécuter `Content/Python/import_art.py`. Vérifier les imports dans `/Game/Civilisation/Port` et le compte rendu `Saved/CivilisationImport.json`.
3. Exécuter `Content/Python/build_rue.py`, puis `Content/Python/qualify_rue.py` sur la carte `/Game/RuePilote`. Conserver les changements locaux existants et vérifier le rendu avant de sauvegarder.

## Jouer la rencontre dans l’éditeur

Sur la carte `RuePilote`, exécuter une fois `Content/Python/build_encounter.py` pour créer `/Game/Civilisation/RuePilote_Trajets` si elle n’existe pas. Ouvrir cette séquence dans Sequencer, activer le verrouillage de la caméra de la séquence si nécessaire, puis lire depuis le début. Camille et Léonie se rejoignent sur le même trottoir, s’arrêtent face à face et échangent quatre répliques sous-titrées. Lecture vérifiée dans Unreal 5.9 ; pas de doublage ni de synchronisation des lèvres. Cette scène est une démonstration écrite, pas une décision des IA. Le journal de civilisation reste une source distincte en lecture seule. Ce port ne modifie ni `main`, ni la branche France, ni le Site.
