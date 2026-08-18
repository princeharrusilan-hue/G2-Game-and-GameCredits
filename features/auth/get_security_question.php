<?php
require_once '../shared/db.php';
require_once '../shared/auth_helpers.php';

header('Content-Type: application/json');

$email = trim($_GET['email'] ?? $_POST['email'] ?? '');

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode(['error' => 'Invalid email']);
    exit;
}

$stmt = $pdo->prepare("SELECT security_question FROM users WHERE email = ?");
$stmt->execute([$email]);
$user = $stmt->fetch();

if (!$user || empty($user['security_question'])) {
    http_response_code(404);
    echo json_encode(['error' => 'No recovery question found']);
    exit;
}

echo json_encode(['question' => $user['security_question']]);
exit;
