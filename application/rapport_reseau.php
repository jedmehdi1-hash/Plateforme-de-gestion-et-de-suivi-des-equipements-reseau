<?php
declare(strict_types=1);
require_once __DIR__.'/analyse_reseau.php';
require_once __DIR__.'/document_reseau.php';

function rapportReseau(array $r): string {
    $pdf=new DocumentReseau(dateRapport($r['date']),$r['compte']);
    $pdf->page($r['compte']?'Synthèse du parc':'Exemple fictif');
    $s=$r['stats'];$n=$s['equipements'];$p=$r['priorites'];
    $bleu=DocumentReseau::BLEU;$vert=DocumentReseau::VERT;$gris=DocumentReseau::GRIS;
    $niveaux=['Prioritaire','À vérifier','À compléter'];
    $couleurs=['A02F2A','925200','335885'];$fonds=['FCEDEC','FFF3D9','ECF2FB'];
    $premier=$r['constats'][0]??null;
    $indication=!$n?'Parc vide':($p[0]?'Action prioritaire':($p[1]?'Vérifications à prévoir':($p[2]?'Fiches à compléter':'Aucun écart détecté')));
    $pdf->rectangle(39,84,517,137,$bleu);
    $pdf->rectangle(39,84,5,137,'17BF9A');
    $pdf->texte(58,118,'Rapport réseau',25,true,'FFFFFF');
    $pdf->texte(538,116,$indication,10.8,true,'8BEAD6',true);
    $pdf->texte(58,139,'Inventaire actif et suivi du laboratoire au '.dateRapport($r['date']).' (Casablanca)',10,false,'DBECEE');
    $pdf->rectangle(58,154,479,.6,'527079');
    foreach ([['Équipements',$n],['Liaisons',$s['liaisons']],['Incidents ouverts',$s['incidents']],['Pools DHCP',$s['pools']]] as $i=>[$libelle,$valeur]) {
        $x=58+$i*124;
        $pdf->texte($x,185,(string)$valeur,21,true,'FFFFFF');
        $pdf->texte($x,205,$libelle,9.5,false,'D6E8E8');
    }
    $pdf->texte(39,254,'Points à traiter',16,true);
    $pdf->texte(556,253,count($r['constats']).' constat'.(count($r['constats'])>1?'s':''),10,false,$gris,true);
    foreach ($niveaux as $i=>$niveau) {
        $x=39+175*$i;
        $pdf->rectangle($x,270,167,48,$fonds[$i]);
        $pdf->rectangle($x,270,3,48,$couleurs[$i]);
        $pdf->texte($x+13,300,$niveau,11,true,$couleurs[$i]);
        $pdf->texte($x+154,301,(string)$p[$i],16,true,$couleurs[$i],true);
    }
    $pdf->texte(39,352,'Première action conseillée',14,true);
    if ($premier) {
        $titre=$premier['cible'].'   /   '.$premier['titre'];
        $suite=$premier['suite'];
    } elseif (!$n) {
        $titre='Aucun équipement actif à analyser.';
        $suite='Ajoutez une première fiche avec son adresse et son masque. Une fois deux équipements enregistrés, précisez les interfaces qui les relient.';
    } else {
        $titre='Aucune anomalie détectée dans les informations disponibles.';
        $suite='Vérifiez que les fiches et le câblage sont à jour. La disponibilité des machines sans sonde reste inconnue.';
    }
    $y=$pdf->bloc(39,375,$titre,517,10.5,14,$bleu,true);
    $y=$pdf->bloc(39,$y+5,$suite,517,10.5,14,$gris);
    $y=max(457,$y+22);
    $pdf->texte(39,$y,'Couverture de l’inventaire',14,true);
    $y+=25;
    foreach ([['Adresse IP renseignée',$s['adresses']],['Adresse avec masque',$s['masques']],['Au moins une liaison',$s['relies']]] as [$label,$valeur]) {
        $pdf->texte(39,$y,$label,10);
        $pdf->rectangle(193,$y-7,268,7,'E4EEEE');
        if ($n) $pdf->rectangle(193,$y-7,268*$valeur/$n,7,$vert);
        $pdf->texte(556,$y,$n?$valeur.' / '.$n:'—',10,true,$vert,true);
        $y+=24;
    }
    $pdf->rectangle(39,$y,517,.8,DocumentReseau::LIGNE);
    $pdf->texte(39,$y+24,'Interfaces hors service',10);
    $pdf->texte(556,$y+24,(string)$s['hors_service'],11,true,$s['hors_service']?'A02F2A':$vert,true);
    $pdf->texte(39,$y+45,'Ports libres sur les commutateurs configurés',10);
    $total=$s['libres']+$s['connectes']+$s['bloques'];
    $pdf->texte(556,$y+45,$total?$s['libres'].' / '.$total:'Non renseigné',10,true,$vert,true);
    $pdf->texte(39,$y+66,'Services suivis par la sonde locale',10);
    $pdf->texte(556,$y+66,(string)count($r['services']),10,true,$vert,true);
    $pdf->texte(39,$y+87,'Sous-réseaux renseignés',10);
    $pdf->texte(556,$y+87,(string)count($r['reseaux']),10,true,$vert,true);
    $pdf->rectangle(39,671,517,94,'EBF6F3');
    $pdf->texte(53,692,'Périmètre du rapport',10.5,true,$vert);
    $pdf->bloc(53,710,'Les fiches, les prises et les liaisons sont déclarées dans ParcNet. Seul le service du laboratoire fait l’objet de mesures. Les fiches archivées et les pools DHCP en saisie manuelle sont exclus. Le rapport ne teste pas les appareils et ne lit pas le trafic réseau.',483,9.8,13.6,$bleu);
    if ($n) {
        $pdf->page('Diagnostic et inventaire');
        $lignes=[];
        foreach ($r['constats'] as $c) $lignes[]=[$niveaux[$c['niveau']],$c['cible'],$c['titre'],$c['suite']];
        $pdf->tableau('Diagnostic et actions','Un même équipement peut présenter plusieurs constats. Les points prioritaires apparaissent en premier.',
            ['Niveau','Équipement','Constat','Action recommandée'],[79,91,154,193],$lignes,true);
        $pdf->tableau('Contrôles du laboratoire','Le bilan couvre jusqu’à 30 contrôles récents par service.',
            ['Équipement','État du service','Dernier contrôle','Contrôles réussis'],[134,113,145,125],$r['services']);
        $pdf->tableau('Équipements actifs','Les adresses sont affichées avec leur préfixe lorsqu’un masque est renseigné.',
            ['Code','Type','Salle','Adresse IP','Suivi'],[92,98,87,144,96],$r['inventaire']);
        $pdf->tableau('Sous-réseaux déclarés','Les fiches qui ont une adresse et un masque sont regroupées par préfixe IPv4 ou IPv6.',
            ['Sous-réseau','Fiches','Répartition par type'],[184,61,272],$r['reseaux']);
        $pdf->tableau('Capacité des commutateurs','Les quantités incluent les liaisons montantes. La puissance PoE est déclarée, en watts.',
            ['Commutateur','Libres','Connectés','Hors service','PoE utilisé / budget'],[124,64,84,92,153],$r['switches']);
        $pdf->tableau('Plan de câblage','Chaque ligne relie deux prises. Un tiret signale un VLAN non renseigné.',
            ['Équipement A','Port A','Équipement B','Port B','VLAN A / B'],[117,94,117,94,95],$r['cables']);
        $pdf->tableau('Pools DHCP enregistrés','Les plages décrivent les configurations préparées dans ParcNet. Elles ne mesurent pas les baux actifs.',
            ['Équipement','Pool','Plage IPv4','Adresses','Bail'],[91,114,178,77,57],$r['plages']);
    }
    return $pdf->generer();
}

function telechargerRapport(int $compte): never {
    $r=analyserReseau(instantaneReseau($compte));
    $pdf=rapportReseau($r);
    $date=(new DateTimeImmutable('@'.$r['date']))->setTimezone(new DateTimeZone('Africa/Casablanca'));
    $nom='ParcNet_Rapport_reseau_'.$date->format('Y-m-d_H-i-s').'.pdf';
    header('Content-Type: application/pdf');
    header('Content-Disposition: attachment; filename="'.$nom.'"');
    header('Cache-Control: private, no-store');
    header('Content-Length: '.strlen($pdf));
    echo $pdf;
    exit;
}
