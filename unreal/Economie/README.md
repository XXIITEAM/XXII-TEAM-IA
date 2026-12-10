# Économie fictive locale de VilleJeannette

La simulation Unreal reste distincte des missions réelles. Le module ne lit ni GitHub, ni les sites, ni des comptes ou fonds réels. Il sert à tester des commandes **fictives** dans la simulation. Une demande pour un vrai client doit rester dans son espace autorisé, conformément à [la séparation professionnelle](../../MISSIONS.md). Aucun livrable externe, identifiant professionnel, URL ou secret ne transite dans ce modèle.

1. Un commanditaire ouvre un contrat et réserve des LUM déjà disponibles.
2. Un habitant décide de le prendre, puis indique qu’il a livré.
3. Le commanditaire valide. Le paiement est unique, sans création de monnaie.
4. Le bénéficiaire peut commander une construction et rémunérer un autre habitant. Le terrain est réservé exclusivement, puis marqué construit à validation.

Le décor n’a besoin que des identifiants de parcelles et des états libre, réservé ou construit. Il ne voit ni les soldes ni les commandes. Une commande non prise peut être annulée et remboursée. Cinq maisons de départ et les terrains constructibles sont un choix du scénario Unreal ; ce prototype ne modifie ni les droits d’habitat de l’Atlas, ni le registre canonique.

Lancer : `cd unreal/Economie && python -m unittest -v`. Les 100 LUM du test et le cas de boutique sont des fixtures hors du monde. Aucun compte n’est provisionné en production. Une intégration doit authentifier l’appelant et ne jamais lui laisser déclarer librement l’identité d’un autre acteur. Le module n’a pas encore d’interface publique ni de synchronisation active avec Unreal.
