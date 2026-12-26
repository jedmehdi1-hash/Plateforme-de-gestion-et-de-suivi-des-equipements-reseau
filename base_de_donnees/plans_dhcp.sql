CREATE TABLE IF NOT EXISTS plans_dhcp (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  proprietaire_id INT UNSIGNED NOT NULL,
  equipement_id INT UNSIGNED DEFAULT NULL,
  revision INT UNSIGNED NOT NULL DEFAULT 0,
  pools MEDIUMTEXT NOT NULL,
  UNIQUE KEY cible_dhcp(equipement_id),
  KEY plans_du_compte(proprietaire_id, equipement_id),
  CONSTRAINT compte_dhcp FOREIGN KEY(proprietaire_id) REFERENCES utilisateurs(id) ON DELETE CASCADE,
  CONSTRAINT machine_dhcp FOREIGN KEY(equipement_id) REFERENCES equipements(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
