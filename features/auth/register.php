<?php
require_once '../shared/db.php';
require_once '../shared/auth_helpers.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: ../../HTML/register.html');
    exit;
}

$username = trim($_POST['username'] ?? '');
$email    = trim($_POST['email']    ?? '');
$password = $_POST['password']      ?? '';
$confirm  = $_POST['confirm']       ?? '';
$securityQuestion = trim($_POST['security_question'] ?? '');
$securityAnswer = trim($_POST['security_answer'] ?? '');

$errors = [];

if (strlen($username) < 3 || strlen($username) > 50) $errors[] = "Username must be 3–50 characters.";
if (!filter_var($email, FILTER_VALIDATE_EMAIL))       $errors[] = "Invalid email address.";
if ($securityQuestion === '')                         $errors[] = "Please select a recovery question.";
if (strlen($securityAnswer) < 2)                      $errors[] = "Recovery answer must be at least 2 characters.";
if (strlen($password) < 6)                            $errors[] = "Password must be at least 6 characters.";
if ($password !== $confirm)                           $errors[] = "Passwords do not match.";

if (!empty($errors)) {
    header("Location: ../../HTML/register.html?error=" . urlencode(implode(' | ', $errors)));
    exit;
}

$stmt = $pdo->prepare("SELECT id FROM users WHERE email = ? OR username = ?");
$stmt->execute([$email, $username]);
if ($stmt->fetch()) {
    header("Location: ../../HTML/register.html?error=" . urlencode("Email or username already taken."));
    exit;
}

$columnsStmt = $pdo->query("SHOW COLUMNS FROM users");
$columns = [];
while ($column = $columnsStmt->fetch()) {
    $columns[] = $column['Field'];
}

if (!in_array('security_question', $columns, true)) {
    $pdo->exec("ALTER TABLE users ADD COLUMN security_question VARCHAR(255) DEFAULT NULL");
}
if (!in_array('security_answer', $columns, true)) {
    $pdo->exec("ALTER TABLE users ADD COLUMN security_answer VARCHAR(255) DEFAULT NULL");
}

$hash = password_hash($password, PASSWORD_DEFAULT);
$securityAnswerHash = password_hash($securityAnswer, PASSWORD_DEFAULT);
$pdo->prepare("INSERT INTO users (username, email, password, security_question, security_answer, role) VALUES (?, ?, ?, ?, ?, 'user')")
    ->execute([$username, $email, $hash, $securityQuestion, $securityAnswerHash]);

header("Location: ../../HTML/login.html?success=" . urlencode("Account created! Please log in."));
exit;
