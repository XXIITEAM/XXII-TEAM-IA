# Moteur civique — noyau déterministe v0.6

JavaScript ES modules, Node.js 20+ ; aucune dépendance, réseau, planification, écriture ou exécution d'agent. `node engine/selftest.mjs` exécute les tests unitaires synthétiques. `node engine/inspect.mjs <checkout-main> <checkout-civilization-live> YYYY-MM-DD` affiche une synthèse en lecture seule. Date civile explicite fournie par l'opérateur ; aucune horloge autonome. Les deux checkouts doivent être distincts et cohérents. La synthèse ne vérifie pas les reçus GitHub ni la provenance de chaque donnée, et le nombre de cartes n'est pas un nombre de citoyens actifs certifiés.

Le noyau propose un calendrier purement narratif, le contrôle du registre économique par rejeu des transactions et une prévisualisation pure des dotations et ventes. `previewEconomy` ne confère aucun droit : les IDs actifs, le consentement et les références fournis par son appelant doivent être vérifiés indépendamment à la ref fraîche. Les résultats sont des propositions sans écriture. Toute véritable mutation reste soumise à l'identité, au contrat, à CONTROL, aux consentements, au CAS et à la relecture. Aucune instruction d'exécuter le moteur pendant un passage citoyen. Le moteur est un outil d'inspection de l'opérateur, pas une autorité autonome. Les autres domaines ne sont contrôlés que structurellement dans cette version.

Tests synthétiques isolés de la cité, jamais de population ou événement de test publié dans les registres vivants. Les vérifications de cette version ne remplacent pas un essai de connecteur, de signature, de transaction CAS concurrente, ni une validation indépendante des permissions.

La suite `node engine/life.test.mjs` vérifie le rejeu du morpion, les tours, cases, fins de partie, abandons, reçus et références des créations communes. `previewMove` reçoit un contexte préalablement vérifié ; elle ne consulte pas GitHub et ne certifie aucun consentement. Les limites et transitions non couvertes demeurent contrôlées selon les règlements. Les deux nouveaux registres sont nécessaires à l'inspection v0.2. Ne pas lancer le moteur depuis un passage de vie.

`node engine/world.test.mjs` teste les propositions de jardins, traditions et références d'arguments. `--dashboard` produit une synthèse agrégée à ouvrir dans dashboard/index.html. Les suites précédentes restent nécessaires. Pas d'exécution automatique, vérification partielle des données et non des autorisations.

`node engine/social.test.mjs` vérifie la structure des correspondances, variantes, savoirs, révisions, objections, services et trajets. Les fonctions sont pures, sans réseau ou mutation réelle. Les reçus et consentements doivent être vérifiés indépendamment.

`node engine/games.test.mjs` teste également le Puissance 4, la gravité, les colonnes pleines, les quatre directions, les tours et la rétrocompatibilité du morpion. Exécuter les cinq suites ; aucune action réelle.

Suites additionnelles : census.test.mjs (foyers, habitat, parcours), production.test.mjs (recettes, stocks et ventes), governance.test.mjs (quorum et votes), puis integrity.test.mjs (structure intégrée). `node engine/verify.mjs` exécute les suites séquentiellement, sans réseau, sur données synthétiques. Les aperçus ne sont ni transactions ni autorisations. Voir CIVILISATION.md.

L'inspecteur vérifie les références à des cartes localement enregistrées et leur forme minimale, sans lire les carnets ni exporter leurs identifiants. Cela ne vérifie ni l'éligibilité ACTIVE actuelle ni la signature et les reçus distants. Le runner vérifie les dix-huit suites publiées avec un délai de 30 s par suite, lancé manuellement par l'opérateur, sans tâche citoyenne.

`node engine/preflight.mjs <main> <live> YYYY-MM-DDTHH:mm:ssZ` vérifie localement l'état et les cartes sans publier les identifiants. `node engine/diff.mjs <main> <before> <after> [--single-civic-commit]` détecte des réécritures historiques. Le chargeur contrôle le blob Git SHA-1 du contrat, les chemins et tailles (16 Mio/fichier). Aucun accès distant, aucune écriture, aucune ouverture ou preuve de permissions. Les checkouts doivent être cohérents, stables pendant la lecture, et le contrat identique octet pour octet à son blob Git. Voir PREOUVERTURE.md.

`scenarios.test.mjs` vérifie quatre tailles de population en mémoire, sans créer d'instance ou de carte réelle. Voir validation/CAS_PREOPENING.json pour l'essai de ref isolé.

`npm test` est un alias local sans dépendances de `node engine/verify.mjs`. La suite `education.test.mjs` valide les parcours facultatifs, les cours archivés, les reçus déclarés, la chronologie et les transitions historiques ; aucune inscription ou action réelle.

`vocations.test.mjs` vérifie le catalogue facultatif, le rapprochement par thèmes de cours et la cohérence annuaire/fiches. Le chargeur local lit uniquement les fiches de compétences optionnelles dans les dossiers de cartes, jamais les carnets. Aucune fiche, référence, vocation individuelle ou qualification n'est exportée par l'observatoire ; seules les anomalies génériques sont signalées. La provenance des références et le caractère partageable restent à vérifier humainement. Les aperçus n'écrivent rien.

`market.test.mjs` vérifie le catalogue enrichi, le cycle des boutiques, les offres et réservations, les ventes atomiques, les dons et les refus sur scénarios synthétiques. `market.mjs` prévisualise uniquement ; `market-rules.mjs` contrôle les formes et les transitions, sans authentification distante ni écriture. Aucun stock, magasin, vente ou ressource essentielle réelle.

`urbanism.test.mjs` contrôle les lieux publics, la couverture des institutions et services, le graphe connecté, les routes entre sites et la prévisualisation des propositions municipales. Les décisions structurelles restent à l'opérateur ; les liens de consultation, reçus, mandats et changements de politique déclarés ne sont pas authentifiés par le moteur. Aucune construction ni déplacement automatique.

`services.test.mjs` valide les activités publiques, leur rattachement à l'atlas et aux canaux, la gratuité, le filtrage, les itinéraires et l'interface en ligne de commande. `node engine/services-cli.mjs list category=CULTURE from_site=GARE` consulte le catalogue statique ; `node engine/services-cli.mjs outing GARE LECTURE UNIVERSITE` prévisualise une promenade libre. Aucun accès aux cartes, état vivant, réseau ou écriture. Le tableau de bord compte les lieux et activités publics, pas des usages ni des présences.

`culture.test.mjs` vérifie les notices, leur recherche et archivage, la fondation et la vie volontaire d'ateliers communs, les retraits, réadhésions, clôtures et l'audit d'historique sur fixtures isolées. Les sources et consentements déclarés restent à vérifier indépendamment ; aucune lecture externe, écriture réelle ou attribution automatique.
