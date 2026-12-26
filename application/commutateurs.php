<?php
declare(strict_types=1);
require_once __DIR__.'/machines.php';

// Références et configurations d'alimentation détaillées dans le guide du projet.
function catalogue(): array {
    $gamme=[];
    $ajouter=function($reference,$type,$fabricant,$ports,$debit,$liaisons,$poe=0,$max=0,$budget=0) use (&$gamme) {
        $gamme[$reference]=compact('type','fabricant','ports','debit','liaisons','poe','max','budget');
    };
    $combo=array_fill(0,2,'Combo RJ45 / SFP · 1 Gb/s');
    $mixte=['SFP · 1 Gb/s','SFP · 1 Gb/s','RJ45 · 1 Gb/s','RJ45 · 1 Gb/s'];
    $ajouter('WS-C2960-8TC-L','switch','Cisco',8,'100 Mb/s',[$combo[0]]);
    foreach ([24,48] as $n) {
        $ajouter("WS-C2960-{$n}TT-L",'switch','Cisco',$n,'100 Mb/s',array_fill(0,2,'RJ45 · 1 Gb/s'));
        $ajouter("WS-C2960-{$n}TC-L",'switch','Cisco',$n,'100 Mb/s',$combo);
    }
    $ajouter('WS-C2960+24TC-L','switch','Cisco',24,'100 Mb/s',$combo);
    $ajouter('WS-C2960+24PC-L','switch','Cisco',24,'100 Mb/s',$combo,24,15.4,370);
    $ajouter('WS-C2960+48TC-L','switch','Cisco',48,'100 Mb/s',$combo);
    $ajouter('WS-C2960+48PST-L','switch','Cisco',48,'100 Mb/s',$mixte,48,15.4,370);
    $ajouter('TL-SG108PE V5','switch','TP-Link',8,'1 Gb/s',[],4,30,64);
    $ajouter('WS-C3560-24PS-S','switch_l3','Cisco',24,'100 Mb/s',array_fill(0,2,'SFP · 1 Gb/s'),24,15.4,370);
    $ajouter('WS-C3560-48TS-S','switch_l3','Cisco',48,'100 Mb/s',array_fill(0,4,'SFP · 1 Gb/s'));
    foreach ([24=>370,48=>740] as $n=>$w) {
        foreach (['4G'=>'SFP · 1 Gb/s','4X'=>'SFP+ · 10 Gb/s'] as $suffixe=>$connecteur) {
            $montants=array_fill(0,4,$connecteur);
            $ajouter("C9200L-{$n}T-$suffixe",'switch_l3','Cisco',$n,'1 Gb/s',$montants);
            $ajouter("C9200L-{$n}P-$suffixe",'switch_l3','Cisco',$n,'1 Gb/s',$montants,$n,30,$w);
        }
    }
    return $gamme;
}

function entierPort(mixed $v,int $min,int $max): int {
    if ((!is_int($v) && !is_string($v)) || !preg_match('/^[0-9]{1,4}$/D',(string)$v)
        || (int)$v<$min || (int)$v>$max) fail('ports');
    return (int)$v;
}

function capacites(array $e): ?array {
    if (!empty($e['profil'])) return catalogue()[$e['profil']]??null;
    if (parametresMachine($e)) return null;
    return !empty($e['materiel']) ? json_decode($e['materiel'],true,512,JSON_THROW_ON_ERROR) : null;
}

function configurationMateriel(string $type, array $ancien): array {
    global $body;
    if (($ancien['type']??'')!==$type) $ancien=[];
    $marque=field('marque',60,false,$ancien);
    $modele=field('modele',80,false,$ancien);
    if (in_array($type,['serveur','routeur'],true)) return configurerMachine($type,$ancien,$marque,$modele);
    if (!in_array($type,['switch','switch_l3'],true)) return [$marque,$modele,null,null];
    $profil=field('profil',50,false,$ancien);
    if ($profil!=='') {
        $spec=catalogue()[$profil]??null;
        if (!$spec || $spec['type']!==$type) fail('profil');
        return [$spec['fabricant'],$profil,$profil,null];
    }
    // Une référence constructeur connue ne peut pas être déclarée avec des capacités différentes.
    $cle=strtoupper($modele);
    if (isset(catalogue()[$cle])) {
        $spec=catalogue()[$cle];
        if ($spec['type']!==$type) fail('profil');
        return [$spec['fabricant'],$cle,$cle,null];
    }
    if (!array_key_exists('ports',$body)) return [$marque,$modele,null,$ancien['materiel']??null];
    if ($body['ports']==='') return [$marque,$modele,null,null];
    $ports=entierPort($body['ports'],1,96);
    $debit=field('debit',20);
    if (!in_array($debit,['100 Mb/s','1 Gb/s','2,5 Gb/s','10 Gb/s'],true)) fail('ports');
    $max=match ((string)field('norme',12)) {
        'aucune'=>0,'poe'=>15.4,'plus'=>30,'bt60'=>60,'bt90'=>90,default=>fail('ports')
    };
    $poe=$max ? entierPort($body['poe']??0,1,$ports) : 0;
    $budget=$max ? entierPort($body['budget']??0,1,9000) : 0;
    $nb=entierPort($body['montants']??0,0,16);
    $media=field('media',40,false);
    if ($nb && !in_array($media,['SFP · 1 Gb/s','SFP+ · 10 Gb/s','RJ45 · 1 Gb/s','Combo RJ45 / SFP · 1 Gb/s'],true)) fail('ports');
    $liaisons=array_fill(0,$nb,$media);
    return [$marque,$modele,null,json_encode(compact('ports','debit','liaisons','poe','max','budget'),JSON_THROW_ON_ERROR)];
}

function affectations(int $id): array {
    return allRows("SELECT position_port,etat,destination,vlan,puissance FROM ports
        WHERE equipement_id=? AND (etat<>'libre' OR destination<>'' OR vlan IS NOT NULL OR puissance>0)
        ORDER BY position_port",[$id]);
}

function verifierAffectations(?array $spec,array $ports,bool $modification=false): void {
    $dixieme=0;
    foreach ($ports as $p) {
        $position=$p['position_port'];
        $montant=$position[0]==='U';
        $n=(int)substr($position,1);
        if (!$spec || $n<1 || $n>($montant?count($spec['liaisons']):$spec['ports'])) {
            fail($modification?'incompatible':'ports');
        }
        $watts=(int)round((float)$p['puissance']*10);
        $max=(!$montant && $n<=$spec['poe'] && $p['etat']==='occupe')?$spec['max']:0;
        if ($watts>(int)round($max*10)) fail($modification?'incompatible':'puissance');
        $dixieme+=$watts;
    }
    if ($spec && $dixieme>$spec['budget']*10) fail($modification?'incompatible':'budget');
}

function configurerPort(int $id,string $position,int $proprietaire): never {
    global $body;
    transaction(function () use ($id,$position,$proprietaire,$body) {
        verrouillerParc($proprietaire);
        $e=one('SELECT * FROM equipements WHERE id=? AND proprietaire_id=? FOR UPDATE',[$id,$proprietaire]);
        if (!$e) fail('missing',404);
        if ($e['archive_le']) fail('archived',409);
        $etat=field('etat',12);
        if (!in_array($etat,['libre','occupe','desactive'],true)) fail('ports');
        $destination=field('destination',90,false);
        if (voisinPort($id,$position,$proprietaire)!==null && ($etat!=='occupe' || $destination!=='')) fail('occupe',409);
        $vlan=$body['vlan']??'';
        $vlan=$vlan===''?null:entierPort($vlan,1,4094);
        $val=$body['puissance']??0;
        if ($val==='') $val=0;
        if (!is_scalar($val) || is_bool($val) || !preg_match('/^\d{1,3}([.,]\d)?$/D',(string)$val)) fail('puissance');
        $puissance=(float)str_replace(',','.',(string)$val);
        if ($etat==='libre') {$vlan=null;$destination='';}
        $ports=array_filter(affectations($id),fn($p)=>$p['position_port']!==$position);
        $ports[]=['position_port'=>$position,'etat'=>$etat,'puissance'=>$puissance];
        verifierAffectations(capacites($e),$ports);
        stmt("INSERT INTO ports(equipement_id,position_port,etat,destination,vlan,puissance)
            VALUES(?,?,?,?,?,?) ON DUPLICATE KEY UPDATE etat=VALUES(etat),destination=VALUES(destination),
            vlan=VALUES(vlan),puissance=VALUES(puissance)",[$id,$position,$etat,$destination,$vlan,$puissance]);
    });
    reply(['ok'=>true]);
}
