<?php
declare(strict_types=1);
require_once __DIR__.'/../application/commutateurs.php';

function controlerMachine(bool $condition): void {
    if (!$condition) throw new RuntimeException('Incohérence dans le catalogue des machines.');
}

$catalogue=catalogueMachines();
$essais=0;
foreach ($catalogue['routeurs'] as $reference=>$spec) {
    $configuration=['famille'=>'routeur','reference'=>$reference,'modules'=>[]];
    $natifs=interfacesMachine($configuration);
    controlerMachine(array_keys($natifs)===$spec['ports']);
    foreach ($spec['emplacements'] as $position) {
        foreach ($spec['cartes'] as $carte=>$nombre) {
            $configuration['modules']=[$position=>$carte];
            $resultat=interfacesMachine($configuration);
            controlerMachine(count($resultat)===count($natifs)+$nombre);
            for ($i=0;$i<$nombre;$i++) controlerMachine($resultat["SE0/$position/$i"]===$carte);
            $essais++;
        }
    }
}
controlerMachine(!isset($catalogue['routeurs']['ISR 4221']['cartes']['NIM-4T']));
controlerMachine($catalogue['routeurs']['ISR 1941']['ports']===['GI0/0','GI0/1']);
controlerMachine($catalogue['routeurs']['ISR 4331']['ports']===['GI0/0/0','GI0/0/1','GI0/0/2']);
foreach (range(0,32) as $n) {
    $config=['famille'=>'serveur','cartes'=>$n];
    $fiche=['materiel'=>json_encode($config,JSON_THROW_ON_ERROR)];
    controlerMachine(capacites($fiche)===null);
    controlerMachine(count(interfacesMachine(parametresMachine($fiche)))===$n);
}
echo count($catalogue['routeurs'])." routeurs, $essais combinaisons de cartes et 33 configurations de serveur validés.\n";
