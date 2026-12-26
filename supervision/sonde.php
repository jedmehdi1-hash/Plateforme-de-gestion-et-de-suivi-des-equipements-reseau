<?php
require_once __DIR__.'/../application/supervision.php';
$lock=fopen(DATA.'/probe.lock','c');
if (!flock($lock,LOCK_EX|LOCK_NB)) exit(1);
while (!file_exists(DATA.'/stop')) {
    $start=microtime(true);
    sample();
    do {usleep(200000);clearstatcache();} while (!file_exists(DATA.'/stop') && microtime(true)-$start < 2);
}
