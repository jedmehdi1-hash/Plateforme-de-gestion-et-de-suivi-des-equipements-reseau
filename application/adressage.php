<?php
declare(strict_types=1);

// Les adresses IPv4 utilisent un masque décimal, IPv6 utilise la longueur de préfixe.
function masqueReseau(string $ip, string $saisie): ?string {
    if ($saisie==='') return null;
    if ($ip==='') fail('ip_requise');
    $ipv4=filter_var($ip,FILTER_VALIDATE_IP,FILTER_FLAG_IPV4)!==false;
    if (!$ipv4 && !filter_var($ip,FILTER_VALIDATE_IP,FILTER_FLAG_IPV6)) fail('ip');

    if (preg_match('~^/?(0|[1-9][0-9]{0,2})$~D',$saisie,$m)) {
        $longueur=(int)$m[1];
        if ($longueur>($ipv4 ? 32 : 128)) fail($ipv4 ? 'masque' : 'prefixe');
        if (!$ipv4) return '/'.$longueur;
        $bits=str_repeat('1',$longueur).str_repeat('0',32-$longueur);
        return implode('.',array_map('bindec',str_split($bits,8)));
    }
    if (!$ipv4) fail('prefixe');
    if (!filter_var($saisie,FILTER_VALIDATE_IP,FILTER_FLAG_IPV4)) fail('masque');
    $bits='';
    foreach (explode('.',$saisie) as $octet) $bits.=sprintf('%08b',(int)$octet);
    // Un masque valide ne contient aucun bit à 1 après le premier bit à 0.
    if (str_contains($bits,'01')) fail('masque');
    return $saisie;
}
