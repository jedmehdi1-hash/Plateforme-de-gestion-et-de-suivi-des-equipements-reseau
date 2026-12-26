<?php
declare(strict_types=1);

// Les plans enregistrés sont des paramètres de génération, sans connexion au matériel.
function lirePoolDHCP(): array {
    global $body;
    $pool=field('pool',31);
    if (!preg_match('/^[A-Za-z][A-Za-z0-9_-]{0,30}$/D',$pool)) fail('nom_dhcp');
    $passerelle=field('passerelle',15);
    $debut=field('debut',15);
    $fin=field('fin',15);
    $dns=field('dns',15,false);
    foreach ([$passerelle,$debut,$fin,...($dns===''?[]:[$dns])] as $ip) {
        if (!filter_var($ip,FILTER_VALIDATE_IP,FILTER_FLAG_IPV4) ||
            (int)$ip===0 || (int)$ip===127 || (int)$ip>=224) fail('adresse_dhcp');
    }
    $masque=masqueReseau($passerelle,field('masque',15));
    $bail=$body['bail']??null;
    if ((!is_int($bail)&&!is_string($bail)) || !preg_match('/^[1-9][0-9]{0,2}$/D',(string)$bail) || (int)$bail>365)
        fail('bail_dhcp');
    $bail=(int)$bail;
    $ip=ip2long($passerelle);
    [$base,$haut]=bornesDHCP(compact('passerelle','masque'));
    $a=ip2long($debut);$b=ip2long($fin);
    if ($ip<=$base || $ip>=$haut || $a>$b || $a<=$base || $b>=$haut) fail('plage_dhcp');
    if ($ip>=$a && $ip<=$b) fail('reserve_dhcp');
    if ($dns!=='') {
        $serveur=ip2long($dns);
        if ($serveur===$base || $serveur===$haut || ($serveur>=$a && $serveur<=$b)) fail('reserve_dhcp');
    }
    return compact('pool','passerelle','masque','debut','fin','dns','bail');
}

function bornesDHCP(array $p): array {
    $masque=ip2long($p['masque']);
    $base=ip2long($p['passerelle']) & $masque;
    return [$base,$base+(4294967295-$masque)];
}

function controlerPoolDHCP(array $nouveau,array $pools,?int $id): void {
    [$debut,$fin]=bornesDHCP($nouveau);
    foreach ($pools as $p) {
        if ($p['id']===$id) continue;
        if (strcasecmp($nouveau['pool'],$p['pool'])===0) fail('doublon_dhcp',409);
        [$a,$b]=bornesDHCP($p);
        // IOS gère les exclusions globalement. Deux réseaux du même plan doivent être disjoints.
        if ($debut<=$b && $a<=$fin) fail('conflit_dhcp',409);
        foreach ([[$p,$nouveau],[$nouveau,$p]] as [$source,$cible]) {
            if ($source['dns']==='') continue;
            $ip=ip2long($source['dns']);
            if ($ip>=ip2long($cible['debut']) && $ip<=ip2long($cible['fin'])) fail('reserve_dhcp',409);
        }
    }
}

function gererPoolsDHCP(int $proprietaire,string $methode,?int $id): never {
    global $body;
    if (!in_array($methode,$id===null?['GET','POST']:['PATCH','DELETE'],true)) fail('invalid',405);
    $cible=$_GET['equipement_id']??'0';
    if (!is_string($cible) || !preg_match('/^(0|[1-9][0-9]{0,9})$/D',$cible)) fail('invalid');
    $machine=$cible==='0'?null:(int)$cible;
    $ecriture=$methode!=='GET';
    $revision=$body['revision']??null;
    if ($ecriture && (!is_int($revision)||$revision<0)) fail('invalid');
    $nouveau=in_array($methode,['POST','PATCH'],true)?lirePoolDHCP():null;
    $resultat=transaction(function() use ($proprietaire,$machine,$ecriture,$revision,$id,$nouveau){
        if ($ecriture) verrouillerParc($proprietaire);
        if ($machine!==null) {
            $e=one('SELECT type,archive_le FROM equipements WHERE id=? AND proprietaire_id=?'.($ecriture?' FOR UPDATE':''),[$machine,$proprietaire]);
            if (!$e) fail('missing',404);
            if ($e['archive_le']) fail('archived',409);
            if (!in_array($e['type'],['routeur','switch_l3'],true)) fail('materiel_dhcp');
        }
        // Un seul plan manuel (cible NULL) par compte grâce au verrou sur le propriétaire.
        $plan=one('SELECT id,revision,pools FROM plans_dhcp WHERE proprietaire_id=? AND equipement_id <=> ?'.($ecriture?' FOR UPDATE':''),[$proprietaire,$machine]);
        $pools=$plan?json_decode($plan['pools'],true,512,JSON_THROW_ON_ERROR):[];
        $version=(int)($plan['revision']??0);
        if (!$ecriture) return ['revision'=>$version,'pools'=>$pools];
        if ($revision!==$version) fail('revision_dhcp',409);
        $position=$id===null?count($pools):array_search($id,array_column($pools,'id'),true);
        if ($position===false) fail('missing',404);
        $version++;
        if ($nouveau) {
            controlerPoolDHCP($nouveau,$pools,$id);
            $pools[$position]=['id'=>$id??$version]+$nouveau;
        } else array_splice($pools,$position,1);
        $json=json_encode($pools,JSON_THROW_ON_ERROR);
        if ($plan) {
            stmt('UPDATE plans_dhcp SET revision=?,pools=? WHERE id=? AND proprietaire_id=?',[$version,$json,$plan['id'],$proprietaire]);
        } else {
            stmt('INSERT INTO plans_dhcp(proprietaire_id,equipement_id,revision,pools) VALUES(?,?,?,?)',[$proprietaire,$machine,$version,$json]);
        }
        return ['revision'=>$version,'pools'=>$pools];
    });
    reply($resultat,$methode==='POST'?201:200);
}
