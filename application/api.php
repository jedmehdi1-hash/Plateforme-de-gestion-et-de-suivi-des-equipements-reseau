<?php
declare(strict_types=1);
require_once __DIR__.'/adressage.php';
require_once __DIR__.'/liaisons.php';
require_once __DIR__.'/interfaces.php';
require_once __DIR__.'/dhcp.php';
function fleet(?int $id=null): array {
    global $me;
    $cle=$me['id'];
    $rows=allRows('SELECT * FROM equipements WHERE proprietaire_id=?'.($id?' AND id=?':'').
        ' ORDER BY archive_le IS NOT NULL,sonde IS NULL,code',$id?[$cle,$id]:[$cle]);
    if (!$id) marquerConflits($rows);
    foreach ($rows as &$row) {
        $row['capacites']=capacites($row);
        if (in_array($row['type'],['routeur','serveur'],true)) {
            $machine=parametresMachine($row);
            $row['machine']=$machine+['interfaces'=>interfacesMachine($machine)];
        }
        $row['hors_service']=interfacesEnPanne($row);
        unset($row['materiel'],$row['proprietaire_id']);
        if ($id) {
            $row['ports']=affectations($id);
            $voisins=voisinsEquipement($id,$cle);
            foreach ($row['ports'] as &$p) {
                $voisin=$voisins[$p['position_port']]??null;
                if ($voisin!==null) { $p['destination']=$voisin; $p['relie']=true; }
            }
            unset($p);
        }
        if ($row['archive_le']) $row['etat']='archive';
        elseif (!$row['sonde']) $row['etat']='non_suivi';
        else {
            $row['controles']=lastChecks((int)$row['id']);
            $row['incident']=one('SELECT id,ouvert_le FROM incidents WHERE encore_ouvert=?',[$row['id']]);
            $row['etat']=stateOf($row['controles'],(bool)$row['incident'],time());
        }
    }
    return $rows;
}
function incidents(?int $id=null): array {
    global $me;
    $conditions=['e.proprietaire_id=?'];$params=[$me['id']];
    if ($id) {$conditions[]='i.equipement_id=?';$params[]=$id;}
    if (($_GET['etat']??'')==='ouvert') $conditions[]='i.resolu_le IS NULL';
    $where=$conditions?' WHERE '.implode(' AND ',$conditions):'';
    return allRows('SELECT i.id,i.equipement_id,i.ouvert_le,i.resolu_le,e.code,e.salle FROM incidents i JOIN equipements e ON e.id=i.equipement_id'.$where.' ORDER BY i.id DESC',$params);
}
function actions(?int $id=null): array {
    global $me;
    return allRows('SELECT a.id,a.equipement_id,a.effectuee_le,a.diagnostic,a.action_realisee,e.code,u.nom AS auteur
     FROM interventions a JOIN equipements e ON e.id=a.equipement_id JOIN utilisateurs u ON u.id=a.auteur_id'.
     ' WHERE e.proprietaire_id=?'.($id?' AND a.equipement_id=?':'').' ORDER BY a.id DESC',$id?[$me['id'],$id]:[$me['id']]);
}
function deviceValues(array $old=[]): array {
    $code=strtoupper(field('code',40,true,$old));$ip=field('ip',45,false,$old);$type=field('type',12,true,$old);
    if (!preg_match('/^[A-Z0-9][A-Z0-9._-]{0,39}$/D',$code)) fail('code');
    if ($ip!=='' && !filter_var($ip,FILTER_VALIDATE_IP)) fail('ip');
    // Un PATCH partiel préserve le masque si la famille d’adresse reste la même.
    $precedente=$old['ip']??'';
    $conserver=$ip!=='' && (str_contains($ip,':')===str_contains($precedente,':'));
    $masque=masqueReseau($ip,field('masque',15,false,$conserver ? $old : []));
    if (!in_array($type,['switch','switch_l3','routeur','wifi','pare-feu','autre','pc','serveur','imprimante'],true)) fail('invalid');
    [$marque,$modele,$profil,$materiel]=configurationMateriel($type,$old);
    $materiel=conserverIndisponibilites($old,$type,$profil,$materiel);
    $serie=field('serie',80,false,$old);
    global $proprietaire;
    verifierIdentite($proprietaire,(int)($old['id']??0),$ip,$serie);
    if ($old) {
        if (in_array($old['type'],['routeur','switch_l3'],true) && !in_array($type,['routeur','switch_l3'],true)
            && one("SELECT id FROM plans_dhcp WHERE proprietaire_id=? AND equipement_id=? AND pools<>'[]'",[$proprietaire,$old['id']]))
            fail('type_dhcp',409);
        verifierChangementMachine($old,compact('materiel'),$proprietaire);
        if ((bool)capacites($old)!==(bool)capacites(compact('profil','materiel')) && listeLiaisons($proprietaire,(int)$old['id'])) fail('deconnecter',409);
        verifierAffectations(capacites(compact('profil','materiel')),affectations((int)$old['id']),true);
        if ($old['sonde'] && !in_array($type,['switch','switch_l3'],true)) fail('profil');
    }
    return [$code,$type,$marque,$modele,$serie,$ip ?: null,$masque,field('salle',80,true,$old),$profil,$materiel];
}
$proprietaire=(int)$me['id'];
if ($route==='GET /api/rapport-reseau.pdf') {
    require_once __DIR__.'/rapport_reseau.php';
    telechargerRapport($proprietaire);
}
if (preg_match('#^/api/pools-dhcp(?:/([1-9][0-9]*))?$#D',$path,$m))
    gererPoolsDHCP($proprietaire,$verb,isset($m[1])?(int)$m[1]:null);
if ($verb==='PATCH' && preg_match('#^/api/equipements/([1-9][0-9]*)/interfaces$#D',$path,$m)) modifierDisponibilite((int)$m[1],$proprietaire);
if ($route==='GET /api/liaisons') reply(listeLiaisons($proprietaire));
if ($route==='POST /api/liaisons') ajouterLiaison($proprietaire);
if ($verb==='DELETE' && preg_match('#^/api/liaisons/([1-9][0-9]*)$#D',$path,$m)) retirerLiaison($proprietaire,(int)$m[1]);
if ($route==='GET /api/catalogue') reply(($_GET['machines']??'')==='1'?catalogueMachines():catalogue());
if ($route==='GET /api/tableau-de-bord') {
    $list=fleet();$active=array_filter($list,fn($e)=>!$e['archive_le']);
    $monitored=array_values(array_filter($active,fn($e)=>$e['sonde']));
    $last=$monitored[0]['controles'][0]['verifie_le']??null;
    reply(['equipements_non_archives'=>count($active),'services_surveilles'=>count($monitored),
      'incidents_ouverts'=>(int)one('SELECT COUNT(*) AS n FROM incidents i JOIN equipements e ON e.id=i.equipement_id WHERE e.proprietaire_id=? AND i.resolu_le IS NULL',[$proprietaire])['n'],
      'dernier_controle'=>$last?gmdate('c',strtotime($last)):null,
      'etats_ports'=>etatsDuParc($proprietaire),'equipements'=>$list,'liaisons'=>listeLiaisons($proprietaire),'pause'=>(bool)($monitored[0]['en_pause']??false),'serveur'=>time()]);
}
if ($route==='GET /api/equipements') {
    $list=fleet();
    if (isset($_GET['type'])) $list=array_values(array_filter($list,fn($e)=>$e['type']===$_GET['type']));
    reply($list);
}
if ($route==='POST /api/equipements') {
    $id=transaction(function() use ($proprietaire) {
        verrouillerParc($proprietaire);
        stmt('INSERT INTO equipements(proprietaire_id,code,type,marque,modele,serie,ip,masque,salle,profil,materiel)
        VALUES(?,?,?,?,?,?,?,?,?,?,?)',[$proprietaire,...deviceValues()]);
        return (int)db()->lastInsertId();
    });
    reply(['id'=>$id],201);
}
if ($verb==='PATCH' && preg_match('#^/api/equipements/([1-9][0-9]*)/ports/([PU][1-9][0-9]?)$#D',$path,$port))
    configurerPort((int)$port[1],$port[2],$proprietaire);
if (preg_match('#^/api/equipements/([1-9][0-9]*)$#D',$path,$match)) {
    $id=(int)$match[1];
    if ($verb==='DELETE') supprimerEquipement($proprietaire,$id);
    if ($verb==='GET') {
        $e=fleet($id)[0]??null;if (!$e) fail('missing',404);
        reply($e+['incidents'=>incidents($id),'interventions'=>actions($id)]);
    }
    if ($verb==='PATCH') {
        transaction(function() use ($body,$id,$proprietaire){
            verrouillerParc($proprietaire);
            $e=one('SELECT * FROM equipements WHERE id=? AND proprietaire_id=? FOR UPDATE',[$id,$proprietaire]);
            if (!$e) fail('missing',404);
            if (array_key_exists('archive',$body)) {
                if (!is_bool($body['archive'])) fail('invalid');
                if ($body['archive'] && listeLiaisons($proprietaire,$id)) fail('deconnecter',409);
                if (!$body['archive']) verifierIdentite($proprietaire,$id,$e['ip'],$e['serie']);
                if ($body['archive'] && one('SELECT id FROM incidents WHERE encore_ouvert=?',[$id])) fail('open',409);
                stmt('UPDATE equipements SET archive_le=? WHERE id=? AND proprietaire_id=?',[$body['archive']?gmdate('Y-m-d H:i:s'):null,$id,$proprietaire]);
            } else {
                if ($e['archive_le']) fail('archived',409);
                stmt('UPDATE equipements SET code=?,type=?,marque=?,modele=?,serie=?,ip=?,masque=?,salle=?,profil=?,materiel=? WHERE id=? AND proprietaire_id=?',[...deviceValues($e),$id,$proprietaire]);
            }
        });
        reply(['id'=>$id]);
    }
}
if ($route==='GET /api/incidents') reply(incidents());
if ($route==='GET /api/interventions') reply(actions());
if ($route==='POST /api/interventions') {
    $id=filter_var($body['equipement_id']??null,FILTER_VALIDATE_INT);
    if (!$id || $id<1) fail('invalid');
    $diag=field('diagnostic',500);$action=field('action_realisee',500);
    transaction(function() use ($id,$me,$diag,$action){
        if (!one('SELECT id FROM equipements WHERE id=? AND proprietaire_id=? AND archive_le IS NULL FOR UPDATE',[$id,$me['id']])) fail('archived',409);
        stmt('INSERT INTO interventions(equipement_id,auteur_id,effectuee_le,diagnostic,action_realisee) VALUES(?,?,UTC_TIMESTAMP(),?,?)',[$id,$me['id'],$diag,$action]);
    });
    reply(['ok'=>true],201);
}
if ($route==='POST /api/laboratoire') {
    if (($body['creer']??false)===true) {
        $id=transaction(function() use ($proprietaire) {
            one('SELECT id FROM utilisateurs WHERE id=? FOR UPDATE',[$proprietaire]);
            if (one('SELECT id FROM equipements WHERE proprietaire_id=? AND sonde IS NOT NULL',[$proprietaire]))
                fail('laboratoire',409);
            $n=1;
            do {
                $code=sprintf('SW-LAB-%02d',$n++);
            } while (one('SELECT id FROM equipements WHERE proprietaire_id=? AND code=?',[$proprietaire,$code]));
            stmt("INSERT INTO equipements(proprietaire_id,code,type,salle,sonde,marque,modele,profil)
                VALUES(?,?,'switch','Laboratoire','laboratoire','Cisco','WS-C2960+24PC-L','WS-C2960+24PC-L')",
                [$proprietaire,$code]);
            return (int)db()->lastInsertId();
        });
        reply(['id'=>$id],201);
    }
    if (!is_bool($body['pause']??null)) fail('invalid');
    $lab=one("SELECT id FROM equipements WHERE proprietaire_id=? AND sonde='laboratoire' AND archive_le IS NULL",[$proprietaire]);
    if (!$lab) fail('missing',404);
    stmt("UPDATE equipements SET en_pause=? WHERE id=? AND proprietaire_id=?",[(int)$body['pause'],$lab['id'],$proprietaire]);
    reply(['pause'=>$body['pause']]);
}
if ($route==='GET /api/utilisateurs') {
    admin();reply(allRows("SELECT id,nom,email,role,actif FROM utilisateurs WHERE mot_de_passe_hash<>'' ORDER BY id"));
}
if ($route==='POST /api/utilisateurs') {
    admin();
    $role=field('role',15);
    if (!in_array($role, ['admin','technicien'], true)) fail('invalid');
    reply(['id'=>ajouterUtilisateur(informationsCompte(false), $role)],201);
}
if ($verb==='PATCH' && preg_match('#^/api/utilisateurs/([1-9][0-9]*)$#D',$path,$match)) {
    admin();$id=(int)$match[1];
    if (!is_bool($body['actif']??null) || $id===$me['id']) fail('invalid');
    if(!stmt("UPDATE utilisateurs SET actif=?,revision=revision+1 WHERE id=? AND mot_de_passe_hash<>''",[(int)$body['actif'],$id])->rowCount()) fail('missing',404);
    reply(['ok'=>true]);
}
fail('missing',404);
