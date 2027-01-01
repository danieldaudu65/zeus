<?php
/*
 * Passes /api calls from the website on to the Zeus server.
 * Phones only ever talk to this website, so the sign-in cookie works on iPhones too.
 * Nothing is saved here. If the server moves, change the address below.
 */
const SERVER = 'https://zeus-api-706277261985.europe-west1.run.app';

function stop(int $status, string $message): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode(['success' => false, 'message' => $message]);
    exit;
}

if (!function_exists('curl_init')) stop(500, 'This hosting needs the PHP curl extension switched on.');

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if (!in_array($method, ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'], true)) stop(405, 'Not allowed.');

// "/api/auth/me?x=1" becomes "/auth/me?x=1"
$uri = $_SERVER['REQUEST_URI'] ?? '';
if (!preg_match('#^/api(/[^\s]*)$#', $uri, $match)) stop(404, 'Not found.');

$type = $_SERVER['CONTENT_TYPE'] ?? '';
$send = ['Expect:', 'X-Forwarded-For: ' . ($_SERVER['REMOTE_ADDR'] ?? '')];
foreach (['HTTP_COOKIE' => 'Cookie', 'HTTP_ORIGIN' => 'Origin', 'HTTP_ACCEPT' => 'Accept', 'HTTP_USER_AGENT' => 'User-Agent'] as $key => $name) {
    if (!empty($_SERVER[$key])) $send[] = "$name: {$_SERVER[$key]}";
}

$body = null;
if (!in_array($method, ['GET', 'HEAD'], true)) {
    if (stripos($type, 'multipart/form-data') === 0) {
        // A payment with a receipt. PHP has already unpacked it, so pack it again.
        $tooBig = 'The receipt must be smaller than 8 MB.';
        if (!$_POST && !$_FILES && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) stop(400, $tooBig);
        $body = array_filter($_POST, 'is_string');
        foreach ($_FILES as $name => $file) {
            if (is_array($file['error']) || $file['error'] === UPLOAD_ERR_NO_FILE) continue;
            if (in_array($file['error'], [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true)) stop(400, $tooBig);
            if ($file['error'] !== UPLOAD_ERR_OK) stop(500, 'The receipt did not upload. Please try again.');
            $body[$name] = new CURLFile($file['tmp_name'], $file['type'], $file['name']);
        }
    } else {
        $body = file_get_contents('php://input');
        $send[] = 'Content-Type: ' . ($type ?: 'application/json');
    }
}

$keep = ['content-type', 'content-disposition', 'cache-control', 'set-cookie', 'location', 'retry-after', 'x-content-type-options', 'x-frame-options', 'referrer-policy'];
$back = [];
$curl = curl_init(SERVER . $match[1]);
curl_setopt_array($curl, [
    CURLOPT_CUSTOMREQUEST => $method,
    CURLOPT_NOBODY => $method === 'HEAD',
    CURLOPT_HTTPHEADER => $send,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_CONNECTTIMEOUT => 15,
    CURLOPT_TIMEOUT => 60,
    CURLOPT_HEADERFUNCTION => function ($curl, string $line) use (&$back, $keep): int {
        $name = strtolower(trim(explode(':', $line, 2)[0]));
        if (in_array($name, $keep, true)) $back[] = [$name, trim($line)];
        return strlen($line);
    },
]);
if ($body !== null) curl_setopt($curl, CURLOPT_POSTFIELDS, $body);
$answer = curl_exec($curl);
if ($answer === false) {
    error_log('Zeus server: ' . curl_error($curl));
    stop(502, 'Could not reach Zeus. Please try again in a moment.');
}

http_response_code(curl_getinfo($curl, CURLINFO_RESPONSE_CODE));
header_remove('X-Powered-By');
// Member data must never be kept by the hosting's cache
header('Cache-Control: private, no-store');
foreach ($back as [$name, $line]) {
    if ($name !== 'cache-control') header($line, $name !== 'set-cookie');
}
echo $answer;
