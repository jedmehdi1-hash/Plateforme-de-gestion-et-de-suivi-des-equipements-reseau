<?php
declare(strict_types=1);

// Les prises combinées comptent pour une seule interface. Le port de gestion est exclu.
function catalogueMachines(): array {
    static $catalogue;
    if (isset($catalogue)) return $catalogue;
    $routeurs=[];
    foreach (['1941'=>[2,2],'2901'=>[2,4],'2911'=>[3,4],'2921'=>[3,4],'2951'=>[3,4],
              '4221'=>[2,2],'4321'=>[2,2],'4331'=>[3,2],'4351'=>[3,3],'4431'=>[4,3],'4451-X'=>[4,3]] as $nom=>[$ge,$nb]) {
        $nim=str_starts_with((string)$nom,'4');
        $debut=$nim?1:0;
        $ports=[];
        for ($i=0;$i<$ge;$i++) $ports[]=($nim?'GI0/0/':'GI0/').$i;
        $cartes=$nim?['NIM-1T'=>1,'NIM-2T'=>2]:['HWIC-1T'=>1,'HWIC-2T'=>2];
        if ($nim && (string)$nom!=='4221') $cartes['NIM-4T']=4;
        $routeurs['ISR '.$nom]=['ports'=>$ports,'format'=>$nim?'NIM':'EHWIC',
            'emplacements'=>range($debut,$debut+$nb-1),'cartes'=>$cartes];
    }
    $roles=['DNS','DHCP','Web','Base de données','Fichiers','Messagerie','Annuaire','Sauvegarde','Virtualisation','NTP','Supervision','Autre'];
    return $catalogue=compact('routeurs','roles');
}

function parametresMachine(array $fiche): array {
    if (empty($fiche['materiel'])) return [];
    $config=json_decode($fiche['materiel'],true,512,JSON_THROW_ON_ERROR);
    return isset($config['famille'])?$config:[];
}

// Les noms d’interfaces sont reconstruits d’après la référence validée côté serveur.
function interfacesMachine(array $config): array {
    $interfaces=[];
    if (($config['famille']??'')==='serveur') {
        for ($i=0;$i<$config['cartes'];$i++) $interfaces['ETH'.$i]='Ethernet';
    } elseif (!empty($config['reference'])) {
        $spec=catalogueMachines()['routeurs'][$config['reference']];
        $interfaces=array_fill_keys($spec['ports'],'Gigabit Ethernet');
        foreach ($config['modules'] as $slot=>$modele) {
            for ($i=0;$i<$spec['cartes'][$modele];$i++) $interfaces["SE0/$slot/$i"]=$modele;
        }
    }
    return $interfaces;
}

function configurerMachine(string $type,array $ancien,string $marque,string $modele): array {
    global $body;
    $avant=parametresMachine($ancien);
    $catalogue=catalogueMachines();
    if ($type==='serveur') {
        $role=field('role_serveur',32,false,$avant);
        if ($role!=='' && !in_array($role,$catalogue['roles'],true)) fail('serveur_invalide');
        $systeme=field('systeme',64,false,$avant);
        $cartes=entierPort(array_key_exists('cartes',$body)?$body['cartes']:($avant['cartes']??0),0,32);
        $config=['famille'=>'serveur','role_serveur'=>$role,'systeme'=>$systeme,'cartes'=>$cartes];
    } else {
        $reference=field('routeur',40,false,['routeur'=>$avant['reference']??'']);
        $spec=$catalogue['routeurs'][$reference]??null;
        if ($reference!=='' && !$spec) fail('module');
        foreach ($body as $champ=>$v) {
            if (str_starts_with((string)$champ,'module_') &&
                !in_array($champ,array_map(fn($n)=>'module_'.$n,$spec['emplacements']??[]),true)) fail('module');
        }
        if (!$spec) return [$marque,$modele,null,null];
        $modules=[];
        foreach ($spec['emplacements'] as $slot) {
            $cle='module_'.$slot;
            $memoire=$reference===($avant['reference']??'')?($avant['modules'][$slot]??''):'';
            $v=field($cle,16,false,[$cle=>$memoire]);
            if ($v==='') continue;
            if (!isset($spec['cartes'][$v])) fail('module');
            $modules[$slot]=$v;
        }
        $marque='Cisco';
        $modele=$reference;
        $config=['famille'=>'routeur','reference'=>$reference,'modules'=>$modules];
    }
    return [$marque,$modele,null,json_encode($config,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE)];
}

function verifierChangementMachine(array $ancien,array $nouveau,int $proprietaire): void {
    $avant=interfacesMachine(parametresMachine($ancien));
    $apres=interfacesMachine(parametresMachine($nouveau));
    if ($avant===$apres) return;
    foreach (voisinsEquipement((int)$ancien['id'],$proprietaire) as $port=>$voisin) {
        if (!isset($apres[$port]) || (isset($avant[$port]) && $avant[$port]!==$apres[$port])) fail('interface_utilisee',409);
    }
}
