<?php
declare(strict_types=1);
require_once __DIR__.'/../application/commutateurs.php';

function fail(string $raison): never { throw new InvalidArgumentException($raison); }
function controle(array $materiel,array $ports,?string $attendu=null,bool $modification=false): void {
    $erreur=null;
    try { verifierAffectations($materiel,$ports,$modification); }
    catch (InvalidArgumentException $e) { $erreur=$e->getMessage(); }
    if ($erreur!==$attendu) throw new RuntimeException('Validation des ports incorrecte');
}
function portTest(string $position,float $puissance=0): array {
    return ['position_port'=>$position,'etat'=>'occupe','puissance'=>$puissance];
}

$liste=catalogue();
foreach ($liste as $spec) {
    controle($spec,[portTest('P'.$spec['ports'])]);
    controle($spec,[portTest('P'.($spec['ports']+1))],'ports');
    controle($spec,[portTest('P1',$spec['max']+0.1)],'puissance');
    if ($spec['liaisons']) controle($spec,[portTest('U1',1)],'puissance');
}
$tp=$liste['TL-SG108PE V5'];
controle($tp,[portTest('P4',30)]);
controle($tp,[portTest('P5',1)],'puissance');
controle($tp,[portTest('P1',30),portTest('P2',30),portTest('P3',4)]);
controle($tp,[portTest('P1',30),portTest('P2',30),portTest('P3',4.1)],'budget');
controle($liste['WS-C2960+48TC-L'],[portTest('U3')],'ports');
controle($liste['WS-C2960+48PST-L'],[portTest('U4')]);
controle($liste['C9200L-24T-4X'],[portTest('P1',12)],'incompatible',true);
echo count($liste)." modèles validés. Contrôles des connecteurs et des puissances réussis.\n";
