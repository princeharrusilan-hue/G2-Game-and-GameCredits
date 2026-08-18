<?php
// features/admin/debug_session.php
// Temporary debugging endpoint to inspect session and cookies
require_once '../shared/db.php';
require_once '../shared/auth_helpers.php';

auto_login_from_cookie($pdo);
header('Content-Type: application/json; charset=utf-8');

echo json_encode([
    'cookies' => $_COOKIE ?? [],
    'session' => isset($_SESSION) ? $_SESSION : (session_start() ? $_SESSION : null),
]);
