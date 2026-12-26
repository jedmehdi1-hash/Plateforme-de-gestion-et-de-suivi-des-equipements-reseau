<?php
declare(strict_types=1);

// Les identifiants des anciennes fiches restent stables pour conserver tous les historiques.
function installerParcs(PDO $schema): void {
    $sql = file_get_contents(ROOT.'/base_de_donnees/schema_parcnet.sql');
    foreach (explode(';',$sql) as $part) {
        if (trim($part)!=='') $schema->exec($part);
    }
    $schema->exec(file_get_contents(ROOT.'/base_de_donnees/plans_dhcp.sql'));
    $colonnes = $schema->query('SHOW COLUMNS FROM equipements')->fetchAll(PDO::FETCH_COLUMN);
    if (!in_array('proprietaire_id',$colonnes,true)) {
        migrerInventaire($schema);
    }
    if (!in_array('masque',$colonnes,true)) {
        $schema->exec('ALTER TABLE equipements ADD COLUMN masque VARCHAR(15) DEFAULT NULL AFTER ip');
    }
    $types=$schema->query("SHOW COLUMNS FROM equipements LIKE 'type'")->fetch()['Type'];
    if (!str_contains($types,"'pc'")) {
        $schema->exec("ALTER TABLE equipements MODIFY type ENUM('switch','switch_l3','routeur','wifi','pare-feu','autre','pc','serveur','imprimante') NOT NULL");
    }
    $defaut=$schema->query("SHOW COLUMNS FROM equipements LIKE 'proprietaire_id'")->fetch()['Default'];
    if ($defaut!==null) $schema->exec("ALTER TABLE equipements ALTER COLUMN proprietaire_id DROP DEFAULT");
    $schema->prepare("UPDATE equipements SET sonde='laboratoire', en_pause=? WHERE sonde='local'")
               ->execute([(int)is_file(DATA.'/pause')]);
    if (is_file(DATA.'/pause')) unlink(DATA.'/pause');
}

function migrerInventaire(PDO $schema): void {
    // Seul un administrateur déjà inscrit avant cette migration peut recevoir les fiches partagées.
    $admin = $schema->query("SELECT id FROM utilisateurs WHERE role='admin' AND actif=1
        AND mot_de_passe_hash<>'' AND email NOT IN ('admin@parcnet.local','tech@parcnet.local')
        ORDER BY id LIMIT 1")->fetchColumn();
    $defaut = $admin ? 'NOT NULL DEFAULT '.(int)$admin : 'NULL';
    $schema->exec("ALTER TABLE equipements
            DROP INDEX code, DROP INDEX sonde,
            ADD proprietaire_id INT UNSIGNED $defaut AFTER id,
            ADD profil VARCHAR(50) NULL,
            ADD materiel TEXT NULL,
            ADD en_pause TINYINT NOT NULL DEFAULT 0,
            MODIFY type ENUM('switch','switch_l3','routeur','wifi','pare-feu','autre','pc','serveur','imprimante') NOT NULL,
            ADD CONSTRAINT proprietaire_parc FOREIGN KEY (proprietaire_id) REFERENCES utilisateurs(id),
            ADD UNIQUE KEY code_du_parc(proprietaire_id,code),
            ADD UNIQUE KEY sonde_du_parc(proprietaire_id,sonde)");
}
