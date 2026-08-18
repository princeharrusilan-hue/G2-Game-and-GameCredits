<?php
require_once '../shared/db.php';
require_once '../shared/auth_helpers.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: ../../HTML/forgot_password.html');
    exit;
}

$email = trim($_POST['email'] ?? '');

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    header('Location: ../../HTML/forgot_password.html?error=' . urlencode('Please enter a valid email address.'));
    exit;
}

$stmt = $pdo->prepare("SELECT id, email, security_question FROM users WHERE email = ?");
$stmt->execute([$email]);
$user = $stmt->fetch();

if (!$user) {
    header('Location: ../../HTML/forgot_password.html?error=' . urlencode('No account found with that email.'));
    exit;
}

if (empty($user['security_question'])) {
    header('Location: ../../HTML/forgot_password.html?error=' . urlencode('This account does not have a recovery question set.'));
    exit;
}

header('Location: ../../HTML/recover_password.html?email=' . urlencode($email));
exit;
