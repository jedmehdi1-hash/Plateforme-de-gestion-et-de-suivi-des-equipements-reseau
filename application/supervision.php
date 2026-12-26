<?php
declare(strict_types=1);
require_once __DIR__.'/base_de_donnees.php';

function lastChecks(int $id, int $n=30): array {
    return allRows("SELECT verifie_le,resultat,duree_ms FROM controles WHERE equipement_id=? ORDER BY verifie_le DESC,id DESC LIMIT $n",[$id]);
}
function stateOf(array $checks, bool $incident, int $now): string {
    if (!$checks || $now - strtotime($checks[0]['verifie_le']) > 30) return 'inconnu';
    if ($checks[0]['resultat']) return 'disponible';
    return $incident ? 'indisponible' : 'a_verifier';
}
function recordCheck(int $id,bool $ok,int $duration,int $time): void {
    transaction(function() use($id,$ok,$duration,$time){
        $device=one("SELECT id FROM equipements WHERE id=? AND sonde='laboratoire' AND archive_le IS NULL FOR UPDATE",[$id]);
        if (!$device) return;
        $last=lastChecks($id,1)[0]??null;
        if ($last && $time-strtotime($last['verifie_le'])<9) return;
        $date=gmdate('Y-m-d H:i:s',$time);
        stmt('INSERT INTO controles(equipement_id,verifie_le,resultat,duree_ms) VALUES(?,?,?,?)',[$id,$date,(int)$ok,$duration]);
        if ($ok) {
            stmt('UPDATE incidents SET resolu_le=? WHERE encore_ouvert=?',[$date,$id]);
        } elseif ($last && !$last['resultat'] && $time-strtotime($last['verifie_le'])<=30 && !one('SELECT id FROM incidents WHERE encore_ouvert=?',[$id])) {
            stmt('INSERT INTO incidents(equipement_id,ouvert_le) VALUES(?,?)',[$id,$date]);
        }
    });
}
function sample(): void {
    $sql="SELECT e.id,e.en_pause FROM equipements e JOIN utilisateurs u ON e.proprietaire_id=u.id
          WHERE u.actif=1 AND e.sonde='laboratoire' AND e.archive_le IS NULL";
    $labs=allRows($sql);
    $mesures=[];
    foreach ($labs as $lab) {
        $id=(int)$lab['id'];
        $dernier=lastChecks($id,1)[0]??null;
        if ($dernier && time()-strtotime($dernier['verifie_le'])<10) continue;
        $pause=(int)$lab['en_pause'];
        if (!isset($mesures[$pause])) {
            $ch=curl_init(LAB);
            curl_setopt_array($ch,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_TIMEOUT_MS=>2000,
                CURLOPT_CONNECTTIMEOUT_MS=>1800,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_PROXY=>'',
                CURLOPT_HTTPHEADER=>['X-ParcNet-Simulation: '.$pause]]);
            $debut=hrtime(true);
            $ok=curl_exec($ch)!==false && curl_getinfo($ch,CURLINFO_RESPONSE_CODE)===200;
            $mesures[$pause]=[$ok,(int)ceil((hrtime(true)-$debut)/1e6)];
        }
        [$ok,$ms]=$mesures[$pause];
        recordCheck($id,$ok,$ms,time());
    }
}
