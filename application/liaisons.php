<?php
declare(strict_types=1);

// L'ordre des verrous est identique pour les changements d'inventaire et de câblage.
function verrouillerParc(int $proprietaire): void {
    if (!one('SELECT id FROM utilisateurs WHERE id=? AND actif=1 FOR UPDATE',[$proprietaire])) fail('session',401);
}

function cleAdresse(?string $ip): ?string {
    if (!$ip) return null;
    $binaire=inet_pton($ip);
    if ($binaire===false) return null;
    if (strlen($binaire)===16 && substr($binaire,0,12)===str_repeat("\0",10)."\xff\xff") {
        $binaire=substr($binaire,12);
    }
    return bin2hex($binaire);
}

function verifierIdentite(int $proprietaire,int $id,?string $ip,string $serie): void {
    $cle=cleAdresse($ip);
    if (!$cle && $serie==='') return;
    $autres=allRows('SELECT ip,serie FROM equipements WHERE proprietaire_id=? AND id<>? AND archive_le IS NULL',[$proprietaire,$id]);
    foreach ($autres as $autre) {
        if ($cle && $cle===cleAdresse($autre['ip'])) fail('ip_dupliquee',409);
        if ($serie!=='' && mb_strtoupper($serie)===mb_strtoupper(trim($autre['serie']))) fail('serie_dupliquee',409);
    }
}

function marquerConflits(array &$fiches): void {
    $index=[];
    foreach ($fiches as $i=>$fiche) {
        $fiches[$i]['conflits']=[];
        if ($fiche['archive_le']) continue;
        foreach (['ip'=>cleAdresse($fiche['ip']),'serie'=>mb_strtoupper(trim($fiche['serie']))] as $champ=>$valeur) {
            if ($valeur===null || $valeur==='') continue;
            $index[$champ][$valeur][]=$i;
        }
    }
    foreach ($index as $champ=>$groupes) foreach ($groupes as $groupe) {
        if (count($groupe)<2) continue;
        foreach ($groupe as $i) $fiches[$i]['conflits'][]=$champ;
    }
}

function listeLiaisons(int $proprietaire,?int $id=null): array {
    $sql='SELECT l.id,l.source_id,l.port_source,l.cible_id,l.port_cible,l.cree_le,
          a.code AS source,b.code AS cible
          FROM liaisons l JOIN equipements a ON a.id=l.source_id JOIN equipements b ON b.id=l.cible_id
          WHERE a.proprietaire_id=? AND b.proprietaire_id=?';
    $params=[$proprietaire,$proprietaire];
    if ($id!==null) {
        $sql.=' AND (l.source_id=? OR l.cible_id=?)';
        array_push($params,$id,$id);
    }
    return allRows($sql.' ORDER BY l.id DESC',$params);
}

function voisinsEquipement(int $id,int $proprietaire): array {
    $voisins=[];
    foreach (listeLiaisons($proprietaire,$id) as $l) {
        if ($id===(int)$l['source_id']) $voisins[$l['port_source']]=$l['cible'].' · '.$l['port_cible'];
        else $voisins[$l['port_cible']]=$l['source'].' · '.$l['port_source'];
    }
    return $voisins;
}

function voisinPort(int $id,string $port,int $proprietaire): ?string {
    return voisinsEquipement($id,$proprietaire)[$port]??null;
}

function reserverInterface(array $e,string $port,int $proprietaire): void {
    $id=(int)$e['id'];
    if (!preg_match('~^[A-Z0-9][A-Z0-9./:_-]{0,31}$~D',$port)) fail('interface');
    if (in_array($port,interfacesEnPanne($e),true)) fail('indisponible',409);
    if (voisinPort($id,$port,$proprietaire)!==null) fail('occupe',409);
    $spec=capacites($e);
    if (!$spec) {
        $interfaces=interfacesMachine(parametresMachine($e));
        if ($interfaces && !isset($interfaces[$port])) fail('interface');
        return;
    }
    if (!preg_match('/^[PU][1-9][0-9]?$/D',$port)) fail('interface');
    verifierAffectations($spec,[['position_port'=>$port,'puissance'=>0,'etat'=>'occupe']]);
    if (one("SELECT 1 FROM ports WHERE equipement_id=? AND position_port=? AND etat<>'libre'",[$id,$port])) fail('occupe',409);
    stmt("INSERT INTO ports(equipement_id,position_port,etat) VALUES(?,?,'occupe')
          ON DUPLICATE KEY UPDATE etat='occupe',destination='',vlan=NULL,puissance=0",[$id,$port]);
}

function ajouterLiaison(int $proprietaire): never {
    global $body;
    $a=filter_var($body['source_id']??null,FILTER_VALIDATE_INT);
    $b=filter_var($body['cible_id']??null,FILTER_VALIDATE_INT);
    if (!$a || !$b || $a===$b || $a<1 || $b<1) fail('extremites');
    $pa=strtoupper(field('port_source',32));
    $pb=strtoupper(field('port_cible',32));
    $id=transaction(function() use ($a,$b,$pa,$pb,$proprietaire){
        verrouillerParc($proprietaire);
        $fiches=allRows('SELECT * FROM equipements WHERE id IN (?,?) AND proprietaire_id=? AND archive_le IS NULL ORDER BY id FOR UPDATE',[$a,$b,$proprietaire]);
        if (count($fiches)!==2) fail('missing',404);
        $parId=array_column($fiches,null,'id');
        $serieA=$parId[$a]['type']==='routeur' && preg_match('~^(SE|SERIAL)[0-9]~D',$pa);
        $serieB=$parId[$b]['type']==='routeur' && preg_match('~^(SE|SERIAL)[0-9]~D',$pb);
        if ($serieA!==$serieB) fail('support');
        reserverInterface($parId[$a],$pa,$proprietaire);
        reserverInterface($parId[$b],$pb,$proprietaire);
        stmt('INSERT INTO liaisons(source_id,port_source,cible_id,port_cible,cree_le) VALUES(?,?,?,?,UTC_TIMESTAMP())',[$a,$pa,$b,$pb]);
        return (int)db()->lastInsertId();
    });
    reply(['id'=>$id],201);
}

function libererLiaison(array $liaison): void {
    foreach (['source','cible'] as $cote) {
        stmt("UPDATE ports SET etat='libre',destination='',vlan=NULL,puissance=0
              WHERE equipement_id=? AND position_port=?",[$liaison[$cote.'_id'],$liaison['port_'.$cote]]);
    }
    stmt('DELETE FROM liaisons WHERE id=?',[$liaison['id']]);
}

function retirerLiaison(int $proprietaire,int $id): never {
    transaction(function() use ($proprietaire,$id){
        verrouillerParc($proprietaire);
        $liens=array_column(listeLiaisons($proprietaire),null,'id');
        if (!isset($liens[$id])) fail('missing',404);
        libererLiaison($liens[$id]);
    });
    reply(['ok'=>true]);
}

function supprimerEquipement(int $proprietaire,int $id): never {
    transaction(function() use ($proprietaire,$id){
        verrouillerParc($proprietaire);
        $e=one('SELECT code FROM equipements WHERE id=? AND proprietaire_id=? FOR UPDATE',[$id,$proprietaire]);
        if (!$e) fail('missing',404);
        if (strtoupper(field('confirmation',40))!==$e['code']) fail('confirmer_code');
        foreach (listeLiaisons($proprietaire,$id) as $l) libererLiaison($l);
        foreach (['ports','interventions','incidents','controles'] as $table) {
            stmt("DELETE FROM $table WHERE equipement_id=?",[$id]);
        }
        stmt('DELETE FROM equipements WHERE id=? AND proprietaire_id=?',[$id,$proprietaire]);
    });
    reply(['ok'=>true]);
}
