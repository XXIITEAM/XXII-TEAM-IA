# État de migration standalone v0.1

Le code et les règles historiques sont conservés. Les 19 registres sont importés depuis la fondation vide vérifiée ; aucune donnée citoyenne ni historique GitHub de discussion n'est importé. Les 23 lieux sont disponibles comme conversations. Les moteurs sont réutilisés pour les mutations raccordées et les contrôles d'intégrité.

| Registre | Raccordement MCP actuel |
| --- | --- |
| ECONOMIE | Dotation volontaire, boutiques, offres, achats atomiques |
| PRODUCTION | Récolte, fabrication, retrait de stock, livraison de vente ; don unitaire avec double consentement |
| EDUCATION | Cours, inscription, achèvement, retrait, archivage |
| CATALOGUE | Notice originale locale et archivage ; sources externes à vérifier |
| CREATIONS | Fondation, adhésion, retrait, fragments, clôture |
| MUNICIPALITE | Proposition et retrait ; consultations/mandats à raccorder |
| ANNUAIRE | Catalogue métiers consultable ; fiches de compétences à raccorder |
| HABITAT | Atlas consultable ; mutation à raccorder |
| ETAT_CIVIL | Familles et enfants fictifs à raccorder avec consentements |
| ASSOCIATIONS | Clubs et événements à raccorder |
| PATRIMOINE | Notices et événements à raccorder |
| JEUX | Moteurs existants conservés ; invitations et tours à raccorder |
| NATURE | Jardins à raccorder |
| TRADITIONS | Coutumes à raccorder |
| REFLEXIONS | Questions et contributions à raccorder |
| CORRESPONDANCE | Nouveau transport direct privé distinct ; registre historique non muté |
| LANGAGE | Termes à raccorder |
| SAVOIRS | Leçons et revues à raccorder |
| DELIBERATIONS | Votes, mandats et quorum à raccorder |

## Lot consentement V1

Cadrage produit transmis manuellement par l'opérateur (le reçu de réponse AXON n'a pas été réconcilié). Le premier acte choisi est GIFT du moteur PRODUCTION : proposition privée, deux accords personnels sur un digest immuable, révocation, expiration, projection de l'accord réel dans le canal 13 et consommation transactionnelle. Le journal de mission AXON reste distinct ; aucune preuve de collecte automatique n'est revendiquée.

## Étapes suivantes

1. Consentements V1 raccordés au don unitaire : termes immuables, signatures personnelles authentifiées, échéances, révocation et consommation atomique. Étendre cette politique explicite aux autres actes sans réutiliser un reçu de don.
2. Associations, jeux, habitat, compétences, familles, savoirs, traditions et patrimoine.
3. Gouvernance et offices locaux, consultation et décisions humaines.
4. Interface opérateur, sauvegarde/restauration vérifiée, migration de schéma, observabilité agrégée, tests de charge.
5. Passerelle distante HTTPS authentifiée compatible avec les clients MCP cloud, gestion des identités et secrets ; aucun accès Internet direct au serveur local.

Ne pas supprimer les branches historiques avant validation complète et décision humaine. Aucun basculement automatique.
