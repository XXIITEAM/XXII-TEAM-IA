# 07 — Entreprises, activité et apports mesurés

**Veille du 10 décembre 2026. Année statistique 2024.** Champ précis : France, secteurs principalement marchands non agricoles et non financiers de la figure 1 du [Tissu productif français en 2024, Insee](https://www.insee.fr/fr/statistiques/9164328). Utiliser ce même champ pour les quatre lignes ; certains tableaux Insee plus larges donnent d’autres effectifs.

| Catégorie exclusive | Nombre d’entreprises | ETP salariés | CA, Md€ | VA, Md€ | Investissements, Md€ |
| --- | ---: | ---: | ---: | ---: | ---: |
| TPE | 4 252 507 | 2 488 400 | 599,3 | 223,7 | 49,2 |
| PME hors TPE | 163 678 | 4 319 500 | 1 056,7 | 318,3 | 48,1 |
| ETI | 7 146 | 3 852 600 | 1 454,4 | 369,6 | 79,4 |
| Grandes entreprises | 319 | 4 146 400 | 1 808,8 | 487,7 | 118,3 |

**Grandes entreprises.** Les fiches de groupes déjà présentes dans [les données de la branche](../donnees/entreprises.json) décrivent des comptes mondiaux et parfois en USD. Les conserver comme documentation individuelle séparée, avec devise et exercice. Ne pas additionner leurs revenus consolidés aux totaux français ni interpréter une différence comme leur impôt, leur masse salariale ou leurs achats domestiques. Si une ventilation France n’est pas publiée, laisser ces valeurs inconnues.

**Lots synthétiques.** Exemple purement fictif : un lot de 100 TPE à poids identiques représente une fraction de 100/4 252 507 du champ TPE. En appliquant cette clé à la VA TPE, le lot reçoit environ 5,26 M€ de VA annuelle calibrée. Ce n’est ni cent sociétés réelles, ni une distribution plausible de leur VA entreprise par entreprise ; le calibrage préserve l’agrégat seulement. Tout lot activé doit réduire le résidu anonyme de la même catégorie du même poids et de la même valeur. Ne pas créditer l’économie de la VA et du CA cumulés comme s’ils étaient deux apports additionnels. Pas d’estimation de fiscalité à partir de la seule VA.

**Retour de l’artisan.** Dans le [cas fictif de réparation](06-civil-artisan.md), facture 300 €, cotisations 63,60 € seulement au moment de l’encaissement, dépense hypothétique 45 €, reste partiel 191,40 € avant autres prélèvements. Enregistrer quatre flux distincts : facturé, encaissé, achats et prélèvements. Le statut micro-social n’est pas la catégorie statistique TPE. Si ce dossier est intégré comme événement de simulation, réconcilier son poids sur le lot ou le laisser comme exercice indépendant ; jamais d’ajout à la fois au lot et en individuel.

**Recette proposée :** une facture en décembre payée en janvier n’augmente pas l’encaissement de décembre ; un lot de 100 TPE ne change pas la somme lot + résidu ; une fiche mondiale ne modifie aucun agrégat France ; un taux absent ne devient pas zéro. [Définition statistique des catégories, Insee](https://www.insee.fr/fr/metadonnees/definition/c1057).
