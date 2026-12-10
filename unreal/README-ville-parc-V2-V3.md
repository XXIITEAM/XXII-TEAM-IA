# VilleJeannette : parc, lots et cheminements

Sources et plans uniquement. Ne contiennent aucun .umap, .uasset, DLL, .GLB, capture ou donnée d'agent.

Projet Unreal 5.9 dédié VilleJeannette, carte de départ /Game/VilleJeannette déjà générée (atlas 5), avec les matériaux et modules ville précédents. Déposer les scripts Python côte à côte, les JSON dans SourceData. Les versions sont créées séparément : V1 reste intacte.

1. build_ville_parc_lots.py duplique V1 vers /Game/VilleJeannetteV2, aménage le parc et garde cinq maisons, quatre parcelles libres. En cas d'AsyncLoadLock au premier rebuild, relancer rebuild_ville_v2_nav.py : il attend l'éditeur et vérifie Recast avant sauvegarde.
2. build_ville_parc_linked.py duplique V2 vers /Game/VilleJeannetteV3, rapproche les cinq coques du parc et relie ses quatre seuils à de vrais trottoirs. Le test vérifie la collision des dalles, leur couverture et leur non-recouvrement puis les routes Recast et le mur végétal.
3. Fusionner seulement Observer-DefaultInput.delta.ini dans DefaultInput.ini, pour retirer les sept conflits de diagnostic Unreal sans modifier les commandes des autres projets.
4. Jeu Développement : UnrealEditor.exe PROJECT /Game/VilleJeannetteV3 -game -windowed -ExecCmds="py ABSOLUTE_SCRIPT/play_ville_observer_v3.py". Pour V2, remplacer map et script par /Game/VilleJeannetteV2 et play_ville_observer.py.
F1 panorama, F2 mairie, F3 parc, F4 terrains, F5 promenade observateur (flèches et Q/E). Page Haut/Bas zoome en vue orthographique. Aucun habitant, achat ou événement économique n'est simulé.
