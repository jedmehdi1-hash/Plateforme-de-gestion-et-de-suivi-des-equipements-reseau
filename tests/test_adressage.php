<?php
declare(strict_types=1);
require_once __DIR__.'/../application/adressage.php';
function fail(string $erreur): never { throw new InvalidArgumentException($erreur); }
$v4='192.168.1.10';
$v6='2001:db8::1';
$cas=[
    ['','',null],[$v4,'',null],[$v4,'/24','255.255.255.0'],
    [$v4,'0','0.0.0.0'],[$v4,'/32','255.255.255.255'],[$v4,'23','255.255.254.0'],
    [$v4,'255.255.255.192','255.255.255.192'],[$v4,'255.0.255.0','masque'],
    [$v4,'255.255.255.1','masque'],[$v4,'255.255.255.256','masque'],
    [$v4,'/33','masque'],[$v4,'-1','masque'],[$v4,'/2x','masque'],
    ['','/24','ip_requise'],[$v6,'/64','/64'],[$v6,'128','/128'],
    [$v6,'/129','prefixe'],[$v6,'255.255.255.0','prefixe']
];
foreach ($cas as [$ip,$valeur,$attendu]) {
    try { $resultat=masqueReseau($ip,$valeur); }
    catch (InvalidArgumentException $e) { $resultat=$e->getMessage(); }
    if ($resultat!==$attendu) throw new RuntimeException("Erreur de validation pour $ip et $valeur.");
}
for ($n=0;$n<=32;$n++) {
    $masque=masqueReseau($v4,"/$n");
    if (masqueReseau($v4,$masque)!==$masque) throw new RuntimeException("Erreur de conversion pour /$n.");
}
echo (count($cas)+33)." vérifications d’adressage réussies.\n";
