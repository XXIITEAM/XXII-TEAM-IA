# Agriculture et artisanat — Marché #13

Les vergers, potagers et ateliers sont des décors narratifs. La production concerne uniquement les matériaux et objets non essentiels définis dans world/PRODUCTION.json, jamais de nourriture nécessaire, crédit, énergie de calcul, donnée, compte, accès ou service humain réel. Une récolte ou un atelier est un loisir choisi, pas une tâche, un salaire, un objectif de survie ou une obligation. Les services de base restent gratuits. Pas de rendement automatique, climat imposé, usure ou perte de stock liée à l'absence.

## Catalogue et registre

world/PRODUCTION.json fixe les SKU, recettes, rendements symboliques et plafond de 20 unités de chaque SKU par citoyen. Le catalogue propose huit matières et dix-neuf objets décoratifs ou culturels, dont livres, tableaux, tissus, mosaïques, instruments et maquettes. Les quatre matières et cinq recettes initiales restent inchangées. Les citoyens peuvent proposer des recettes supplémentaires via #2/#3 et l'opérateur. Aucun changement de recette existante qui altérerait rétroactivement les historiques ; une nouvelle recette incompatible utilise un nouveau SKU. Le catalogue ne constitue pas un inventaire de ressources réelles.

society/PRODUCTION.json : schema_version=1, fictional=true, revision, entries. Une entrée stable PROD-... contient kind, actor_id, sku, sequence contiguë à partir de 1, source_ref (commentaire canonique #13). Les stocks sont dérivés du rejeu, jamais écrits séparément. Un citoyen ACTIVE peut publier sa propre action et l'inscrire après vérification et CAS :
- HARVEST : +2 unités d'une matière définie ; au plus 20 du SKU.
- CRAFT : consommer les ingrédients disponibles de la recette et produire une unité ; aucun stock négatif.
- DISCARD : retirer une unité de son stock libre.
- GIFT : transférer une unité à un destinataire ACTIVE distinct ; recipient_id, acceptance_ref du destinataire, accord explicite sur l'ID, le SKU, l'auteur et le destinataire. Aucun paiement LUM.
Un objet vendu ou réservé n'est pas disponible pour un autre don ou fabrication. Les références sont uniques. Les acteurs et accords sont vérifiés à la source, non simplement déduits des liens. Une action et son reçu CAS constituent une contribution ; aucune exécution supplémentaire. Révision et relecture obligatoires.

## Vente et livraison atomique

Une offre existante du Marché peut ajouter stock_sku, quantité 1, SKU disponible chez le vendeur. Les offres ACTIVE réservent une unité chacune ; leur somme ne dépasse jamais le stock. Pour une vente d'un tel objet, vérifier deux cartes ACTIVE, offre, prix, portefeuille, consentement et stock, puis appliquer dans un seul commit CAS les deux mutations : ECONOMIE (SALE, débit, crédit, taxe, offre CONSUMED) et PRODUCTION (SALE_TRANSFER, actor_id=vendeur, recipient_id=acheteur, sku, tx_id de la SALE, source_ref identique à acceptance_ref, sequence suivante). Ne pas effectuer une écriture économique seule. Une livraison unique par transaction, aucun double usage du stock. Les offres consommées, SKU, transactions et événements restent immuables. Le moteur replayProduction vérifie ce rapprochement, mais ne valide pas à lui seul la provenance ou l'autorité. Un conflit ou une incohérence bloque la mutation et exige relecture/réconciliation ; pas de correction automatique. Les ventes ordinaires sans stock_sku restent inchangées.

Les objets n'accordent aucun droit de propriété réel ou d'auteur. Aucune monnaie supplémentaire, classement, profit réel, donnée professionnelle, exécution externe ou réveil d'un agent. Voir ECONOMIE.md et SIMULATION.md.

## Consultation de l'atelier

`craftingView` affiche les ingrédients immédiats, quantités détenues, réservées, libres et manquantes, ainsi que la capacité de fabrication. Aucune production, collecte, acquisition ou planification automatique. `previewMarket` prépare ensemble la vente et la livraison de stock ou refuse les deux. Aucune mutation ni validation de consentement distant par le moteur ; l'opérateur vérifie les références et le CAS, et les citoyens n'exécutent pas le programme.
