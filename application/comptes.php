<?php
declare(strict_types=1);

// Ces deux adresses internes étaient réservées aux profils fournis avec le laboratoire.
function adresseReservee(string $email): bool {
    return (bool) preg_match('/^(admin|tech)@parcnet\.local$/iD', $email);
}

function administrateurRequis(): bool {
    return !one("SELECT id FROM utilisateurs WHERE role='admin' AND mot_de_passe_hash<>'' LIMIT 1");
}

/**
 * Retire les anciens accès sans casser les références des interventions.
 * Le serveur HTTP ne dispose pas de droits de suppression sur les tables.
 */
function retirerProfilsInitiaux(): void {
    $anciens = [
        1 => ['admin', 'admin'],
        2 => ['tech', 'technicien'],
    ];
    transaction(function () use ($anciens) {
        foreach ($anciens as $id => [$alias, $role]) {
            stmt("UPDATE utilisateurs
                  SET actif=0, revision=revision+1, mot_de_passe_hash='',
                      nom='Compte supprimé', email=CONCAT('supprime:', id)
                  WHERE id=? AND email=? AND role=?",
                 [$id, $alias.'@parcnet.local', $role]);
        }
    });

    // Seuls les fichiers générés par les anciens lanceurs peuvent être retirés.
    foreach (['identifiants_locaux.txt', 'ACCES.txt'] as $fichier) {
        $chemin = DATA.'/'.$fichier;
        if (!is_file($chemin) || is_link($chemin)) continue;
        $contenu = file_get_contents($chemin);
        if (is_string($contenu) && preg_match(
            '/\AParcNet [^\r\n]+\s+admin\s+admin@parcnet\.local\s+[a-f0-9]{12}\s+technicien\s+tech@parcnet\.local\s+[a-f0-9]{12}\s*\z/D',
            $contenu
        )) {
            unlink($chemin);
        }
    }
}

function motDePasseSaisi(): string {
    global $body;
    $mot = $body['password'] ?? null;
    if (!is_string($mot) || str_contains($mot, "\0") || strlen($mot) > 72) fail('password');
    return $mot;
}

function informationsCompte(bool $inscription): array {
    global $body;
    $nom = field('nom', 90);
    $email = strtolower(field('email', 160));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || adresseReservee($email)) fail('email');
    $mot = motDePasseSaisi();
    if (mb_strlen($mot, 'UTF-8') < 10 || trim($mot) === '') fail('password');
    if ($inscription && ($body['confirmation'] ?? null) !== $mot) fail('confirmation');
    return [$nom, $email, password_hash($mot, PASSWORD_DEFAULT)];
}

function ajouterUtilisateur(array $infos, string $role): int {
    [$nom, $email, $empreinte] = $infos;
    stmt('INSERT INTO utilisateurs(nom,email,role,mot_de_passe_hash) VALUES (?,?,?,?)',
         [$nom, $email, $role, $empreinte]);
    return (int) db()->lastInsertId();
}

function inscrireUtilisateur(): int {
    global $body;
    if (array_diff(array_keys($body), ['nom','email','password','confirmation','rester_connecte'])) fail('invalid');
    $infos = informationsCompte(true);
    // Le verrou couvre le choix du rôle et l'insertion, même si la table est vide.
    $verrou = fopen(DATA.'/inscription.lock', 'c');
    if (!$verrou || !flock($verrou, LOCK_EX)) fail('server', 503);
    try {
        return transaction(function () use ($infos) {
            $role = administrateurRequis() ? 'admin' : 'technicien';
            return ajouterUtilisateur($infos, $role);
        });
    } finally {
        flock($verrou, LOCK_UN);
        fclose($verrou);
    }
}

function ouvrirSession(int $id, int $statut = 200): never {
    $utilisateur = account($id);
    if (!$utilisateur) fail('login', 401);
    global $body;
    oublierAppareil();
    demarrerSession($utilisateur);
    if (($body['rester_connecte']??false) === true) {
        $_SESSION['expire']=time()+DUREE_CONNEXION;
        memoriserAppareil($utilisateur,$_SESSION['expire']);
    }
    reply(sessionData($utilisateur), $statut);
}
