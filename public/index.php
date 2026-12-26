<?php
declare(strict_types=1);
require_once __DIR__.'/../application/supervision.php';
require_once __DIR__.'/../application/comptes.php';
require_once __DIR__.'/../application/connexion_persistante.php';
require_once __DIR__.'/../application/commutateurs.php';
ini_set('display_errors','0');
set_exception_handler(function(Throwable $e){
    if (isset($e->errorInfo) && ($e->errorInfo[1]??0)==1062) reply(['error'=>'duplicate'],409);
    error_log((string)$e);
    reply(['error'=>'server'],500);
});
header('X-Content-Type-Options: nosniff');
header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
header('Referrer-Policy: no-referrer');
header('Cache-Control: no-store');
header('Content-Language: fr');
if (!in_array($_SERVER['HTTP_HOST']??'',['127.0.0.1:8080','localhost:8080'],true)) {http_response_code(400);exit;}
$path=parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH);
if ($path==='/') {
    header('Content-Type: text/html; charset=utf-8');readfile(__DIR__.'/index.html');exit;
}
$files=['/dhcp.js'=>'application/javascript','/interfaces.js'=>'application/javascript','/paquets.js'=>'application/javascript','/trafic.css'=>'text/css','/machines.js'=>'application/javascript','/ipv6.js'=>'application/javascript','/liaisons.js'=>'application/javascript','/calculateur.js'=>'application/javascript',
        '/commandes.js'=>'application/javascript','/reseau.css'=>'text/css','/ports.js'=>'application/javascript','/ports.css'=>'text/css','/interface.css'=>'text/css','/application.js'=>'application/javascript','/commutateur.svg'=>'image/svg+xml','/logo_parcnet.svg'=>'image/svg+xml'];
if (isset($files[$path])) {header('Content-Type: '.$files[$path].'; charset=utf-8');readfile(__DIR__.$path);exit;}
function reply(mixed $result,int $status=200): never {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($result,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);exit;
}
function fail(string $error,int $status=422): never {reply(['error'=>$error],$status);}
if (!str_starts_with($path,'/api/')) fail('missing',404);
if(!is_dir(DATA.'/sessions')) mkdir(DATA.'/sessions',0700,true);
session_save_path(realpath(DATA.'/sessions'));session_name('PARCNET');
ini_set('session.use_strict_mode','1');
ini_set('session.use_only_cookies','1');
session_set_cookie_params(optionsCookie());
session_start();
$_SESSION['csrf']??=bin2hex(random_bytes(24));
$verb=$_SERVER['REQUEST_METHOD'];
$body=[];
if (!in_array($verb,['GET','POST','PATCH','DELETE'],true)) fail('invalid',405);
if ($verb!=='GET') {
    if (!hash_equals($_SESSION['csrf'],$_SERVER['HTTP_X_CSRF_TOKEN']??'')) fail('csrf',403);
    if ((int)($_SERVER['CONTENT_LENGTH']??0)>16384) fail('invalid',413);
    if (strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE']??'')[0]))!=='application/json') fail('invalid',415);
    $body=json_decode(file_get_contents('php://input'),true);
    if (!is_array($body)) fail('invalid',400);
}
function field(string $key,int $limit,bool $required=true,array $defaults=[]): string {
    global $body;
    $v=array_key_exists($key,$body)?$body[$key]:($defaults[$key]??'');
    if (!is_string($v)) fail('invalid');
    $v=trim($v);
    if (($required && $v==='') || mb_strlen($v)>$limit || str_contains($v,"\0")) fail('invalid');
    return $v;
}
function admin(): void {global $me; if ($me['role']!=='admin') fail('denied',403);}
function account(int $id): ?array {
    return one('SELECT id,nom,email,role,revision FROM utilisateurs WHERE id=? AND actif=1',[$id]);
}
function sessionData(?array $user): array {
    unset($user['revision']);
    return ['user'=>$user, 'csrf'=>$_SESSION['csrf'],
            'premier_compte'=>!$user && administrateurRequis()];
}
// Mise à niveau d'une installation dont le serveur est déjà ouvert.
if (is_file(DATA.'/identifiants_locaux.txt') || is_file(DATA.'/ACCES.txt')) retirerProfilsInitiaux();
$me=retrouverCompte();
if ($me) header('X-CSRF-Token: '.$_SESSION['csrf']);
if (isset($_SERVER['HTTP_X_PARCNET_COMPTE']) && (int)$_SERVER['HTTP_X_PARCNET_COMPTE']!==($me['id']??0)) fail('session',401);
if (isset($body['rester_connecte']) && !is_bool($body['rester_connecte'])) fail('invalid');
$route=$verb.' '.$path;
if ($route==='GET /api/session') reply(sessionData($me));
if ($route==='POST /api/inscription') {
    if ($me) fail('denied', 403);
    ouvrirSession(inscrireUtilisateur(), 201);
}
if ($route==='POST /api/login') {
    if ($me) fail('denied',403);
    $email=strtolower(field('email',160));$pass=motDePasseSaisi();
    $user=one('SELECT id,mot_de_passe_hash FROM utilisateurs WHERE email=? AND actif=1',[$email]);
    if (!$user || !password_verify($pass,$user['mot_de_passe_hash'])) {usleep(250000);fail('login',401);}
    ouvrirSession((int)$user['id']);
}
if ($route==='POST /api/logout') fermerSession();
if (!$me) fail('session',401);
session_write_close();
require __DIR__.'/../application/api.php';
