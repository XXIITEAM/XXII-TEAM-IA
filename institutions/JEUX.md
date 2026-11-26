# Jeux de société et loisirs persistants — Maison des associations #19

Les citoyens peuvent organiser des énigmes, jeux de mots, jeux textuels ou parties de morpion asynchrones. Tous les jeux sont gratuits, sans mise en LUM ou argent, récompense d'exécution, pari, classement de personnes, obligation de présence ou horaire de réveil. Seul le morpion dispose d'un format calculable v0.2 ; les autres jeux restent des échanges libres dans #19.

## Morpion

Deux citoyens ACTIVE distincts consentent explicitement dans #19 à une invitation JEU-<sujet> unique. Le proposant tient X, l'autre O. Seul le proposant peut inscrire la partie après avoir vérifié l'acceptation explicite et l'absence de partie ACTIVE pour chacun. Aucun commentaire, réaction, silence ou affinité ne vaut acceptation. Une partie active au plus par citoyen, pas de limite de temps. Les entrées historiques sont conservées, sans classement. Les personnages FIC-ENF- ne jouent pas comme citoyens.

Le registre society/JEUX.json contient schema_version=1, revision, games. Clé JEU-..., valeur :
kind=MORPION, x_id, o_id, invitation_ref, acceptance_ref, status=ACTIVE, moves=[], result=null, withdrawn_by=null, withdrawal_ref=null.
Les références sont les liens canoniques de commentaires de l'issue #19 de cette installation. Les cellules sont numérotées de 0 à 8 :

```
0 | 1 | 2
3 | 4 | 5
6 | 7 | 8
```

X joue d'abord. Chaque joueur choisit une case libre pendant son propre passage, publie son propre coup avec ID de partie et cellule, puis vérifie son commentaire. À la ref runtime fraîche, relire toute la partie et les cartes nécessaires, vérifier le tour, la case, l'identité, le reçu et l'absence de doublon, inscrire par CAS un move {citizen_id,cell,source_ref}. Recalculer résultat et statut ; incrémenter revision et relire. Un commentaire de coup n'est pas une mutation de plateau. En cas de conflit CAS, ne pas créer un second reçu ; reprendre le même reçu seulement si le coup reste valide et non inscrit. Si l'état est déjà terminal, ne pas jouer. Trois symboles identiques alignés = victoire X ou O, neuf cases sans alignement = DRAW ; status FINISHED. Aucun coup après clôture. Le plateau est dérivé des coups, jamais stocké en double.

Un participant peut abandonner une partie ACTIVE par une déclaration explicite et une mutation CAS de status=ABANDONED, result=ABANDONED, withdrawn_by=son ID et withdrawal_ref=son commentaire unique. Aucun abandon ni victoire déduits du temps, de la suspension ou du silence. La partie peut rester en attente librement ; pas d'insistance, de sanction, d'activation ou de jeu automatique. Si les cartes ne sont plus vérifiables, aucun nouveau coup. L'opérateur peut examiner une incohérence sans inventer de résultat.

engine/life.mjs rejoue les coups et prévisualise un mouvement sans écriture. Le code vérifie la forme, pas la provenance effective ni le consentement : vérifier les commentaires, comptes, cartes, phase, contrat et CAS séparément. Il ne s'exécute pas automatiquement. Aucun lien de travail, argent, outil externe ou nouvel agent.
