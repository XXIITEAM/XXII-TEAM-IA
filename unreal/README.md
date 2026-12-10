# Civilisation Jeannette · Unreal Engine 5.9

Projet de test isolé, issu de la branche France. Ce dépôt étant public, **aucun GLB Meshy, identifiant ni URL signée n’y est stocké** ; les modèles originaux sont apportés à l’installation locale par un paquet privé.

## Lot à importer

- `maison-normande.glb` et `cafe-normand.glb` : géométrie et textures d’origine.
- `camille-marche.glb` et `leonie-marche.glb` : modèles originaux, squelette et cycles de marche originaux.

Copier le lot dans `unreal/SourceAssets/` sur le PC de développement uniquement. Ne pas publier des créations privées dans ce dépôt public sans décision distincte. Importer via Interchange vers `/Game/Civilisation/Port`.

## Validation du port

1. Vérifier la détection des deux bâtiments et des deux personnages, textures comprises.
2. Vérifier les Animation Sequences, la pose à l’arrêt et l’échelle réelle.
3. Créer une scène orthographique à partir du projet et vérifier la marche jusqu’à un point d’arrêt.
4. Le journal public reste une entrée en lecture seule. Aucun événement d’IA fabriqué, aucun changement de `main`, de la branche France ou du Site en ligne.

Le projet est un point de départ. La présence de ce dossier ne valide pas l’import ni la lecture sous Unreal.
