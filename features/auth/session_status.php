<?php
// features/auth/session_status.php
require_once '../shared/db.php';
require_once '../shared/auth_helpers.php';

auto_login_from_cookie($pdo);
header('Content-Type: application/json');

if (!isset($_SESSION['user_id'])) {
    echo json_encode(['logged_in' => false]);
    exit;
}

// Get user data including avatar_path
$stmt = $pdo->prepare("SELECT username, email, role, avatar_path FROM users WHERE id = ?");
$stmt->execute([$_SESSION['user_id']]);
$user = $stmt->fetch();

if ($user) {
    $avatarPath = $user['avatar_path'] ?? ($_SESSION['avatar_path'] ?? null);
    if ($avatarPath) {
        $_SESSION['avatar_path'] = $avatarPath;
    }

    echo json_encode([
        'logged_in'   => true,
        'username'    => $user['username'],
        'email'       => $user['email'],
        'role'        => $user['role'],
        'avatar_path' => $avatarPath
    ]);
} else {
    // User not found in DB but session exists - clear session
    session_destroy();
    echo json_encode(['logged_in' => false]);
}