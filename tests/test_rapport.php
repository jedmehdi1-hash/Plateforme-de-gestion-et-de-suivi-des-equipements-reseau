<?php
declare(strict_types=1);
require_once __DIR__.'/../application/dhcp.php';
require_once __DIR__.'/../application/rapport_reseau.php';

function verifierRapport(bool $valide,string $message): void {
    if (!$valide) throw new RuntimeException($message);
}
function ficheRapport(int $id,string $code,string $type,string $ip,string $masque,array $details=[]): array {
    return $details+compact('id','code','type','ip','masque')+['salle'=>'Salle A','etat'=>'non_suivi','sonde'=>null];
}
function cableRapport(int $source_id,string $port_source,int $cible_id,string $port_cible): array {
    return compact('source_id','port_source','cible_id','port_cible');
}

$instant=time();
$vide=['date'=>$instant,'compte'=>0,'fiches'=>[],'liens'=>[],'ports'=>[],'pools'=>[],'incidents'=>[]];
$analyse=analyserReseau($vide);
verifierRapport(!$analyse['constats'] && !$analyse['inventaire'],'Parc vide incorrect');
verifierRapport(prefixeDeclare('192.168.7.129','255.255.255.128')==='192.168.7.128/25','Préfixe IPv4 incorrect');
verifierRapport(prefixeDeclare('2001:db8:abcd:fabc::1','/52')==='2001:db8:abcd:f000::/52','Préfixe IPv6 incorrect');
verifierRapport(prefixeDeclare('2001:db8::1','/0')==='::/0','Préfixe nul incorrect');
$exemple=$vide;
$exemple['fiches']=[
    ficheRapport(1,'R-01','routeur','192.168.10.1','255.255.255.0'),
    ficheRapport(2,'SW-01','switch','192.168.10.3','255.255.255.0',[
        'capacites'=>['ports'=>8,'liaisons'=>[],'budget'=>64]]),
    ficheRapport(3,'SRV-DNS','serveur','192.168.10.2','255.255.255.0',['hors_service'=>['ETH1'],'salle'=>'Local technique']),
    ficheRapport(4,'PC-01','pc','192.168.10.44','255.255.255.0'),
    ficheRapport(5,'SW-LAB','switch','192.168.20.1','255.255.255.0',[
        'etat'=>'indisponible','en_pause'=>true,'sonde'=>'laboratoire','salle'=>'Laboratoire',
        'controles'=>array_map(fn($i)=>['verifie_le'=>gmdate('Y-m-d H:i:s',$instant-10*$i),'resultat'=>$i>=3],range(0,9))]),
    ficheRapport(6,'AP-01','wifi','192.168.10.12','255.255.255.0',['salle'=>'Étage 2'])
];
$exemple['liens']=[cableRapport(1,'GI0/0',2,'P1'),cableRapport(2,'P2',3,'ETH0'),cableRapport(2,'P3',4,'ETH0'),cableRapport(2,'P4',6,'ETH0')];
$exemple['ports'][2]=array_map(fn($i)=>['position_port'=>'P'.$i,'etat'=>$i===5?'desactive':'occupe','vlan'=>$i===5?null:10,'puissance'=>$i===4?13.5:0],range(1,5));
$exemple['pools'][]=['code'=>'R-01','pool'=>'LAN_A','debut'=>'192.168.10.20','fin'=>'192.168.10.200','bail'=>2];
$exemple['incidents'][]=['equipement_id'=>5,'ouvert_le'=>gmdate('Y-m-d H:i:s',$instant-10)];
$r=analyserReseau($exemple);
verifierRapport($r['priorites']===[1,3,1],'Classement des constats incorrect');
verifierRapport($r['constats'][0]['cible']==='SW-LAB','Incident ouvert non prioritaire');
verifierRapport($r['stats']['libres']===3 && $r['stats']['hors_service']===2,'Décompte des interfaces incorrect');
verifierRapport($r['services'][0][3]==='7 sur 10' && count($r['reseaux'])===2,'Couverture incorrecte');
$document=rapportReseau($r);
verifierRapport(str_starts_with($document,'%PDF-1.4') && str_ends_with($document,"%%EOF\n"),'PDF incorrect');
verifierRapport(preg_match('/startxref\n(\d+)\n/',$document,$m) && substr($document,(int)$m[1],4)==='xref','Index PDF incorrect');
$limites=$vide;
$limites['fiches']=[ficheRapport(1,'PC-02','pc','10.1.0.0','255.255.255.254')];
verifierRapport(!analyserReseau($limites)['constats'],'Adresse /31 classée à tort comme réseau');
$limites['fiches'][0]['masque']='255.255.255.0';
$limites['fiches'][0]['conflits']=['ip','serie'];
verifierRapport(analyserReseau($limites)['priorites']===[1,2,0],'Contrôles d’adressage incorrects');
echo "Rapport PDF validé pour le parc vide, les incidents, les ports, les sous-réseaux et les pools.\n";
