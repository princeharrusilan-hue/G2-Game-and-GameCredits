<?php
require_once '../shared/db.php';
require_once '../shared/auth_helpers.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: ../../HTML/forgot_password.html');
    exit;
}

$email = trim($_POST['email'] ?? '');
$newPassword = $_POST['new_password'] ?? '';
$confirmPassword = $_POST['confirm_password'] ?? '';

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    header('Location: ../../HTML/forgot_password.html?error=' . urlencode('Invalid email.'));
    exit;
}

if (strlen($newPassword) < 6) {
    header('Location: ../../HTML/reset_password.html?email=' . urlencode($email) . '&error=' . urlencode('Password must be at least 6 characters.'));
    exit;
}

if ($newPassword !== $confirmPassword) {
    header('Location: ../../HTML/reset_password.html?email=' . urlencode($email) . '&error=' . urlencode('Passwords do not match.'));
    exit;
}

$hashed = password_hash($newPassword, PASSWORD_DEFAULT);
$pdo->prepare("UPDATE users SET password = ? WHERE email = ?")->execute([$hashed, $email]);

header('Location: ../../HTML/login.html?success=' . urlencode('Password reset successfully. Please log in with your new password.'));
exit;
