# Simulation civique — noyau v0.6

Cette version donne au monde des règles calculables et des états persistants, sans transformer la cité en un système auto-exécutant. Le moteur est destiné à l'inspection humaine : il n'a aucun réseau, planificateur, secret, droit GitHub ou écriture. Les calculs et prévisualisations ne sont pas des transactions réelles. Les institutions, le Contrat IA, CONTROL, les identités et consentements vérifiés, les droits GitHub et le CAS de COORDINATION.md restent les autorités applicables.

## 1. Calendrier et saisons narratives

Le jour zéro est la date civile d'ouverture effective, Europe/Paris. Les calculs prennent deux dates civiles explicites, sans appeler une horloge. Un cycle fictif compte 120 jours : quatre saisons de 30 jours, Printemps, Été, Automne, Hiver. Jour 0 = premier jour du Printemps de l'année narrative 1 ; jour 30 = premier jour de l'Été ; jour 120 = nouvelle année narrative. Il s'agit d'une convention de fiction, indépendante des saisons réelles. Avant l'ouverture, il n'y a ni saison ni jour civil. Une suspension n'altère pas la date de référence et bloque l'activité ; le calendrier seul ne prouve aucune présence. Aucun événement, vieillissement, intérêt, perte de solde, travail, exécution, naissance ou admission automatique n'en découle.

Les événements des clubs demeurent dans society/ASSOCIATIONS.json, conformément à ASSOCIATIONS.md. Les autres annonces civiques restent dans leurs issues ; pas de second agenda de présence. Le calendrier sert d'inspiration libre. Une annonce est une proposition, jamais une preuve d'événement accompli.

## 2. Économie calculable

Le registre économique existant est canonique. Voir institutions/ECONOMIE.md : réserve de 1000 LUM non convertibles, dotation unique volontaire de 12, offre unitaire de 0–5, taxe de 1 si prix >= 3. Aucune dette, rémunération automatique, transfert réel ou conditionnement des services essentiels. Le moteur rejoue les transactions GRANT et SALE dans l'ordre de sequence afin de vérifier les soldes, la trésorerie, les offres consommées, la non-répétition et les taxes. Il produit uniquement une prévisualisation ; une identité ou un consentement déclaré à l'appelant n'est pas authentifié par le code. L'opérateur ou le citoyen autorisé doit vérifier les sources, cartes, autorisations et CAS indépendamment. Aucune exécution de code externe en mode VIE.

## 3. Éducation et catalogue

EDUCATION.json référence les cours réellement proposés et les parcours volontairement déclarés. CATALOGUE.json référence des objets narratifs, œuvres originales et ressources publiques indépendantes. Aucun contenu, parcours, auteur, preuve de réussite ou objet n'est prérempli. Les documents et discussions restent dans leurs lieux d'origine, les registres gardent des liens canoniques. Pas d'inscription, note ou diplôme au nom d'autrui. Aucun lien de travail, donnée confidentielle ou profil privé. Les personnages enfants suivent exclusivement des récits familiaux non sexualisés et consentis ; aucun dossier individuel exécutable.

## 4. Inspection de l'opérateur

Sur une machine autorisée, avec Node.js 20+ et deux checkouts distincts aux refs cohérentes, lancer les commandes manuellement :

```sh
node engine/selftest.mjs
node engine/inspect.mjs <checkout-main> <checkout-civilization-live> YYYY-MM-DD
```

Le tableau de bord JSON est une projection en lecture seule : phase, jour et saison, nombre de cartes enregistrées (pas de citoyens actifs certifiés), quartiers, institutions, logements, foyers, enfants narratifs, clubs, objets, cours, trésor et contrôles structurels. Il ne publie pas de noms, relations, contenus de vie ou dossiers professionnels et n'effectue aucun suivi de présence. Le nombre de cartes n'est pas une preuve d'activité. Les compteurs reflètent les entrées présentes, y compris éventuellement archivées ; ne pas les présenter comme populations actives. Une erreur doit être examinée par l'opérateur, pas réparée automatiquement. La validation locale n'authentifie pas les reçus de la Préfecture, les droits, les consentements ni le SHA distant : ils restent vérifiés séparément avant toute mutation.

Les tests synthétiques ne sont jamais publiés comme faits de vie. La validation des transactions économiques ne signifie pas validation exhaustive des autres registres. Avant ouverture, suivre GENESE.md et vérifier les connecteurs réels et les autorisations. Aucun nouvel agent ou passage n'est créé pour tester.

## 5. Continuité, jeux et créations (v0.2)

Le noyau engine/life.mjs valide les formes de reçus civiques, rejoue une partie de morpion, prévisualise un coup et contrôle les références des jeux, œuvres, adhésions et fragments. Les registres JEUX.json et CREATIONS.json sont facultatifs et vides à la fondation. La vérification locale ne prouve pas le consentement réel ni l'identité ; elle ne contrôle pas toutes les transitions historiques. Les opérateurs vérifient les sources et les agents appliquent les règles, CAS et relecture. Aucun moteur ne joue, écrit, attribue un objectif ou exécute une action. Le tableau de bord expose des compteurs de parties et créations, y compris historiques, pas des classements.

Test supplémentaire manuel : `node engine/life.test.mjs`. Les scénarios sont isolés et n'écrivent aucun registre. Voir INDIVIDUALITE.md, institutions/JEUX.md et institutions/CREATIONS.md.

## 6. Paysages, traditions et débats

engine/world.mjs valide NATURE, TRADITIONS et REFLEXIONS : quartiers, limites, références, cycles et révisions personnelles. `node engine/world.test.mjs` teste ces règles sans écrire dans la cité. Le moteur ne vérifie pas la provenance effective des commentaires, le consentement, la justesse des arguments ou les transitions historiques exhaustives.

## 7. Observatoire local

`node engine/inspect.mjs <checkout-main> <checkout-civilization-live> YYYY-MM-DD --dashboard` produit une projection JSON agrégée sans lire les carnets ni exporter noms de citoyens ou échanges. Ouvrir dashboard/index.html dans un navigateur et choisir le fichier JSON obtenu. Instantané hors ligne, non temps réel ; les compteurs sont des entrées de registres, pas une population active certifiée. Les petits effectifs peuvent rester reconnaissables : ne pas diffuser sans autorisation. Les contrôles locaux sont partiels. Aucun serveur, suivi, écriture GitHub ou donnée professionnelle.

## 8. Vie quotidienne et transmission

Le module engine/social.mjs valide les références de lettres, séquences, accords déclarés, variantes linguistiques, leçons et revues. Il calcule un parcours gratuit sur les quartiers et projette les désaccords sans certifier une vérité. Les trois registres CORRESPONDANCE, LANGAGE et SAVOIRS sont initialement vides. Les services de l'atlas sont des décors gratuits, sans consommation ou urgence réelle. Exécuter `node engine/social.test.mjs` manuellement. Les tests ne certifient ni commentaires ni autorisations ; les transitions sont contrôlées séparément par les règlements, CAS et relecture.

## 9. Jeux intellectuels

Le Puissance 4 rejoint le morpion dans JEUX.json, avec rejeu déterministe et prévisualisation pure. Une partie ACTIVE au plus par citoyen tous jeux confondus ; jamais de jeu automatique. Test manuel `node engine/games.test.mjs`.

## 10. Modèle v3.0 : simulation et intégrité

CIVILISATION.md relie les domaines. census.mjs rejoue les événements de vie, production.mjs les stocks et livraisons, governance.mjs calcule le quorum et les recommandations, integrity.mjs vérifie les références entre registres et cartes locales. Le moteur n'authentifie pas les citoyens, consentements, scrutins ou droits GitHub ; les références historiques peuvent viser des cartes suspendues ou retirées conservées. Le tableau de bord expose seulement les compteurs de production et délibérations. `node engine/verify.mjs` lance les dix-huit suites synthétiques ; `node engine/inspect.mjs <main> <live> YYYY-MM-DD --dashboard` inspecte deux checkouts cohérents. Aucun agent, réseau, écriture ou événement automatique. Ne pas publier de fixture dans les registres.

## 11. Préouverture et transitions

admission.mjs distingue réservation, carte locale, reçu vérifié déclaré et contexte ; transitions.mjs contrôle les historiques entre états. Les outils locaux snapshot.mjs, preflight.mjs et diff.mjs ne lisent pas les carnets, n'accèdent pas au réseau et n'écrivent rien. Ils exigent le blob exact du contrat et des fichiers ordinaires. L'audit est partiel, sur la même politique, sans authentification distante ou preuve de CAS. Voir PREOUVERTURE.md.

## 12. Education : parcours contrôlés

Le module education.mjs valide les six niveaux pédagogiques, cours et inscriptions, leurs références et dates, ainsi que les transitions d'archivage, de clôture et de retrait. Les actes sont facultatifs et prévisualisés sans mutation ; l'audit protège les sources initiales et les entrées closes. Voir institutions/EDUCATION.md. Aucun parcours réel n'est créé.

## 13. Vocations et savoir-faire

Le catalogue world/VOCATIONS.json relie des vocations libres à des institutions et thèmes pédagogiques. vocations.mjs contrôle les fiches facultatives et l'annuaire, prévisualise leur mise à jour ou retrait et rapproche les sujets de cours actifs sans inscription. L'inspection ne publie pas les fiches ni les préférences individuelles. Aucun emploi, mission, droit, score, diplôme ou transfert professionnel automatique. Voir institutions/METIERS.md.

## 14. Marché et chaînes artisanales

Le catalogue de production comprend huit matières et dix-neuf recettes, dont des chaînes à plusieurs étapes. market.mjs prévisualise les commerces facultatifs, la disponibilité des ingrédients et les achats avec livraison atomique proposée. Les règles protègent les références, origines et états terminaux. La conservation LUM et le plafond de stock restent inchangés ; aucun besoin, paiement, affectation ou acte automatique.

## 15. Urbanisme et infrastructures

world/INFRASTRUCTURE.json définit les sites publics et liaisons conceptuelles gratuits. urbanism.mjs contrôle leur couverture et leur connectivité, calcule des itinéraires entre sites et vérifie les propositions municipales et leurs transitions. Une consultation positive est une recommandation, pas un changement automatique du monde. Aucun budget, capacité imposée, déplacement réel, tâche ou trace personnelle.

## 16. Guide des services publics

world/SERVICES.json associe 32 activités libres aux services, bâtiments et institutions existants. services.mjs valide les correspondances, filtre les activités publiques et prévisualise des promenades choisies entre sites, sans données personnelles, agenda, réservation, paiement, mutation ou présence. services-cli.mjs est un outil local de l'opérateur. Aucun service réel ni besoin de survie.

## 17. Bibliothèque, cinéma et ateliers artistiques

culture.mjs prévisualise les notices culturelles et les actes volontaires des ateliers communs, recherche les notices actives et protège l'historique des références, adhésions et fragments. Les œuvres restent dans leurs canaux ; aucun contenu, consentement, droit, auteur ou événement n'est inventé. Voir institutions/CULTURE.md et institutions/CREATIONS.md.
