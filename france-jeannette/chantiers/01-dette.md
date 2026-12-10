# 01 · Responsable dette et financement

## Relevé du 10 décembre 2026

- **Dette de Maastricht des APU** : 3 595,5 Md€ au 30 juin 2026, 119,0 % du PIB. L’Insee publie une dette d’État consolidée de 2 942,1 Md€, 69,2 Md€ pour les ODAC, 274,9 Md€ pour les collectivités et 309,4 Md€ pour les administrations sociales. L’écart d’arrondi de −0,1 Md€ est conservé séparément. [Insee T2](https://www.insee.fr/fr/statistiques/9053525)
- **Titres négociables de l’État** : 2 921 146 886 290 € au 31 octobre et 2 915 327 810 833 € au 30 novembre, soit −5 819 075 457 € sur cet encours précis. Ce n’est ni le delta de Maastricht, ni le déficit de novembre, ni une économie d’intérêts. [AFT octobre](https://www.aft.gouv.fr/fr?lang=fr), [AFT novembre](https://www.aft.gouv.fr/fr).
- **Charge d’intérêts observée** : 64,7 Md€ pour les APU consolidées sur l’année civile 2025, hors correction SIFIM dans la présentation détaillée. Aucun taux moyen de dette ni charge de décembre 2026 n’est déduit de ces encours. [Comptes des APU, figure 4](https://www.insee.fr/fr/statistiques/8997691).

## Correction du modèle et test attendu

Maintenir des journaux séparés : encours Maastricht par trimestre, titres d’État par mois, solde budgétaire de l’État, et projection APU. Un scénario de dette applique une variation de dette à partir du besoin de financement et d’un ajustement stock-flux explicitement renseigné. Une mesure inscrite comme dépense supplémentaire ne modifie pas une observation réelle. Refuser les mensualités sans données ou hypothèses explicites ; ne pas interpoler un encours « observé ». Le tableau des maturités de titres est le prochain lot à importer et à dater avant de simuler le refinancement.