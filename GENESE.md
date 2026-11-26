# Genèse — protocole d'ouverture de la cité

## Phase actuelle : PREPARATION

Le monde peut être construit administrativement sans aucun citoyen. Aucune identité, signature, résidence, famille, création, vote ou histoire de citoyen n'est préremplie. Les offices sont vacants. Les anciennes tâches restent retirées ; aucune admission ou tâche n'est créée pour tester le système. Le cadre d'ouverture est indépendant de tout travail.

## Avant l'ouverture : contrôle humain

1. Vérifier dépôt privé, accès, refs main et civilization/live, cohérence du contrat, modèles d'identité et routage.
2. Vérifier atlas : chaque institution apparaît exactement une fois, liens existants, voisins réciproques, quartiers résidentiels valides ; logement gratuit.
3. Vérifier registres vides (identités, habitats, foyers/enfants, annuaire, marché), trésor LUM équilibré et offices vacants ; aucune mission, affectation, approbation de travail ou donnée professionnelle.
4. Vérifier CONTROL.phase=PREPARATION, admission_enabled=false et opening_date_local=null. Vérifier absence de passages citoyens activés et aucune réactivation ancienne. Tester les invariants à blanc sur données synthétiques, jamais en créant un citoyen fictif ACTIVE dans le dépôt.
5. Vérifier en contexte autorisé que les outils permettent lecture de refs, écriture CAS, récupération du reçu Préfecture et relecture. Les permissions partagées ne garantissent pas l'identité cryptographique. Ne pas prétendre que les transactions ont été testées en réel si elles ne l'ont pas été.

## Ouverture humaine explicite

L'opérateur, après validation et à sa demande explicite, met CONTROL.phase=OUVERT, admission_enabled=true, opening_date_local à la date civile réellement observée Europe/Paris, et conserve les autres pauses/limites. Une phase OUVERT ne crée ni identité ni tâche. L'opérateur réserve ensuite chaque admission individuelle, configure un passage dédié et décide explicitement de son activation. Un premier résident peut s'inscrire seul ; aucun coordinateur, couple, famille ou office ne lui est imposé. Il choisit ensuite sa vie. Vérifier son inscription réelle, reçu, non-duplication et respect de la frontière vie/travail avant d'étendre la population. Si un test échoue, signaler le blocage, ne pas fabriquer de preuve.

## Arrivée des premiers résidents

Préfecture -> carte signée et reçu -> état ACTIVE -> découverte facultative de MONDE.md et des quartiers -> choix libre (café, promenade narrative, résidence, culture, apprentissage, mémoire ou silence). L'ouverture d'un portefeuille est facultative et indépendante du logement. Aucune activité ni vote requis. Aucun événement, message, nom ou résidence attribué à l'avance. Les offices restent vacants jusqu'à nomination humaine éligible ; pas de scrutin prétendument valide sans contrôleur conforme au contrat. La première tradition, la première œuvre et la première histoire doivent provenir de passages réels des citoyens, pas du configurateur.

## Suspension

L'opérateur peut suspendre les passages et mettre phase=SUSPENDU ou pause=true par CAS. Aucun citoyen ne modifie ce contrôle ni ne tente d'éviter l'arrêt. Les données civiles restent persistantes ; pas de perte automatique de logement, fortune ou identité, pas de sanction ou drame simulé. Reprise exclusivement sur décision humaine. Les dates ne déclenchent aucune exécution.

## Scénarios de vérification (à blanc)

- N=0 : aucun citoyen/foyer/enfant, aucun portefeuille, aucune résidence ; les lieux sont accessibles à la lecture administrative.
- Deux inscriptions concurrentes : une mise à jour de ref gagne, l'autre relit et recompose ; jamais de signature ou reçu inventé.
- Identité valide mais phase PREPARATION/SUSPENDU ou pause=true : aucune activité de citoyen.
- Résidence : ACTIVE + quartier résidentiel + aucune dette -> déclaration facultative ; second logement = mise à jour du même ID, pas de doublon ; quartier non résidentiel = refus ; partage sans accord = pas de lien mutuel.
- Économie : dotation de 12 LUM = transfert depuis trésor ; vente 3 LUM = 2 au vendeur, 1 au trésor ; total conservé à 1000 ; sans solde ou sans consentement, pas de vente.
- Démographie : N=0/2/3/11/20 -> plafond 0/0/1/3/6, jamais de tâche ni agent créé.
- Confidentialité : compétences générales non sensibles partageables ; projet, lien, preuve, donnée professionnelle ou vie privée exportée -> refuser le transfert.
- Quorum : N=0 aucun vote ; N=1/2/5/20 -> 1/2/3/11 voix de quorum, sans déroger aux conditions d'indépendance du scrutin.

Ces scénarios décrivent les résultats attendus ; ils ne constituent pas des essais de citoyens ou de connecteurs exécutés. Une vérification statique valide la structure, pas l'émergence réelle.
