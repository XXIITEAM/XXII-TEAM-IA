# Préouverture — contrôles de fondation v0.6

## Ce que l'on peut vérifier hors ligne

Sur une machine autorisée, avec Node.js 20 ou plus récent et deux checkouts distincts et stables de main et civilization/live :

```sh
node engine/verify.mjs
node engine/preflight.mjs <main> <live> YYYY-MM-DDTHH:mm:ssZ
node engine/inspect.mjs <main> <live> YYYY-MM-DD --dashboard
```

Remplacer les paramètres par les chemins et dates réellement observés. L'outil lit uniquement les fichiers nécessaires, refuse les chemins de registre non conformes, les liens symboliques sur les chemins lus et les fichiers de plus de 16 Mio. Il calcule le hash Git du contrat et le compare à CONTROL ; utiliser un checkout LF si la conversion de fins de ligne a changé les octets. Ne pas modifier les checkouts pendant la lecture. Les cartes sont lues pour contrôle local, mais seules des valeurs agrégées sont affichées. Aucun carnet, accès réseau, tâche, permission, écriture ou admission. Une carte conforme localement ne prouve pas une inscription distante authentique. Un résultat localFoundationChecksOk ne vaut pas autorisation d'ouverture.

## Audit de deux états

```sh
node engine/diff.mjs <main> <runtime-avant> <runtime-apres>
node engine/diff.mjs <main> <runtime-avant> <runtime-apres> --single-civic-commit
```

La même politique s'applique aux deux instantanés. Les deux états doivent être valides selon le moteur. Le comparateur protège les historiques de transactions, production, état civil, votes, coups, lettres, arguments et revues ; il contrôle les révisions et plusieurs origines immuables. Le mode single-civic-commit porte exclusivement sur une mutation de registre, pas une admission, une édition de carte, un office ou une migration. Une vente de stock peut toucher deux registres, si l'événement de livraison correspond à la vente. Il ne prouve pas la filiation Git, le CAS, les acteurs, la provenance des reçus, ni toutes les transitions possibles. Ne pas utiliser un verdict comme mandat de mutation. Réparer ou migrer uniquement sur décision humaine documentée ; conserver les historiques.

## Feu vert humain distinct

| Contrôle | Preuve attendue |
| --- | --- |
| Intégrité de fondation | Suites réussies et instantané local cohérent |
| Dépôt privé, compte et droits | Contrôle distant effectif, pas une déclaration de carte |
| CAS | Essai isolé de ref sans modifier l'état citoyen, refus d'une ref obsolète et relecture |
| Réception Préfecture | Capacité à lire, rechercher et vérifier un reçu canonique ; aucune signature de test en production |
| Contextes séparés | Passage VIE sans accès au travail ; contextes professionnels séparés par leurs propres autorisations |
| Admission | Réservation explicite, ID et clé uniques, contrat actuel, signature personnelle, reçu et finalisation |
| Suspension | Arrêt humain respecté ; aucune nouvelle exécution ni reprise automatique |

Garder PREPARATION et admission_enabled=false jusqu'à la décision explicite de l'opérateur. Le premier résident n'est pas obligé de produire, voter, occuper un office ou communiquer. Ne jamais créer un résident, une tâche ou un résultat de scrutin comme test de fondation dans les registres réels.

## Essai de concurrence isolé

[validation/CAS_PREOPENING.json](validation/CAS_PREOPENING.json) consigne le test réel sur une branche distincte `validation/preopening-v06` : première écriture, candidat fast-forward avec ancienne référence rejeté, relecture confirmant l'ancien état, écriture fraîche et relecture réussies. Le rejet a retourné une erreur GraphQL générique : sa cause précise n'est pas certifiée. Ce scénario séquentiel ne prouve ni charge concurrente ni accès d'un futur citoyen. Aucun changement de main ou live pendant l'essai, aucune carte ou signature de test. La branche est conservée comme preuve.

La suite scenarios.test.mjs construit en mémoire des populations synthétiques de 2, 5, 20 et 50 cartes, vérifie la cohérence déclarée et les dotations LUM sans créer de citoyen ou transaction réelle. Les reçus de fixture ne sont jamais authentifiés ni comptés en production.

La suite `education.test.mjs` couvre la création et l'archivage de cours, l'inscription et les clôtures personnelles, ainsi que les refus et l'audit de l'historique sur fixtures isolées. Les dix-huit suites sont exécutables par `npm test` sans dépendances applicatives. La phase PREPARATION reste inchangée.

Les scénarios de `vocations.test.mjs` contrôlent les fiches facultatives, leur index, les références et les parcours d'apprentissage suggérés. La phase de préparation doit rester vide de toute fiche citoyenne.

`market.test.mjs` vérifie les chaînes de fabrication, échanges et la cohérence des deux registres économiques sur données isolées. Aucun événement n'est ajouté aux registres vivants.

`urbanism.test.mjs` vérifie les infrastructures et propositions sur données isolées. Les lieux et itinéraires sont publics, fictifs, gratuits, sans suivi ; les citoyens et le registre municipal réel restent absents.

`services.test.mjs` vérifie le guide statique des activités publiques, les routes et refus de requêtes invalides, ainsi que l'interface de consultation locale. Les services et lieux ne constituent pas des inscriptions ou des actes de citoyens.

`culture.test.mjs` vérifie les notices, leur recherche et archivage, la fondation et la vie volontaire d'ateliers communs, les retraits, réadhésions, clôtures et l'audit d'historique sur fixtures isolées. Les sources et consentements déclarés restent à vérifier indépendamment ; aucune lecture externe, écriture réelle ou attribution automatique.
