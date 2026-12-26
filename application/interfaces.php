<?php
declare(strict_types=1);

// Les commutateurs configurés utilisent la table ports. Pour les interfaces
// nommées librement, les indisponibilités restent dans la fiche de la machine.
function interfacesEnPanne(array $e): array {
    return parametresMachine($e)['hors_service']??[];
}

function conserverIndisponibilites(array $ancien,string $type,?string $profil,?string $materiel): ?string {
    $pannes=interfacesEnPanne($ancien);
    if (!$pannes) return $materiel;
    $fiche=compact('profil','materiel');
    if ($ancien['type']!==$type || capacites($fiche)) fail('retablir_interface',409);
    $options=parametresMachine($fiche)?:['famille'=>'libre'];
    $disponibles=interfacesMachine($options);
    if ($disponibles && array_diff($pannes,array_keys($disponibles))) fail('retablir_interface',409);
    $options['hors_service']=$pannes;
    return json_encode($options,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE);
}

function modifierDisponibilite(int $id,int $proprietaire): never {
    global $body;
    $port=strtoupper(field('interface',32));
    if (!preg_match('~^[A-Z0-9][A-Z0-9./:_-]{0,31}$~D',$port)) fail('interface');
    $panne=$body['hors_service']??null;
    if (!is_bool($panne)) fail('invalid');
    transaction(function() use ($id,$port,$panne,$proprietaire){
        verrouillerParc($proprietaire);
        $e=one('SELECT * FROM equipements WHERE id=? AND proprietaire_id=? FOR UPDATE',[$id,$proprietaire]);
        if (!$e) fail('missing',404);
        if ($e['archive_le']) fail('archived',409);
        if (capacites($e)) fail('ports');
        if (voisinPort($id,$port,$proprietaire)!==null) fail('occupe',409);
        $options=parametresMachine($e)?:['famille'=>'libre'];
        $interfaces=interfacesMachine($options);
        if ($interfaces && !isset($interfaces[$port])) fail('interface');
        $pannes=array_values(array_diff($options['hors_service']??[],[$port]));
        if ($panne) $pannes[]=$port;
        if (count($pannes)>128) fail('limite_interfaces');
        $options['hors_service']=$pannes;
        $valeur=!$pannes && $options['famille']==='libre'?null:json_encode($options,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE);
        stmt('UPDATE equipements SET materiel=? WHERE id=? AND proprietaire_id=?',[$valeur,$id,$proprietaire]);
    });
    reply(['ok'=>true]);
}

// Une requête pour les ports du parc, y compris les prises occupées à la main.
function etatsDuParc(int $proprietaire): array {
    $rows=allRows("SELECT p.equipement_id,p.position_port,p.etat,p.destination,p.vlan,p.puissance
                   FROM ports p JOIN equipements e ON e.id=p.equipement_id
                   WHERE e.proprietaire_id=? AND e.archive_le IS NULL AND p.etat<>'libre'",[$proprietaire]);
    $resultat=[];
    foreach ($rows as $port) $resultat[$port['equipement_id']][]=$port;
    return $resultat;
}
