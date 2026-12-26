<?php
declare(strict_types=1);
if (PHP_SAPI!=='cli') exit;
require __DIR__.'/application/base_de_donnees.php';
require __DIR__.'/application/comptes.php';
require __DIR__.'/application/migration.php';
chdir(__DIR__);
if (!is_dir(DATA)) mkdir(DATA,0700,true);
$lock=fopen(DATA.'/run.lock','c');
if (!flock($lock,LOCK_EX|LOCK_NB)) exit("ParcNet est déjà en cours d’exécution sur http://127.0.0.1:8080\n");
$children=[]; $root=null; $code=0;
function spawnLocal(string $name,array $cmd): void {
    global $children;
    $children[$name]=proc_open($cmd,[0=>['file',PHP_OS_FAMILY==='Windows'?'NUL':'/dev/null','r'],
      1=>['file',DATA."/$name.log",'a'],2=>['redirect',1]],$pipes,ROOT,null,['bypass_shell'=>true]);
    if (!is_resource($children[$name])) throw new RuntimeException("Démarrage de $name impossible.");
}
function alive(string $name): bool {
    global $children;
    return isset($children[$name]) && is_resource($children[$name]) && proc_get_status($children[$name])['running'];
}
function haltChild(string $name): void {
    global $children;
    if (alive($name)) proc_terminate($children[$name]);
    if (isset($children[$name]) && is_resource($children[$name])) proc_close($children[$name]);
    unset($children[$name]);
}
function freePort(int $port): void {
    $s=@stream_socket_server("tcp://127.0.0.1:$port",$num,$msg);
    if (!$s) throw new RuntimeException("Port $port déjà occupé. Libérez-le avant de relancer ParcNet.");
    fclose($s);
}
function privateDatabase(): array {
    global $root;
    $base=getenv('PARCNET_MARIADB') ?: 'C:/xampp/mysql';
    if (!is_file("$base/bin/mysqld.exe")) throw new RuntimeException('XAMPP absent. Configurez configuration_mysql.php ou PARCNET_MARIADB.');
    freePort(33419);
    $dir=realpath(DATA).'/mysql';
    if (!file_exists(DATA.'/root.key')) {
        if (is_dir($dir)) throw new RuntimeException('Clé de la base locale introuvable. Conservez le dossier var complet.');
        file_put_contents(DATA.'/root.key',bin2hex(random_bytes(20)),LOCK_EX);
    }
    $key=trim(file_get_contents(DATA.'/root.key'));
    if (!$key) throw new RuntimeException('Clé privée manquante.');
    if (!is_dir($dir)) {
        echo "Initialisation de la base de données ParcNet…\n";
        spawnLocal('init',["$base/bin/mysql_install_db.exe","--datadir=$dir",'--port=33419',"--password=$key"]);
        global $children;
        if(proc_close($children['init'])!==0) throw new RuntimeException('Initialisation impossible. Voir var/init.log');
        unset($children['init']);
    }
    spawnLocal('mariadb',["$base/bin/mysqld.exe",'--no-defaults',"--basedir=$base","--datadir=$dir",'--console',
      '--port=33419','--bind-address=127.0.0.1','--innodb-buffer-pool-size=32M','--skip-name-resolve',"--tmpdir=$dir"]);
    $server=['host'=>'127.0.0.1','port'=>33419];
    for($i=0;$i<60 && alive('mariadb');$i++){
        usleep(200000);
        try {$root=connectDB($server+['user'=>'root','pass'=>$key]);break;} catch(PDOException){}
    }
    if (!$root) throw new RuntimeException('Base indisponible. Voir var/mariadb.log');
    $root->exec("CREATE DATABASE IF NOT EXISTS parcnet CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    $secret=bin2hex(random_bytes(20));
    $root->exec("CREATE USER IF NOT EXISTS 'parcnet'@'127.0.0.1' IDENTIFIED BY '$secret'");
    $root->exec("ALTER USER 'parcnet'@'127.0.0.1' IDENTIFIED BY '$secret'");
    $root->exec("GRANT SELECT, INSERT, UPDATE, CREATE, REFERENCES ON parcnet.* TO 'parcnet'@'127.0.0.1'");
    return $server+['user'=>'parcnet','pass'=>$secret,'db'=>'parcnet'];
}
function runLab(): void {
    freePort(8081);
    spawnLocal('service',[PHP_BINARY,'-S','127.0.0.1:8081','supervision/service_de_test.php']);
}
try {
    foreach(['pdo_mysql','curl','mbstring'] as $ext) if (!extension_loaded($ext)) throw new RuntimeException("Extension PHP manquante : $ext");
    foreach(['stop'] as $flag) if (file_exists(DATA.'/'.$flag)) unlink(DATA.'/'.$flag);
    if(function_exists('sapi_windows_set_ctrl_handler')) sapi_windows_set_ctrl_handler(function(){touch(DATA.'/stop');});
    freePort(8080);freePort(8081);
    $external=is_file('configuration_mysql.php');
    $cfg=$external ? require 'configuration_mysql.php' : privateDatabase();
    if (!file_put_contents(DATA.'/db.json',json_encode($cfg,JSON_THROW_ON_ERROR),LOCK_EX)) throw new RuntimeException('Écriture de la configuration impossible');
    if (!$external) $root->exec('USE parcnet');
    installerParcs($external ? db() : $root);
    if (!$external) {
        foreach (['liaisons','ports','interventions','incidents','controles','equipements'] as $table) {
            $root->exec("GRANT DELETE ON parcnet.$table TO 'parcnet'@'127.0.0.1'");
        }
    }
    if (!$external) $root->exec('DELETE FROM connexions WHERE revoque=1 OR expire_le<=UTC_TIMESTAMP()');
    retirerProfilsInitiaux();
    if (!$external) {
        // Une intervention conserve son auteur anonymisé. Les autres lignes sont inutiles.
        $root->exec("USE parcnet");
        $root->exec("DELETE u FROM parcnet.utilisateurs u
                      LEFT JOIN parcnet.interventions i ON i.auteur_id=u.id
                      WHERE u.id IN (1,2) AND u.email=CONCAT('supprime:',u.id)
                        AND u.actif=0 AND u.mot_de_passe_hash='' AND i.id IS NULL");
    }
    if (!$external) $root->exec("REVOKE CREATE, REFERENCES ON parcnet.* FROM 'parcnet'@'127.0.0.1'");
    runLab();
    usleep(450000);
    if (!alive('service')) throw new RuntimeException('Service de test indisponible.');
    spawnLocal('probe',[PHP_BINARY,'supervision/sonde.php']);
    spawnLocal('web',[PHP_BINARY,'-d','display_errors=0','-S','127.0.0.1:8080','-t','public','public/index.php']);
    usleep(450000);
    if (!alive('web') || !alive('probe')) throw new RuntimeException('Voir var/web.log et var/probe.log');
    echo "\nParcNet   http://127.0.0.1:8080\nLaissez cette fenêtre ouverte pendant la session.\nPour fermer ParcNet, exécutez Arreter_ParcNet.cmd ou appuyez sur Ctrl+C.\n";
    if (in_array('--open',$argv,true) && PHP_OS_FAMILY==='Windows') {
        pclose(popen('start "" "http://127.0.0.1:8080"','r'));
    }
    while (true) {
        usleep(250000);clearstatcache();
        if (file_exists(DATA.'/stop')) break;
        if (!alive('web') || (!$external && !alive('mariadb'))) throw new RuntimeException('Service interrompu. Voir les journaux dans var.');
        if (isset($children['probe']) && !alive('probe')) {
            haltChild('probe');
            fwrite(STDERR,"Sonde arrêtée. Consultez var/probe.log puis relancez ParcNet.\n");
        }
        if (!alive('service')) runLab();
    }
} catch(Throwable $e) {
    fwrite(STDERR,"ParcNet : ".$e->getMessage()."\n");
    $code=1;
} finally {
    touch(DATA.'/stop');
    foreach(['web','service','probe'] as $name) haltChild($name);
    if ($root && alive('mariadb')) {
        try {$root->exec('SHUTDOWN');} catch(Throwable) {}
        for($i=0;$i<70 && alive('mariadb');$i++) usleep(100000);
    }
    haltChild('mariadb');
}
exit($code);
