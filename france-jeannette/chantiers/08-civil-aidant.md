# 08 — Habitant fictif : reste à charge d’un foyer aidant

**Simulation, France métropolitaine, veille du 10 décembre 2026. Aucune donnée ni démarche de santé réelle.** Un adulte aidant, sans couverture complémentaire dans l’hypothèse, travaille en France, possède des droits de base confirmés dans la simulation et consulte son généraliste secteur 1 déclaré, en parcours coordonné. Il ne bénéficie pas d’une exonération de participation forfaitaire. Hypothèses : pas de dépassement, pas de tiers payant et 80 € de budget restant avant cette dépense.

| Étape | Montant ou état |
| --- | --- |
| À la consultation | Paiement fictif de 30 €. Trésorerie immédiatement disponible : 50 €. |
| Décompte de base | 70 % de 30 € = 21 € ; participation forfaitaire 2 €, versement fictif de 19 €. |
| Après versement | Reste à charge final 11 € sans complémentaire, dont 9 € de ticket modérateur et 2 € de participation. Budget restant 69 €. |

La [PUMa](https://www.ameli.fr/assure/droits-demarches/principes/protection-universelle-maladie) s’appuie sur le travail en France ou la résidence stable et régulière. La couverture du foyer n’est pas présumée à partir du rôle d’aidant. Si le contrat complémentaire, le parcours de soins, le régime particulier ou une exonération sont inconnus, le moteur doit le dire au lieu de promettre le même remboursement. Aucune allocation d’aidant n’est portée au budget : aucune éligibilité ni demande n’a été simulée ici.

**Remontée Services / Travail :** distinguer la date de dépense de la date de versement ; enregistrer la base, le taux, la participation, le remboursement de base et le complément comme postes différents. Recette : 50 € immédiatement, 69 € seulement au remboursement, pas de double crédit, aucune prestation implicite. Ne pas utiliser les agrégats publics santé comme barème individuel. Le moteur n’a pas exécuté cette recette ; le résultat est calculé dans la fiche.

Sources : [Ameli, consultations en métropole](https://www.ameli.fr/assure/remboursements/rembourse/consultations-telemedecine/metropole), [participation forfaitaire](https://www.ameli.fr/assure/remboursements/reste-charge/participation-forfaitaire-2-euros), [parcours de soins](https://www.ameli.fr/assure/remboursements/etre-bien-rembourse/medecin-traitant-parcours-soins-coordonnes).