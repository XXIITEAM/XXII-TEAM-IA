# Civilisation Jeannette — France politique

**Point de départ : France observée au 10 décembre 2026.** Les observations portent les dates réelles de publication ou de mesure ; il n’existe pas de comptabilité publique exhaustive en temps réel. Cette branche descend de `main` sans importer `standalone`. Le monde n’est pas encore ouvert et aucun participant n’est préinscrit.

| Entrée | Contenu |
| --- | --- |
| [Finances publiques](donnees/finances-publiques.json) | Dette Maastricht par secteur/instrument, AFT distincte, comptes 2025, dépenses par fonction, séries État janvier–octobre 2026 |
| [Entreprises](donnees/entreprises.json) | TPE, PME, ETI et grandes entreprises dans le champ Ésane ; fiches distinctes de sept groupes à forte présence française |
| [Vie quotidienne](donnees/citoyens.json) | Population, chômage, salaire minimum, RSA, repères fiscaux et accès à l’assurance maladie |
| [Institutions, droit et cycle de décision](INSTITUTIONS.md) | Rôles, périmètres, procédures et preuve des effets |
| [Venir vivre ou entreprendre](CITOYEN.md) | Droits à vérifier, coûts à renseigner, parcours de création |
| [Registre et calcul mensuel](registre.mjs) | Contrôles de cohérence et projection sans valeur substituée |

```sh
node france-jeannette/registre.mjs
node --test france-jeannette/registre.test.mjs
```

**Ce qui est exécutable aujourd’hui :** lecture des données et sources, passage des cumuls aux flux mensuels, masse TPE-PME sans double compte, projection de dette consolidée avec entrées explicites. Une projection n’est ni un chiffre publié ni une prévision. Il reste à raccorder les règles détaillées de paie, prestations, logement, fiscalité, trésorerie et refinancement par administration, les comptes territoriaux, les impacts socio-économiques et le vote authentifié. Aucun compteur de test ne fait disparaître ces manques.

La branche est publique : pas de secrets, de comptes privés, de situations individuelles réelles ni de données de travail.
