<?php
declare(strict_types=1);

// Le rapport décrit les fiches actives. Aucune adresse du parc n’est interrogée.
function instantaneReseau(int $compte): array {
    return transaction(function() use ($compte) {
        $fiches=array_values(array_filter(fleet(),fn($e)=>!$e['archive_le']));
        $plans=allRows("SELECT e.code,d.pools FROM plans_dhcp d
          JOIN equipements e ON d.equipement_id=e.id AND e.proprietaire_id=d.proprietaire_id
          WHERE d.proprietaire_id=? AND e.archive_le IS NULL ORDER BY e.code",[$compte]);
        $pools=[];
        foreach ($plans as $plan) {
            foreach (json_decode($plan['pools'],true,512,JSON_THROW_ON_ERROR) as $p) {
                $pools[]=['code'=>$plan['code']]+$p;
            }
        }
        $incidents=allRows("SELECT i.equipement_id,i.ouvert_le FROM incidents i JOIN equipements e ON e.id=i.equipement_id
            WHERE e.proprietaire_id=? AND e.archive_le IS NULL AND i.resolu_le IS NULL ORDER BY i.ouvert_le",[$compte]);
        return ['compte'=>$compte,'date'=>time(),'fiches'=>$fiches,'liens'=>listeLiaisons($compte),
            'ports'=>etatsDuParc($compte),'pools'=>$pools,'incidents'=>$incidents];
    });
}

function dateRapport(int $instant): string {
    return (new DateTimeImmutable('@'.$instant))->setTimezone(new DateTimeZone('Africa/Casablanca'))->format('d/m/Y à H:i');
}

function notationReseau(string $ip,string $masque): string {
    if (!$masque) return $ip;
    if (str_contains($ip,':') || str_starts_with($masque,'/')) return $ip.$masque;
    return $ip.'/'.substr_count(decbin(ip2long($masque)),'1');
}

function prefixeDeclare(string $ip,string $masque): string {
    $bits=(int)explode('/',notationReseau($ip,$masque))[1];
    $octets=inet_pton($ip);
    for ($i=0;$i<strlen($octets);$i++) {
        $hote=min(8,max(0,8*($i+1)-$bits));
        $octets[$i]=chr(ord($octets[$i]) & (255<<$hote));
    }
    return inet_ntop($octets).'/'.$bits;
}

function analyserReseau(array $source): array {
    $fiches=$source['fiches'];
    $index=array_column($fiches,null,'id');
    $liens=array_values(array_filter($source['liens'],fn($l)=>isset($index[$l['source_id']],$index[$l['cible_id']])));
    $pools=$source['pools'];
    $incidents=array_column($source['incidents'],'ouvert_le','equipement_id');
    $constats=[];$relies=[];$prises=[];$switches=[];$inventaire=[];$services=[];
    $stats=['equipements'=>count($fiches),'liaisons'=>count($liens),'incidents'=>count($incidents),'pools'=>count($pools),
        'adresses'=>0,'masques'=>0,'hors_service'=>0,'libres'=>0,'connectes'=>0,'bloques'=>0,'relies'=>0];
    $ajout=function(int $niveau,string $cible,string $titre,string $suite,int $rang=1) use (&$constats) {
        $constats[]=compact('niveau','cible','titre','suite','rang');
    };
    foreach ($liens as $l) $relies[$l['source_id']]=$relies[$l['cible_id']]=true;
    $stats['relies']=count($relies);
    $noms=['switch'=>'Commutateur L2','switch_l3'=>'Commutateur L3','routeur'=>'Routeur','serveur'=>'Serveur',
        'wifi'=>'Point d’accès','pare-feu'=>'Pare-feu','pc'=>'PC','imprimante'=>'Imprimante','autre'=>'Autre'];
    $etats=['disponible'=>'Disponible','indisponible'=>'Indisponible','non_suivi'=>'Non surveillé',
        'a_verifier'=>'À vérifier','inconnu'=>'État inconnu'];
    $ipv4=[];$prefixes=[];
    foreach ($fiches as $e) {
        $id=$e['id'];$code=$e['code'];$ip=$e['ip']??'';$masque=$e['masque']??'';
        $type=$noms[$e['type']]??'Autre';
        $etat=$etats[$e['etat']]??'État inconnu';
        if ($ip!=='') $stats['adresses']++;
        if ($ip!=='' && $masque!=='') {
            $stats['masques']++;
            $prefixe=prefixeDeclare($ip,$masque);
            $prefixes[$prefixe][$type]=1+($prefixes[$prefixe][$type]??0);
        }
        if (isset($incidents[$id])) {
            $ajout(0,$code,'Incident ouvert depuis le '.dateRapport(strtotime($incidents[$id].' UTC')).'.',
                !empty($e['en_pause'])?'La simulation de panne est active. Reprenez le service de test, puis vérifiez le prochain contrôle.':
                'Vérifiez le service local et la sonde. Confirmez la reprise dans les prochains contrôles.',0);
        } elseif ($e['etat']==='inconnu' || $e['etat']==='a_verifier' || $e['etat']==='indisponible') {
            $ajout(1,$code,$e['etat']==='inconnu'?'Aucun contrôle récent du laboratoire.':'Échec du dernier contrôle du laboratoire.',
                'Consultez la sonde et la dernière mesure. Un échec isolé ne confirme pas une panne.');
        }
        if ($e['sonde']) {
            $mesures=$e['controles']??[];
            $ok=count(array_filter($mesures,fn($v)=>$v['resultat']));
            $services[]=[$code,$etat,$mesures?dateRapport(strtotime($mesures[0]['verifie_le'].' UTC')):'Aucun contrôle',
                $mesures?$ok.' sur '.count($mesures):'Sans mesure'];
        }
        foreach ($e['conflits']??[] as $champ) {
            if ($champ==='ip') $ajout(0,$code,'L’adresse '.$ip.' apparaît sur plusieurs fiches.',
                'Identifiez les fiches concernées et vérifiez leurs adresses avant de corriger l’inventaire.');
            if ($champ==='serie') $ajout(1,$code,'Numéro de série présent sur plusieurs fiches.',
                'Comparez les étiquettes physiques et corrigez la référence de chaque fiche.');
        }
        if ($ip==='') {
            $ajout(2,$code,'Adresse IP non renseignée.','Si cet appareil dispose d’une adresse de gestion, ajoutez-la avec son masque.');
        } elseif ($masque==='') {
            $ajout(2,$code,'Masque manquant pour '.$ip.'.','Précisez le préfixe pour vérifier le sous-réseau.');
        }
        if (filter_var($ip,FILTER_VALIDATE_IP,FILTER_FLAG_IPV4)) {
            $n=ip2long($ip);$ipv4[]=[$n,$code,$ip];
            if (str_contains($masque,'.')) {
                [$base,$haut]=bornesDHCP(['passerelle'=>$ip,'masque'=>$masque]);
                if ($haut-$base>1 && ($n===$base || $n===$haut))
                    $ajout(1,$code,notationReseau($ip,$masque).' correspond à l’adresse '.($n===$base?'du réseau.':'de diffusion.'),
                        'Vérifiez le masque et choisissez une adresse d’hôte si cette IP représente une interface.');
            }
        }
        if (count($fiches)>1 && !isset($relies[$id])) {
            $ajout(2,$code,'Aucune liaison enregistrée.','Si une liaison existe, identifiez les deux interfaces dans le plan de câblage.');
        }
        $pannes=$e['hors_service']??[];
        if ($s=$e['capacites']??null) {
            $total=$s['ports']+count($s['liaisons']);$occupes=0;$inactifs=0;$watts=0;
            foreach ($source['ports'][$id]??[] as $p) {
                $prises[$id][$p['position_port']]=$p;
                if ($p['etat']==='desactive') {$inactifs++;$pannes[]=$p['position_port'];}
                if ($p['etat']==='occupe') {$occupes++;$watts+=(float)$p['puissance'];}
            }
            $libres=$total-$occupes-$inactifs;
            $stats['libres']+=$libres;$stats['connectes']+=$occupes;$stats['bloques']+=$inactifs;
            $budget=(float)$s['budget'];
            $poe=$budget?str_replace('.',',',(string)round($watts,1)).' / '.$budget.' W':'Sans PoE';
            $switches[]=[$code,(string)$libres,(string)$occupes,(string)$inactifs,$poe];
            if (!$libres && $total) $ajout(1,$code,'Aucun port libre sur les '.$total.' ports déclarés.',
                'Confirmez les affectations avant de prévoir une extension.');
            if ($budget && round($watts,1)>=$budget) $ajout(1,$code,'Budget PoE utilisé en totalité ('.$poe.').',
                'Vérifiez les puissances déclarées avant d’ajouter un appareil alimenté.');
        }
        $stats['hors_service']+=count($pannes);
        foreach (array_chunk($pannes,6) as $groupe) {
            $ajout(1,$code,(count($groupe)>1?'Interfaces déclarées hors service · ':'Interface déclarée hors service · ').implode(', ',$groupe),
                'Vérifiez le câble et la prise. Après réparation, remettez l’interface à l’état libre.',0);
        }
        $inventaire[]=[$code,$type,$e['salle'],$ip!==''?notationReseau($ip,$masque):'Non renseignée',$etat];
    }
    $cables=[];
    foreach ($liens as $l) {
        $g=$l['source_id'];$d=$l['cible_id'];$x=$l['port_source'];$y=$l['port_cible'];
        $a=$prises[$g][$x]['vlan']??null;$b=$prises[$d][$y]['vlan']??null;
        $cables[]=[$index[$g]['code'],$x,$index[$d]['code'],$y,($a?:'—').' / '.($b?:'—')];
        if ($a && $b && $a!=$b) {
            $ajout(1,$index[$g]['code'].' / '.$index[$d]['code'],'Les ports '.$x.' (VLAN '.$a.') et '.$y.' (VLAN '.$b.') ont des VLAN différents.',
                'Confirmez le mode et les VLAN des deux ports. Une différence peut être intentionnelle.');
        }
    }
    $plages=[];
    foreach ($pools as $p) {
        $a=ip2long($p['debut']);$b=ip2long($p['fin']);
        $plages[]=[$p['code'],$p['pool'],$p['debut'].' - '.$p['fin'],(string)($b-$a+1),$p['bail'].' j'];
        foreach ($ipv4 as [$n,$code,$ip]) {
            if ($n>=$a && $n<=$b) $ajout(1,$code,$ip.' figure dans la plage du pool '.$p['pool'].' sur '.$p['code'].'.',
                'Vérifiez si cette IP vient du DHCP. Si elle est statique sur ce réseau, prévoyez une exclusion.',2);
        }
    }
    usort($constats,fn($a,$b)=>$a['niveau']<=>$b['niveau'] ?: $a['rang']<=>$b['rang'] ?: strnatcasecmp($a['cible'],$b['cible']));
    $priorites=[0,0,0];
    foreach ($constats as $c) $priorites[$c['niveau']]++;
    $reseaux=[];
    ksort($prefixes,SORT_NATURAL);
    foreach ($prefixes as $prefixe=>$profil) {
        $detail=[];
        foreach ($profil as $type=>$quantite) $detail[]=$type.' ('.$quantite.')';
        $reseaux[]=[$prefixe,(string)array_sum($profil),implode(', ',$detail)];
    }
    return compact('stats','reseaux','priorites','constats','inventaire','services','switches','cables','plages')
        +['date'=>$source['date'],'compte'=>$source['compte']];
}
