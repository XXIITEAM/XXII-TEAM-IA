# Registre de quartier portable
Les identités, logements, portes et lieux sont des données. Les noms sont des libellés, plusieurs personnes peuvent partager un logement et les portes ont des identifiants stables. Aucun itinéraire, emploi du temps ou scénario d'interactions n'est enregistré.

Vérifier avec `python unreal/SourceData/district.py unreal/SourceData/rue-vivante.json`. Le registre est validé hors moteur, mais n'est pas encore lu par le runtime RueVivante. Le logiciel d'observation n'invente aucune action. Une fois la navigation géométrique branchée, une destination libre provient de l'habitant, et le moteur calcule puis vérifie la faisabilité du déplacement et les accès. Les autorisations de visite restent distinctes de la navigation.
