<?php
declare(strict_types=1);

const COOKIE_CONNEXION = 'PARCNET_RETOUR';
const DUREE_CONNEXION = 30 * 86400;

function optionsCookie(): array {
    return ['path'=>'/', 'httponly'=>true, 'samesite'=>'Strict',
            'secure'=>!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS']!=='off'];
}

function cleRetour(): ?string {
    $valeur = $_COOKIE[COOKIE_CONNEXION] ?? '';
    return is_string($valeur) && preg_match('/^[a-f0-9]{64}$/D',$valeur)
        ? hash('sha256', $valeur) : null;
}

function oublierAppareil(): void {
    if (!isset($_COOKIE[COOKIE_CONNEXION])) return;
    if ($cle=cleRetour()) {
        stmt('UPDATE connexions SET revoque=1 WHERE empreinte=?',[$cle]);
    }
    setcookie(COOKIE_CONNEXION, '', optionsCookie()+['expires'=>time()-3600]);
    unset($_COOKIE[COOKIE_CONNEXION]);
}

function memoriserAppareil(array $compte, int $expiration): void {
    $valeur = bin2hex(random_bytes(32));
    stmt('INSERT INTO connexions(empreinte,utilisateur_id,revision,expire_le) VALUES(?,?,?,?)',
        [hash('sha256',$valeur), $compte['id'], $compte['revision'], gmdate('Y-m-d H:i:s',$expiration)]);
    setcookie(COOKIE_CONNEXION, $valeur, optionsCookie()+['expires'=>$expiration]);
}

function demarrerSession(array $compte): void {
    session_regenerate_id(true);
    $_SESSION = ['id'=>(int)$compte['id'],'revision'=>$compte['revision'],'csrf'=>bin2hex(random_bytes(24))];
}

function retrouverCompte(): ?array {
    $id = (int)($_SESSION['id']??0);
    if ($id) {
        $user = account($id);
        if ($user && (int)$user['revision']===(int)($_SESSION['revision']??-1)
            && time()<($_SESSION['expire']??PHP_INT_MAX)) return $user;
        $_SESSION=['csrf'=>bin2hex(random_bytes(24))];
        oublierAppareil();
        return null;
    }
    if (!($cle=cleRetour())) return null;
    $user = transaction(function () use ($cle) {
        $jeton=one("SELECT utilisateur_id, revision, expire_le FROM connexions
            WHERE empreinte=? AND revoque=0 AND expire_le>UTC_TIMESTAMP() FOR UPDATE",[$cle]);
        if (!$jeton) return null;
        $user=account((int)$jeton['utilisateur_id']);
        if (!$user || (int)$user['revision']!==(int)$jeton['revision']) return null;
        $fin=strtotime($jeton['expire_le']);
        stmt('UPDATE connexions SET revoque=1 WHERE empreinte=?',[$cle]);
        memoriserAppareil($user,$fin);
        return [$user,$fin];
    });
    if (!$user) {
        oublierAppareil();
        return null;
    }
    demarrerSession($user[0]);
    $_SESSION['expire']=$user[1];
    return $user[0];
}

function fermerSession(): never {
    oublierAppareil();
    $_SESSION=[];
    // Les onglets rafraîchis ensemble doivent recevoir la même session anonyme.
    // L’ancien identifiant authentifié est détruit avant la réponse.
    session_regenerate_id(true);
    $_SESSION['csrf']=bin2hex(random_bytes(24));
    session_write_close();
    reply(['ok'=>true]);
}
