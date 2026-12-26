<?php
declare(strict_types=1);
// Tests unitaires autonomes, sans connexion à la base de données ni requête HTTP.
require_once __DIR__.'/../application/supervision.php';
$now=1700000000;
$n=0;
function verify(string $name,mixed $expected,mixed $actual): void {
    global $n;
    if ($expected!==$actual) throw new RuntimeException("$name — valeur attendue $expected, valeur obtenue $actual");
    echo "OK  $name\n";$n++;
}
function row(int $age,int $ok): array {
    global $now;
    return [['verifie_le'=>gmdate('Y-m-d H:i:s',$now-$age),'resultat'=>$ok]];
}
verify('Aucune mesure','inconnu',stateOf([],false,$now));
verify('HTTP 200','disponible',stateOf(row(3,1),false,$now));
verify('Premier échec','a_verifier',stateOf(row(5,0),false,$now));
verify('Incident ouvert','indisponible',stateOf(row(0,0),true,$now));
verify('Seuil exact','disponible',stateOf(row(30,1),false,$now));
verify('Mesure périmée','inconnu',stateOf(row(31,1),false,$now));
verify('Incident sans résultat récent','inconnu',stateOf(row(31,0),true,$now));
verify('Cible locale fixe','http://127.0.0.1:8081/health',LAB);
echo "$n tests réussis.\n";
