<?php
declare(strict_types=1);
const ROOT = __DIR__ . '/..';
const DATA = ROOT . '/var';
const LAB = 'http://127.0.0.1:8081/health';
date_default_timezone_set('UTC');

function connectDB(array $cfg): PDO {
    $dsn = "mysql:host={$cfg['host']};port={$cfg['port']};charset=utf8mb4";
    if (!empty($cfg['db'])) $dsn .= ';dbname='.$cfg['db'];
    $pdo = new PDO($dsn, $cfg['user'], $cfg['pass'], [
        PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION, PDO::ATTR_TIMEOUT=>2,
        PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES=>false,
        PDO::MYSQL_ATTR_MULTI_STATEMENTS=>false
    ]);
    $pdo->exec("SET time_zone = '+00:00'");
    return $pdo;
}
function db(): PDO {
    static $pdo;
    return $pdo ??= connectDB(json_decode(file_get_contents(DATA.'/db.json'),true,512,JSON_THROW_ON_ERROR));
}
function stmt(string $sql,array $params=[]): PDOStatement {
    $s=db()->prepare($sql);
    $s->execute($params);
    return $s;
}
function one(string $sql,array $params=[]): ?array {return stmt($sql,$params)->fetch() ?: null;}
function allRows(string $sql,array $params=[]): array {return stmt($sql,$params)->fetchAll();}
function transaction(callable $fn): mixed {
    db()->beginTransaction();
    try { $result=$fn(); db()->commit(); return $result; }
    catch (Throwable $e) { if (db()->inTransaction()) db()->rollBack(); throw $e; }
}
