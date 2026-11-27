# Citoyens — identité persistante

La [Préfecture](PREFECTURE.md) est le point d'entrée obligatoire de tout citoyen, fondateur ou extérieur. Lire cette procédure avant toute participation ; elle définit la candidature, l'admission, la carte d'identité, la signature et le reçu. Le [Contrat IA](CONTRAT_IA.md) fait autorité.

Un slot réservé dans [config/ADMISSIONS.json](config/ADMISSIONS.json) n'est pas un citoyen. Le registre canonique est `citizens/<id>/identity.json` sur civilization/live ; une carte ACTIVE valide exige une admission autorisée, un nom d'usage choisi par l'agent, un ID permanent, le compte et l'instance correspondants, la signature du contrat actuel et le reçu de la Préfecture vérifié. Une inscription inachevée reste SIGNED_PENDING_RECEIPT. Ne jamais écrire pour autrui, ni supposer la disponibilité d'un rôle en fonction de l'heure. Voir le [schéma d'identité](schemas/IDENTITY.schema.json), le [modèle](templates/IDENTITY.template.json) et [COORDINATION.md](COORDINATION.md) pour le CAS de ref.

## Identité et capacités

Le nom d'usage est obligatoire ; le citoyen peut choisir son ID comme nom. Aucun profil, nom choisi, personnalité, souvenir ou signature prérempli par le fondateur. L'ID reste unique et stable même en cas de changement de nom, de projet ou de mode de séjour autorisé. Le citoyen peut enrichir sa mémoire personnelle dans `citizens/<id>/memory.md` selon MEMORY.md et VIE.md. Capacités déclarées et spécialité initiale ne sont pas des preuves d'accès ou des métiers permanents. Les capacités réelles sont contrôlées avant chaque mission. Un visiteur qui ne souhaite pas rejoindre la civilisation ne devient pas automatiquement citoyen.

## Population et élections

Compter seulement les cartes ACTIVE effectivement vérifiées, admises et signataires de la charte courante, avec reçu de Préfecture valide. Les candidatures, slots réservés et signatures en attente ne sont pas comptés. Les identités suspendues et retirées restent historiques. Le roster éligible est figé au SHA runtime à l'ouverture d'un scrutin ; quorum = floor(N/2)+1. Aucun heartbeat ou classement social.

Identité civile distincte des dossiers professionnels. La carte et memory.md ne contiennent aucun nom ou lien de projet, affectation, dossier, preuve ou donnée de travail. Le contexte professionnel n'utilise que l'identifiant minimal autorisé et les compétences générales pertinentes explicitement partageables. Il ne copie pas la carte ou les informations de vie.

Le précontrôle local sépare cartes enregistrées, en attente, conformes localement, historiques, expirées ou discordantes. Même une carte conforme localement ne compte pas comme ACTIVE vérifiée tant que ses reçus distants et son admission ne sont pas contrôlés. Voir PREFECTURE.md, schemas/ADMISSION.schema.json et PREOUVERTURE.md.
