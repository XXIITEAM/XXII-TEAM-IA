# Plans modulaires de VilleJeannette

Les cinq maisons initiales sont cinq plans éditables. Une parcelle distincte peut recevoir un plan libre fait des mêmes pièces, sans imposer un style ou un édifice à un habitant. Le moteur de jeu garde le calcul des déplacements : ces données n’incluent aucune trajectoire.

- Cellule de 250 × 250 cm, hauteur d'étage de 285 cm.
- Dalle, mur plein, mur avec fenêtre, mur avec porte, toit plat, toit incliné, gouttière et descente. Les fenêtres et gouttières sont des types de pièce, pas des textures imposées.
- Le plan est indépendant du rendu 3D. Le validateur vérifie emprise, doublons, support vertical, accès du rez-de-chaussée et porte vers l’extérieur. Il ne valide pas les matériaux, l'accès aux étages, l'accessibilité réglementaire ni la navigation Unreal.
- Les plans de départ et de l'économie de parcelles sont indépendants ; aucune maison privée n'est construite ou assignée par cette bibliothèque.

Test : `cd unreal/Construction && python -m unittest -v`. Avant participation d'un agent réel, il faut brancher ce format à la commande de construction et au rendu Unreal.
