CREATE TABLE IF NOT EXISTS utilisateurs (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nom VARCHAR(90) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  mot_de_passe_hash VARCHAR(255) NOT NULL,
  role ENUM('admin','technicien') NOT NULL,
  actif TINYINT NOT NULL DEFAULT 1,
  revision INT NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS equipements (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  proprietaire_id INT UNSIGNED NOT NULL,
  code VARCHAR(40) NOT NULL,
  type ENUM('switch','switch_l3','routeur','wifi','pare-feu','autre','pc','serveur','imprimante') NOT NULL,
  marque VARCHAR(60) NOT NULL DEFAULT '',
  modele VARCHAR(80) NOT NULL DEFAULT '',
  serie VARCHAR(80) NOT NULL DEFAULT '',
  ip VARCHAR(45) DEFAULT NULL,
  masque VARCHAR(15) DEFAULT NULL,
  salle VARCHAR(80) NOT NULL,
  sonde VARCHAR(20) DEFAULT NULL,
  archive_le DATETIME DEFAULT NULL,
  profil VARCHAR(50) NULL,
  materiel TEXT NULL,
  en_pause TINYINT NOT NULL DEFAULT 0,
  CONSTRAINT proprietaire_parc FOREIGN KEY(proprietaire_id) REFERENCES utilisateurs(id),
  UNIQUE KEY code_du_parc(proprietaire_id,code),
  UNIQUE KEY sonde_du_parc(proprietaire_id,sonde)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS controles (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  equipement_id INT UNSIGNED NOT NULL,
  verifie_le DATETIME NOT NULL,
  resultat TINYINT NOT NULL,
  duree_ms INT UNSIGNED NOT NULL,
  INDEX chronologie(equipement_id,verifie_le,id),
  FOREIGN KEY(equipement_id) REFERENCES equipements(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS incidents (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  equipement_id INT UNSIGNED NOT NULL,
  ouvert_le DATETIME NOT NULL,
  resolu_le DATETIME DEFAULT NULL,
  encore_ouvert INT UNSIGNED GENERATED ALWAYS AS
    (CASE WHEN resolu_le IS NULL THEN equipement_id ELSE NULL END) STORED,
  UNIQUE KEY un_seul_ouvert(encore_ouvert),
  INDEX par_equipement(equipement_id,ouvert_le),
  FOREIGN KEY(equipement_id) REFERENCES equipements(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS interventions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  equipement_id INT UNSIGNED NOT NULL,
  auteur_id INT UNSIGNED NOT NULL,
  effectuee_le DATETIME NOT NULL,
  diagnostic VARCHAR(500) NOT NULL,
  action_realisee VARCHAR(500) NOT NULL,
  INDEX par_equipement(equipement_id,effectuee_le),
  FOREIGN KEY(equipement_id) REFERENCES equipements(id),
  FOREIGN KEY(auteur_id) REFERENCES utilisateurs(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS ports (
  equipement_id INT UNSIGNED NOT NULL,
  position_port VARCHAR(8) NOT NULL,
  etat ENUM('libre','occupe','desactive') NOT NULL DEFAULT 'libre',
  destination VARCHAR(90) NOT NULL DEFAULT '',
  vlan SMALLINT UNSIGNED NULL,
  puissance DECIMAL(5,1) UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY(equipement_id,position_port),
  FOREIGN KEY(equipement_id) REFERENCES equipements(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS liaisons (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  source_id INT UNSIGNED NOT NULL,
  port_source VARCHAR(32) NOT NULL,
  cible_id INT UNSIGNED NOT NULL,
  port_cible VARCHAR(32) NOT NULL,
  cree_le DATETIME NOT NULL,
  FOREIGN KEY(source_id) REFERENCES equipements(id),
  FOREIGN KEY(cible_id) REFERENCES equipements(id),
  UNIQUE KEY depart(source_id,port_source),
  UNIQUE KEY arrivee(cible_id,port_cible),
  CONSTRAINT machines_distinctes CHECK (source_id<>cible_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS connexions (
  empreinte CHAR(64) CHARACTER SET ascii PRIMARY KEY,
  utilisateur_id INT UNSIGNED NOT NULL,
  revision INT NOT NULL,
  expire_le DATETIME NOT NULL,
  revoque TINYINT NOT NULL DEFAULT 0,
  INDEX echeance(expire_le),
  FOREIGN KEY(utilisateur_id) REFERENCES utilisateurs(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
