<?php
if ($_SERVER['REQUEST_URI']!=='/health') {http_response_code(404);exit;}
header('Content-Type: application/json');
header('Cache-Control: no-store');
if (($_SERVER['HTTP_X_PARCNET_SIMULATION']??'')==='1') {
    http_response_code(503);
    exit('{"service":"ParcNet-Lab","ok":false}');
}
echo '{"service":"ParcNet-Lab","ok":true}';
