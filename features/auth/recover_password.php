<?php
require_once '../shared/db.php';
require_once '../shared/auth_helpers.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: ../../HTML/forgot_password.html');
    exit;
}

$email = trim($_POST['email'] ?? '');
$answer = trim($_POST['security_answer'] ?? '');

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    header('Location: ../../HTML/forgot_password.html?error=' . urlencode('Invalid email.'));
    exit;
}

$stmt = $pdo->prepare("SELECT id, security_question, security_answer FROM users WHERE email = ?");
$stmt->execute([$email]);
$user = $stmt->fetch();

if (!$user || empty($user['security_answer'])) {
    header('Location: ../../HTML/forgot_password.html?error=' . urlencode('No recovery information found for this account.'));
    exit;
}

if (!password_verify($answer, $user['security_answer'])) {
    header('Location: ../../HTML/recover_password.html?email=' . urlencode($email) . '&error=' . urlencode('The recovery answer is incorrect.'));
    exit;
}

header('Location: ../../HTML/reset_password.html?email=' . urlencode($email));
exit;
