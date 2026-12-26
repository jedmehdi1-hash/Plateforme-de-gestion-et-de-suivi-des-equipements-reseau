<?php
declare(strict_types=1);
require_once __DIR__.'/../application/adressage.php';
require_once __DIR__.'/../application/dhcp.php';

function fail(string $code,int $statut=422): never {throw new InvalidArgumentException($code,$statut);}
function field(string $cle,int $max,bool $requis=true): string {
    global $body;
    $v=$body[$cle]??'';
    if (!is_string($v) || strlen($v)>$max || ($requis && trim($v)==='')) fail('invalid');
    return trim($v);
}
function refuserDHCP(callable $operation,string $code): void {
    try {$operation();}
    catch (InvalidArgumentException $erreur) {
        if ($erreur->getMessage()!==$code) throw $erreur;
        return;
    }
    throw new RuntimeException('Contrôle manquant pour '.$code);
}
$base=['pool'=>'LAN_A','passerelle'=>'192.168.10.1','masque'=>'/24','debut'=>'192.168.10.20','fin'=>'192.168.10.200','bail'=>1,'dns'=>'192.168.10.2'];
$body=$base;
$a=['id'=>1]+lirePoolDHCP();
if ($a['masque']!=='255.255.255.0') throw new RuntimeException('Masque incorrect');
foreach ([
    [['pool'=>'in valide'],'nom_dhcp'],[['passerelle'=>'127.0.0.1'],'adresse_dhcp'],
    [['fin'=>'192.168.10.255'],'plage_dhcp'],[['fin'=>'192.168.10.19'],'plage_dhcp'],
    [['passerelle'=>'192.168.10.20'],'reserve_dhcp'],[['dns'=>'192.168.10.200'],'reserve_dhcp'],
    [['masque'=>'/31'],'plage_dhcp'],[['bail'=>0],'bail_dhcp'],[['bail'=>366],'bail_dhcp']
] as [$changement,$code]) {
    $body=$changement+$base;
    refuserDHCP('lirePoolDHCP',$code);
}
$body=['pool'=>'LAN_B','passerelle'=>'192.168.11.1','debut'=>'192.168.11.2','fin'=>'192.168.11.2','masque'=>'/30','dns'=>'','bail'=>'365'];
$b=lirePoolDHCP();
controlerPoolDHCP($b,[$a],null);
controlerPoolDHCP($a,[$a],1);
refuserDHCP(fn()=>controlerPoolDHCP(['pool'=>'lan_a']+$b,[$a],null),'doublon_dhcp');
refuserDHCP(fn()=>controlerPoolDHCP(['pool'=>'LAN_B']+$a,[$a],null),'conflit_dhcp');
refuserDHCP(fn()=>controlerPoolDHCP(['dns'=>'192.168.10.51']+$b,[$a],null),'reserve_dhcp');
echo "DHCP validé pour les plages, les exclusions, les doublons, les mises à jour et les baux.\n";
