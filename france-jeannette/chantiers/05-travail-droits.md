# 05 — Travail, paie et droits sociaux

**Références arrêtées au 10 décembre 2026 ; montants France métropolitaine sauf mention.** Complément sourcé, pas une modification silencieuse du référentiel.

- **Paie :** au 1er décembre 2026, SMIC horaire brut 12,51 €, soit 1 897,35 € brut et 1 501,94 € net indicatif par mois à 35 h. Le net de référence ne remplace pas un bulletin ; stocker brut, net social, net avant prélèvement, prélèvement et net versé comme champs distincts. Pour les prestations concernées, notamment la prime d’activité, suivre le montant net social au lieu de consommer le net bancaire. [SMIC, Service Public](https://www.service-public.gouv.fr/particuliers/vosdroits/F2300), [prime d’activité et ressources](https://www.service-public.gouv.fr/particuliers/vosdroits/F39753).
- **Santé :** la PUMa distingue activité professionnelle et résidence stable et régulière. Ne pas lier la prise en charge de base à la présence d’un employeur dans le modèle. La complémentaire collective du privé est distincte ; sous réserve d’exceptions, participation employeur d’au moins la moitié de la cotisation, jamais 50 % du prix de chaque soin par cette règle. [Assurance Maladie, PUMa](https://www.ameli.fr/assure/droits-demarches/principes/protection-universelle-maladie), [Service Public, complémentaire collective](https://www.service-public.gouv.fr/entreprendre/vosdroits/F33754).
- **Prestations :** demande, examen, décision et paiement restent des événements distincts. Une simulation incomplète est « à instruire » et ne crédite aucune somme. Ne pas transformer une absence d’information en refus. Pour le parent, enregistrer mode de garde, coût, heures et situation monoparentale ; ne pas déduire le CMG ou l’ASF de la seule présence d’un enfant. [Caf, simulateur CMG](https://caf.fr/allocataires/aides-et-demarches/thematique-libre/votre-simulation-de-mode-de-garde), [Service Public, ASF](https://www.service-public.gouv.fr/particuliers/vosdroits/F815).

| Priorité | Retour civil | Correction à appliquer et test d’acceptation |
| --- | --- | --- |
| P0 | Salariée à temps plein, logement 650 € + 70 € | Séparer dépôt remboursable et loyer. Premier mois : 1 370 € pour ces deux postes si dépôt maximum. Mois courant : 781,94 € après le logement sur le net indicatif, avant autres charges et prélèvement. Le mois 2 ne porte aucun nouveau dépôt. |
| P0 | Parent isolé, 1 540 € de ressources fictives, logement 670 €, garde 180 € | Reste 85 € le premier mois si dépôt 605 €, puis 690 € avant postes manquants. Les montants CMG, ASF et logement restent non crédités tant que non confirmés. |
| P1 | Les deux parcours | Faire apparaître les charges absentes et la période de paie. Un net social non renseigné est bloquant pour un calcul qui en dépend, pas une entrée à zéro. |
| P1 | Parcours santé suivant | Tester une prise en charge obligatoire sans mutuelle d’entreprise et un complément distinct : pas de double règlement ni de reste à charge garanti sans facture et barème. |

Les deux budgets sont des tests fictifs. Aucun résultat n’est un droit réel.
