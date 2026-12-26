# Plateforme de gestion et de suivi des équipements réseau

**ParcNet** · JED EL HAK MEHDI

ParcNet regroupe l’inventaire des équipements, le suivi des incidents et le journal des interventions. La démonstration fonctionne sur un poste Windows équipé de XAMPP.

- [Guide utilisateur en PDF](documentation/ParcNet_Guide_utilisateur.pdf)
- [Guide utilisateur à consulter hors connexion](documentation/ParcNet_Guide_utilisateur.html)
- [Dossier de conception et de réalisation](documentation/ParcNet_Dossier_de_conception.pdf)

## Démarrage

1. Clonez le dépôt dans un dossier personnel accessible en écriture, en dehors de `htdocs` et de toute racine web.

   ```console
   git clone https://github.com/jedmehdi1-hash/Plateforme-de-gestion-et-de-suivi-des-equipements-reseau.git ParcNet
   cd ParcNet
   ```

2. Vérifiez la présence de PHP et de MariaDB dans `C:\xampp`. Le projet utilise PHP 8.2 et les extensions `pdo_mysql`, `curl` et `mbstring`.
3. Double-cliquez sur **Demarrer_ParcNet.cmd**. Laissez la fenêtre ouverte pendant l’utilisation. Le programme crée automatiquement les tables et démarre sa propre instance de MariaDB. Les services Apache et MySQL du panneau XAMPP peuvent rester dans leur état actuel.
4. Si le navigateur ne s’ouvre pas automatiquement, ouvrez [ParcNet](http://127.0.0.1:8080/).
5. Cliquez sur **Créer un compte**. Saisissez votre nom complet, votre adresse électronique et un mot de passe de 10 caractères minimum (72 octets maximum). Confirmez-le et cliquez sur **Créer mon compte**. Le tableau de bord s’ouvre automatiquement.
6. Pour quitter, double-cliquez sur **Arreter_ParcNet.cmd**. Attendez la fermeture de la fenêtre de démarrage avant de déplacer ou de sauvegarder le dossier.

## Lire le code

Le projet utilise PHP sans framework. Pour suivre une création de fiche, partez du formulaire et suivez la requête jusqu’à la base.

| Étape | Fichier et point d’entrée |
| --- | --- |
| Vue | [public/ports.js](public/ports.js#L83) · `editPanel()` affiche le formulaire. |
| Routage | [public/index.php](public/index.php#L73) · la méthode HTTP et le chemin identifient la route. |
| Contrôleur | [application/api.php](application/api.php#L105) · `POST /api/equipements` valide et enregistre la fiche. |
| Données | [application/base_de_donnees.php](application/base_de_donnees.php#L23) · PDO exécute les requêtes préparées. Le [schéma SQL](base_de_donnees/schema_parcnet.sql#L11) définit les tables et les contraintes. |
| Migrations | [application/migration.php](application/migration.php#L5) · `installerParcs()` met à jour le schéma au démarrage. |

## Inscription et rôles

Sur une installation neuve, le premier compte créé devient administrateur. Créez ce compte sur le poste avant de le mettre à disposition des autres utilisateurs. Les inscriptions suivantes donnent le rôle de technicien. Seul un administrateur connecté peut attribuer un rôle lors de l’ajout d’un utilisateur depuis le menu **Utilisateurs**.

Chaque inscription ouvre un parc vide. Les deux rôles peuvent gérer leur propre matériel, leurs ports et leurs interventions. Même un administrateur ne peut consulter les équipements d’un autre compte. Une base commune sépare les parcs par `proprietaire_id`. Deux utilisateurs peuvent enregistrer le même code dans leurs inventaires respectifs.

Sur un poste personnel, cochez **Rester connecté pendant 30 jours** lors de la connexion ou de l’inscription. Le navigateur garde un jeton aléatoire HttpOnly et SameSite Strict. Le serveur en garde une empreinte et le renouvelle après restauration, sans repousser la date d’expiration. Utilisez la même adresse et le même profil de navigateur. **Déconnexion** termine la session et révoque le jeton sur cet appareil. Une désactivation du compte invalide toutes ses sessions.

Pour vous reconnecter, saisissez vos propres identifiants et sélectionnez **Se connecter**. L’application conserve une empreinte de chaque mot de passe. Lors d’une mise à jour, les accès de démonstration sont retirés et les interventions correspondantes restent consultables sous la mention « Compte supprimé ».

Le dossier `var` conserve les comptes, les historiques, les données de la base et les journaux. Pour partager le projet, excluez `var` et `configuration_mysql.php`. Pour réaliser une sauvegarde privée, copiez le dossier complet après l’arrêt.

### Mettre à jour une ancienne installation

Arrêtez ParcNet et sauvegardez le dossier complet avant de remplacer les fichiers du programme. Conservez `var` et votre éventuelle configuration MySQL. Au lancement, l’ancienne collection partagée et ses historiques sont rattachés au premier administrateur actif existant. Si aucun administrateur personnel n’existe lors de cette migration, les anciennes fiches restent dans la base sans propriétaire. Les inscriptions ultérieures ne les récupèrent pas automatiquement.

## Organisation des fichiers

| Emplacement | Fonction |
| --- | --- |
| [demarrage.php](demarrage.php) | Initialisation du stockage et gestion des processus locaux |
| [public/index.php](public/index.php) | Point d’entrée HTTP, sessions, validation et contrôle des accès |
| [public/index.html](public/index.html) | Structure de la page et chargement des ressources |
| [public/application.js](public/application.js) | Navigation, formulaires et appels à l’API |
| [public/interface.css](public/interface.css) | Présentation des écrans sur ordinateur et mobile |
| [application/api.php](application/api.php) | Gestion du parc, des comptes et des interventions |
| [application/base_de_donnees.php](application/base_de_donnees.php) | Connexion PDO et transactions |
| [application/comptes.php](application/comptes.php) | Inscription, attribution des rôles et ouverture des sessions |
| [application/supervision.php](application/supervision.php) | Calcul de l’état des services et gestion des incidents |
| [base_de_donnees/schema_parcnet.sql](base_de_donnees/schema_parcnet.sql) | Tables, relations, index et contraintes |
| [supervision/sonde.php](supervision/sonde.php) | Exécution des contrôles périodiques |
| [supervision/service_de_test.php](supervision/service_de_test.php) | Service HTTP local utilisé pour la démonstration |
| [tests/test_supervision.php](tests/test_supervision.php) | Vérification des règles de disponibilité |
| [application/migration.php](application/migration.php) | Installation et mise à niveau du schéma |
| [application/connexion_persistante.php](application/connexion_persistante.php) | Sessions et cookies de retour |
| [application/adressage.php](application/adressage.php) | Validation des masques IPv4 et préfixes IPv6 |
| [tests/test_adressage.php](tests/test_adressage.php) | Conversion et validation des masques et préfixes |
| [application/commutateurs.php](application/commutateurs.php) | Catalogue, vérification du PoE et enregistrement des ports |
| [public/ports.js](public/ports.js) et [public/ports.css](public/ports.css) | Formulaire des modèles et plan des ports |
| [tests/test_commutateurs.php](tests/test_commutateurs.php) | Contrôles des limites de puissance et des positions |
| [application/liaisons.php](application/liaisons.php) | Contrôle des doublons, réservation des interfaces et suppression |
| [application/interfaces.php](application/interfaces.php) | Vérification et conservation des pannes déclarées |
| [public/interfaces.js](public/interfaces.js) | Sélection des interfaces selon leur disponibilité |
| [public/paquets.js](public/paquets.js) et [public/trafic.css](public/trafic.css) | Animation du trajet, journal et états des prises |
| [tests/test_paquets.cjs](tests/test_paquets.cjs) | Tests de simulation et de génération DHCP |
| [public/liaisons.js](public/liaisons.js) | Création et affichage des liaisons du parc |
| [application/machines.php](application/machines.php) | Modèles des routeurs, cartes et rôles des serveurs |
| [public/machines.js](public/machines.js) | Formulaires et disponibilité des interfaces |
| [public/ipv6.js](public/ipv6.js) | Calcul et découpage par préfixe sur 128 bits |
| [tests/test_machines.php](tests/test_machines.php) | Contrôle des interfaces des routeurs et serveurs |
| [public/calculateur.js](public/calculateur.js) | Calcul IPv4 et répartition VLSM |
| [application/dhcp.php](application/dhcp.php) et [base_de_donnees/plans_dhcp.sql](base_de_donnees/plans_dhcp.sql) | Conservation et contrôle des plans DHCP |
| [public/dhcp.js](public/dhcp.js) | Gestion des pools dans l’assistant CLI |
| [tests/test_dhcp.php](tests/test_dhcp.php) | Vérification des paramètres et conflits de pools |
| [application/analyse_reseau.php](application/analyse_reseau.php) | Analyse du câblage, des adresses, des ports et de la supervision |
| [application/document_reseau.php](application/document_reseau.php) et [application/rapport_reseau.php](application/rapport_reseau.php) | Rendu PDF A4 en mémoire et téléchargement |
| [tests/test_rapport.php](tests/test_rapport.php) | Contrôle des constats et du document avec un jeu de données fictif |
| [public/commandes.js](public/commandes.js) | Génération locale des commandes Cisco |
| [public/reseau.css](public/reseau.css) | Mise en page du câblage et des outils réseau |
| [tests/test_reseau.cjs](tests/test_reseau.cjs) | Tests des masques, du VLSM et des douze modèles CLI |

## Adressage et changement de compte

Dans **Ajouter un équipement** ou **Modifier la fiche**, renseignez si nécessaire l’adresse IP et son **Masque de sous-réseau**. Le masque est facultatif. La fiche accepte un masque IPv4 continu comme 255.255.255.0, une longueur comme 24 ou un préfixe comme /24. Pour IPv6, indiquez une longueur de 0 à 128. Les fiches existantes gardent leur adresse et reçoivent un masque vide lors de la mise à jour.

Dans l’API, envoyez par exemple `{"ip":"192.168.1.10","masque":"/24"}` à la création ou à la modification. La valeur IPv4 enregistrée devient `255.255.255.0`. Un PATCH qui omet le masque le conserve si la famille IP reste la même. Une chaîne vide permet d’effacer le masque.

Les formulaires de gestion désactivent la saisie automatique. Chaque champ de texte utilise un nom temporaire pour éviter de retrouver les suggestions liées aux anciennes fiches sur un navigateur partagé. Enregistrez vos modifications avant de changer de compte. La connexion et la déconnexion actualisent les autres onglets de ParcNet dans le même profil de navigateur.

## Commutateurs et ports

Sélectionnez **Commutateur L2** ou **Commutateur L3** et une référence parmi les 20 modèles. Pour une ancienne fiche, ouvrez **Modifier** et choisissez la référence. Si seule la mention « 2990 » est disponible, complétez le profil personnalisé avec les caractéristiques du fabricant. La saisie manuelle accepte jusqu’à 96 accès RJ45 et 16 liaisons montantes. Les ports PoE personnalisés sont numérotés à partir de 1.

- P1, P2 et les positions suivantes indiquent les accès cuivre. U1, U2 et les positions suivantes désignent les liaisons montantes. Une prise mixte RJ45 / SFP utilise une seule position logique.
- Cliquez sur un port, choisissez son état, puis renseignez l’appareil raccordé et un VLAN de 1 à 4094. Marquer un port libre retire son affectation. Un port désactivé ne reçoit aucune puissance.
- La puissance est déclarée en watts, au dixième près. Le serveur vérifie le plafond individuel et le budget cumulé. Un changement de modèle incompatible avec les affectations en place est refusé.
- Les débits sont des maximums. Le budget des C9200L correspond à la configuration d’alimentation de référence. Vérifiez l’alimentation installée avant la saisie. Les données décrivent le câblage et ne commandent aucun port réel.

### Références constructeur

| Gamme | Profils | Caractéristiques retenues |
| --- | --- | --- |
| [Cisco Catalyst 2960](https://www.cisco.com/c/dam/en_us/solutions/small-business/products/routers-switches/catalyst-2960-series-switches/Switches2960DSBASE_REV1.pdf) | 5 | 8, 24 ou 48 accès, montées cuivre ou mixtes |
| [Cisco Catalyst 2960-Plus](https://www.cisco.com/c/dam/global/en_vn/solutions/smb/velocity/2960Plus/data_sheet_c78-728003.pdf) | 4 | TC sans PoE, PC et PST avec 370 W partagés |
| [Cisco Catalyst 3560](https://www.cisco.com/c/dam/global/fr_fr/assets/documents/pdfs/datasheet/switching/Catalyst3560.pdf) | 2 | 24PS avec PoE, 48TS sans PoE |
| [Cisco Catalyst 9200L](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9200/hardware/install/b-c9200-hig/product_overview.html) | 8 | Séries T et P, montées 4G ou 4X, [budgets PoE](https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-9000/nb-06-cat9k-swit-plat-faq-cte-en.pdf#page=13) |
| [TP-Link TL-SG108PE V5](https://static.tp-link.com/upload/product-overview/2026/202606/20260602/TL-SG108PE%28UN%295.0%20Datasheet.pdf#page=3) | 1 | 8 accès, PoE+ sur 1 à 4, 64 W au total |

## Routeurs et serveurs

Dans **Équipements**, utilisez **Ajouter un serveur** pour enregistrer le système, le rôle principal et jusqu’à 32 interfaces Ethernet. Un nombre de 0 conserve le nommage libre. Un serveur peut par exemple avoir le rôle DNS, DHCP ou Web. Le rôle sert à décrire la machine dans l’inventaire.

Pour un routeur, choisissez une référence ou la saisie manuelle. Le catalogue compte 11 références et 5 cartes série.

| Modèles Cisco | Ports GE intégrés | Emplacements et cartes |
| --- | --- | --- |
| ISR 1941 | 2 | 2 EHWIC acceptant HWIC-1T et HWIC-2T |
| ISR 2901, 2911, 2921, 2951 | 2 sur le 2901, 3 sur les autres | 4 EHWIC acceptant HWIC-1T et HWIC-2T |
| ISR 4221, 4321, 4331 | 2 sur le 4221 et le 4321, 3 sur le 4331 | 2 NIM acceptant NIM-1T et NIM-2T, NIM-4T sauf sur le 4221 |
| ISR 4351, 4431, 4451-X | 3 sur le 4351, 4 sur les autres | 3 NIM acceptant NIM-1T, NIM-2T et NIM-4T |

Les fiches présentent les ports de données. Une prise combinée compte une seule fois. Une interface disponible permet de commencer une liaison. Une interface occupée ouvre la fiche distante. Déconnectez les interfaces concernées avant de changer de carte.

Consultez les références Cisco sur les [ISR G2](https://www.cisco.com/c/dam/global/en_sg/training-events/branch_refresh/assets/pdfs/isrg2_at_a_glance.pdf#page=2), les [ISR 4000](https://www.cisco.com/c/en/us/products/collateral/routers/4000-series-integrated-services-routers-isr/data_sheet-c78-732542.html), les cartes [HWIC](https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/high-speed-wan-interface-cards/product_data_sheet0900aecd8016bf0b.html) et les cartes [NIM](https://www.cisco.com/c/en/us/products/collateral/routers/4000-series-integrated-services-routers-isr/datasheet-c78-732155.html).

## Intégrité et liaisons

Deux équipements actifs d’un même parc ne peuvent pas partager une IP ou un numéro de série renseigné. La vérification des adresses IPv4 et IPv6 tient compte des écritures équivalentes. Les données antérieures restent accessibles. Le tableau de bord indique les conflits à corriger. Archiver libère l’adresse, restaurer la vérifie de nouveau.

Dans **Liaisons**, sélectionnez deux équipements actifs et une interface libre de chaque côté. Le nom de l’interface est libre pour les machines sans plan de ports. Les cartes série se relient entre elles. Pour les commutateurs configurés, choisissez une position P ou U. Déconnecter libère les deux interfaces et leurs affectations. Le plan décrit uniquement le câblage inventorié.

Dans **Choisir une interface**, le vert signifie **Libre**, le jaune **Connecté** et le rouge **Hors service**. Un port connecté indique sa destination si elle est connue. Sélectionnez une prise verte à chaque extrémité. Pour les fiches sans modèle, **Autre interface** accepte un nom personnalisé. Le serveur vérifie à nouveau les deux prises avant de les réserver.

Pour déclarer ou lever une panne, ouvrez la fiche. Cliquez sur le port d’un commutateur configuré ou sur **Modifier un état** pour les autres machines. Déconnectez une prise avant de la déclarer hors service. Les états sont déclaratifs.

La suppression demande de recopier le code de la fiche. Elle est définitive et retire aussi ses liaisons, ses ports et ses historiques. Une transaction vérifie le propriétaire et conserve les autres machines. Pour garder l’historique, préférez l’archivage.

## Paquets et ARP

- La simulation démarre avec un exemple qui relie un PC à un serveur via un commutateur. Sélectionnez **Mon parc** pour suivre un chemin Ethernet entre deux équipements reliés. Un chemin peut traverser plusieurs commutateurs si les VLAN déclarés sont compatibles. Les ports sans VLAN sont supposés compatibles. Les liaisons série et le routage sont exclus.
- **ARP puis ping** simule un cache initialement vide. Choisissez deux hôtes IPv4 du même réseau. Si le masque manque, le modèle suppose un réseau commun. Les MAC sont fictives. La vue montre un seul trajet même pour une diffusion.
- **DHCP · 4 étapes** donne le rôle de serveur à la destination IPv4. La simulation illustre les quatre messages en diffusion sans créer de bail. Aucun paquet n’est envoyé.
- Dans le **Journal des paquets**, choisissez un protocole pour filtrer les trames simulées. Cliquez sur une ligne pour voir les adresses MAC et le VLAN.

## Outils réseau

- **DHCP** dans l’assistant prépare un pool IPv4 pour Cisco IOS ou IOS XE. Indiquez le nom du pool, la passerelle, le masque, la première et la dernière adresse, le DNS facultatif et le bail en jours. Les exclusions générées sont globales sur l’équipement. Vérifiez les pools, réservations et baux existants avant utilisation.
- **Calcul IP et VLSM** calcule le réseau, le masque inverse, les adresses utilisables et la diffusion. Le découpage trie jusqu’à 64 demandes de la plus grande à la plus petite et prévoit deux adresses réservées par bloc. Le calcul d’une adresse seule prend également en charge /31 pour les liens point à point et /32 pour les hôtes.
- **IPv6** accepte les préfixes de /0 à /128. Pour le réseau 2001:db8:42::/48, demandez /64 pour obtenir 65 536 blocs accessibles par numéro. Le tableau affiche au plus huit lignes à la fois. Les calculs utilisent BigInt. Voir les [RFC 4291](https://www.rfc-editor.org/info/rfc4291/) et [5952](https://www.rfc-editor.org/info/rfc5952/).
- Les raccourcis de la fiche ouvrent directement **STP**, **RIPv2**, **RIPng** ou **DHCP** dans l’assistant. Pour STP, le mode par défaut conserve la configuration PVST+ ou Rapid PVST+ existante. Pour RIP, séparez les réseaux et les interfaces par des virgules. Le modèle IPv4 regroupe les réseaux par classe pour la commande network. Le modèle IPv6 associe un processus aux interfaces sélectionnées. Vérifiez la prise en charge du protocole par votre version d’IOS et votre licence avant tout essai.
- **Assistant CLI** prépare douze modèles en texte pour Cisco IOS, IOS XE et ASA. Le filtrage ajoute une règle dans une ACL existante. Vérifiez son nom, son application, le sens du trafic, l’ordre des règles et l’accès d’administration avant toute utilisation. Les commandes ne sont jamais envoyées au matériel.
- Les saisies de ces outils restent temporaires. Copiez le résultat pour le conserver. La base enregistre les machines, les ports, les liaisons et les historiques.

Les sources comprennent les guides Cisco des [ACL IOS](https://www.cisco.com/c/en/us/support/docs/security/ios-firewall/23602-confaccesslists.html), de [numérotation des règles](https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/sec_data_acl/configuration/xe-16-6/sec-data-acl-xe-16-6-book/sec-acl-seq-num.pdf), des [commandes ASA](https://www.cisco.com/c/en/us/td/docs/security/asa/asa-cli-reference/A-H/asa-command-ref-A-H.pdf#page=120) et du [routage inter-VLAN](https://www.cisco.com/c/en/us/support/docs/lan-switching/inter-vlan-routing/41260-189.html).

### Enregistrer plusieurs pools DHCP

1. Ouvrez [Assistant CLI – DHCP](http://127.0.0.1:8080/#cli/dhcp). Gardez **Saisie manuelle** ou sélectionnez un routeur ou commutateur L3 compatible. Le choix de la cible charge son plan et réinitialise le formulaire.
2. Complétez les champs. **Générer les commandes** affiche un aperçu. Utilisez **Enregistrer le pool** pour le conserver. Les paramètres de l’équipement servent de proposition et restent modifiables.
3. Cliquez sur **Ajouter un pool DHCP** pour préparer un deuxième sous-réseau. Un nom doit être unique dans la liste. Les réseaux du même plan doivent être disjoints. La passerelle et les DNS sont réservés en dehors des plages distribuées.
4. Dans **Mes pools DHCP**, sélectionnez **Voir**, le crayon ou la corbeille pour consulter, modifier ou retirer un pool. **Générer tout** utilise uniquement les pools enregistrés pour la cible affichée. **Copier** reprend la configuration affichée sans les commandes de vérification.
5. Contrôlez les exclusions globales, les anciens pools et les baux existants dans votre laboratoire. Modifier ou supprimer un pool dans ParcNet ne change aucune configuration déjà appliquée sur un appareil.

Les plans sont séparés par compte. L’archivage conserve le plan. La suppression définitive d’un équipement retire également ses pools. Après installation d’une mise à jour, relancez ParcNet pour créer les nouvelles tables.

## Télécharger le rapport réseau

Dans **Tableau de bord** ou **Équipements**, cliquez sur **Rapport PDF**. ParcNet crée un fichier daté sur l’ensemble du parc actif, quels que soient les filtres affichés. Les archives et les pools DHCP en saisie manuelle sont exclus. Les horaires suivent le fuseau de Casablanca.

La première page donne les indicateurs et la première action recommandée. Les pages de détail regroupent les constats, les derniers contrôles du laboratoire, les équipements, les préfixes IPv4 et IPv6, les ports, les puissances PoE, les câbles et les plages DHCP. Les sections sans données sont omises.

- **Prioritaire** signale un incident ouvert ou une adresse IP en double.
- **À vérifier** signale par exemple une interface déclarée hors service, un budget PoE consommé, un VLAN incohérent ou une IP comprise dans une plage DHCP. Cette dernière peut correspondre à un bail normal.
- **À compléter** indique une adresse, un masque ou un câble à documenter. Une fiche incomplète ne prouve aucune panne.

La génération PHP utilise mbstring, zlib et les polices standard PDF en encodage Windows-1252. Les caractères non représentables dans cet encodage peuvent être remplacés. Le rapport ne déclenche aucun test réseau. Il est produit en mémoire pour le compte connecté, envoyé au navigateur et exclu du cache HTTP. Conservez le téléchargement dans un emplacement privé car il contient les adresses et le plan de câblage.

## Supervision locale

La sonde interroge uniquement `http://127.0.0.1:8081/health` toutes les dix secondes. Elle attend une réponse HTTP 200 dans un délai de deux secondes. Dans **Laboratoire**, cliquez sur **Créer mon laboratoire** pour ajouter un commutateur de test à votre parc. La commande **Simuler une panne** provoque une réponse 503 pour votre laboratoire uniquement. **Rétablir le service** réactive les réponses normales. Les IP de l’inventaire sont descriptives.

Le premier échec fait passer le service à l’état **À vérifier**. Deux échecs consécutifs espacés de 30 secondes au maximum ouvrent un incident. La contrainte d’unicité sur `encore_ouvert` empêche les doublons. Le premier succès clôt l’incident. Une absence de mesure pendant plus de 30 secondes produit l’état **État inconnu** et laisse l’incident éventuel ouvert.

La page active se met à jour toutes les cinq secondes. Fermer l’onglet laisse la sonde active. Archiver la fiche surveillée suspend les mesures. La restaurer réactive la sonde. Les horaires sont stockés en UTC et affichés à l’heure locale du navigateur.

## Configuration de l’environnement

| Composant | Adresse locale | Journal |
| --- | --- | --- |
| Application et API | `127.0.0.1:8080` | `var/web.log` |
| Service de test | `127.0.0.1:8081` | `var/service.log` |
| MariaDB dédiée | `127.0.0.1:33419` | `var/mariadb.log` |

Le projet a été testé avec PHP 8.2.12 et MariaDB 10.4.32 de XAMPP. Si XAMPP est installé ailleurs, adaptez le chemin de PHP dans **Demarrer_ParcNet.cmd** et définissez la variable `PARCNET_MARIADB` avec le dossier contenant `bin/mysql_install_db.exe` et `bin/mysqld.exe`.

Pour utiliser un serveur MySQL 8 existant, préparez une base vide dédiée en `utf8mb4` et un compte local disposant des droits `SELECT`, `INSERT`, `UPDATE`, `CREATE` et `REFERENCES` sur cette base. Avant le premier démarrage, copiez [configuration_mysql.exemple.php](configuration_mysql.exemple.php) sous le nom `configuration_mysql.php` et renseignez les paramètres. Le lanceur laissera le serveur externe actif à l’arrêt. Sur un serveur externe, accordez aussi le droit DELETE sur les tables equipements, liaisons, ports, controles, incidents et interventions une fois créées. La migration d’une base existante nécessite également les droits ALTER et INDEX. Cette configuration facultative reste à vérifier sur MySQL 8.

Le serveur de développement est prévu pour une utilisation pédagogique locale. Les mesures et journaux restent sur le poste, sans purge automatique.

## Référence de l’API REST

Préfixe commun `/api`. Commencez par GET /session et conservez les cookies. Pour POST, PATCH et DELETE, utilisez JSON et transmettez le jeton de session dans l’en-tête `X-CSRF-Token`. La connexion et la création de compte renouvellent ce jeton. Une restauration automatique le renvoie également dans l’en-tête de réponse. L’interface envoie `X-ParcNet-Compte` pour détecter les changements de compte entre deux onglets. Le propriétaire provient de la session.

| Méthode | Chemin | Résultat |
| --- | --- | --- |
| GET | /session | Compte courant, jeton CSRF et état de l’inscription |
| POST | /inscription, /login, /logout | Inscription, connexion avec option booléenne `rester_connecte`, déconnexion |
| GET | /catalogue | Profils matériels des commutateurs |
| GET | /catalogue?machines=1 | Modèles Cisco ISR, extensions compatibles et rôles de serveur |
| GET | /tableau-de-bord | Compteurs du parc et état du laboratoire |
| GET, POST | /equipements | Inventaire personnel et création |
| GET, PATCH | /equipements/{id} | Détail, modification, archivage et restauration |
| PATCH | /equipements/{id}/ports/{position} | Affectation d’un port tel que P1 ou U1 |
| PATCH | /equipements/{id}/interfaces | Déclarer ou rétablir une prise hors plan de commutateur avec `{"interface":"ETH0","hors_service":true}` |
| GET, POST | /pools-dhcp?equipement_id=0 | Lire le plan manuel ou y ajouter un pool. Remplacer 0 par l’identifiant d’un routeur ou commutateur L3 pour son plan. |
| PATCH, DELETE | /pools-dhcp/{id}?equipement_id=0 | Modifier les paramètres du pool ou le supprimer dans le plan choisi. |
| GET | /rapport-reseau.pdf | Télécharger le bilan du parc actif du compte connecté au format application/pdf |
| GET, POST | /liaisons | Lister ou relier deux équipements avec source_id, port_source, cible_id et port_cible |
| DELETE | /liaisons/{id} | Déconnecter une liaison du parc |
| DELETE | /equipements/{id} | Supprimer la fiche, avec le code dans le champ confirmation |
| GET | /incidents?etat=ouvert | Incidents en cours du parc |
| GET, POST | /interventions | Journal et ajout d’une intervention |
| POST | /laboratoire | Création avec `{"creer":true}` ou simulation avec `{"pause":true}` ou `{"pause":false}` |
| GET, POST | /utilisateurs | Liste et création de comptes par l’administrateur |
| PATCH | /utilisateurs/{id} | Activation et désactivation par l’administrateur |

Pour les écritures DHCP, envoyez la révision entière obtenue par GET dans le champ revision. POST et PATCH attendent aussi les champs pool, passerelle, masque, debut, fin, dns (facultatif) et bail (1 à 365 jours). DELETE demande uniquement la révision. Une version périmée renvoie le code HTTP 409. Relisez le plan avant de recommencer.

Exemple de corps pour PATCH /api/equipements/42/ports/P1 sur un commutateur PoE de son parc.

```json
{"etat":"occupe","destination":"Borne Wi-Fi","vlan":20,"puissance":13.5}
```

## Tests de validation

Dans le dossier du projet, lancez ces huit commandes. Les deux dernières nécessitent Node.js.

```powershell
C:\xampp\php\php.exe tests\test_supervision.php
C:\xampp\php\php.exe tests\test_commutateurs.php
C:\xampp\php\php.exe tests\test_adressage.php
C:\xampp\php\php.exe tests\test_machines.php
C:\xampp\php\php.exe tests\test_dhcp.php
C:\xampp\php\php.exe tests\test_rapport.php
node tests\test_reseau.cjs
node tests\test_paquets.cjs
```

Pour vérifier le parcours complet, ouvrez deux profils de navigateur avec des comptes distincts. Ajoutez le même code dans chaque parc. Affectez un port dans le premier, vérifiez que le second reste intact et testez une panne sur un seul laboratoire. Fermez puis rouvrez le navigateur avec l’option de connexion persistante. Déconnectez-vous ensuite explicitement et vérifiez que le formulaire revient. Après redémarrage du serveur, reconnectez-vous et vérifiez le VLAN, la puissance et l’historique.
