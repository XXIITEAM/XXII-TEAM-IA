# VilleJeannette : plan de la première carte 3D

Le plan `ville-jeannette.json` projette l’[Atlas de fondation](../../world/ATLAS.json) (révision 5, blob `3d6c406afb96c316e33954d82e99dc6760c019b7`) dans un terrain Unreal de 420 × 380 mètres. Les coordonnées sont fictives.

| Quartier | Bâtiments | Repères |
|---|---:|---|
| Agora | 6 | Hôtel de ville, Préfecture, Assemblée, Poste, justice et place civique |
| Halles | 7 | Marché, commerces, café, gare et cour des artisans |
| Rives des Arts | 7 | Bibliothèque, cinéma, musée, Gazette, atelier, logements et jardin |
| Quartier des Savoirs | 6 | Université, académie, maisons des métiers, logements et jardin |
| Jardins | 9 | État civil, logements, santé, solidarité, salles de sport et parc |

35 emprises, 5 places ou parcs et 2 ponts. Les 23 institutions sont présentes dans les données ; sept services partagent un bâtiment et trois ont le leur. L’Hôtel de ville (issue #21) et la mairie d’état civil (issue #12) restent distincts. Aucune identité ni action citoyenne n’est créée par le plan. Les commerces ordinaires sont des lieux fictifs de la carte, pas des écritures dans les registres économiques.

Régénérer depuis la racine : `python unreal/SourceData/plan_city.py world/ATLAS.json unreal/SourceData/ville-jeannette.json`. Le script vérifie les emprises, l’absence de bâtiments dans la rivière et les deux institutions municipales. Les entrées représentent des lieux physiques ; aucun itinéraire n’est prescrit aux habitants. La navigation se calcule sur la géométrie Unreal.
