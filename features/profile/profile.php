<?php
// features/profile/profile.php
// Actions: get, update, change_password, set_avatar
require_once '../shared/db.php';
require_once '../shared/auth_helpers.php';

auto_login_from_cookie($pdo);
header('Content-Type: application/json');

if (!is_logged_in()) json_error('Not authenticated', 401);

$user_id = $_SESSION['user_id'];
$action  = $_GET['action'] ?? $_POST['action'] ?? '';

// GET: profile info + stats + recent orders
if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'get') {
    try {
        $pdo->exec("CREATE TABLE IF NOT EXISTS topups (
            id INT PRIMARY KEY AUTO_INCREMENT,
            user_id INT NOT NULL,
            game_name VARCHAR(100) NOT NULL,
            uid VARCHAR(50) NOT NULL,
            ign VARCHAR(100),
            server_id VARCHAR(50),
            email VARCHAR(100),
            item_name VARCHAR(100) NOT NULL,
            original_amount DECIMAL(10,2) NOT NULL,
            discount_amount DECIMAL(10,2) DEFAULT 0,
            final_amount DECIMAL(10,2) NOT NULL,
            payment_method VARCHAR(50) NOT NULL DEFAULT 'wallet',
            reference_no VARCHAR(100),
            receipt_path VARCHAR(255),
            status VARCHAR(50) DEFAULT 'pending',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            INDEX idx_user_id (user_id),
            INDEX idx_status (status),
            INDEX idx_created_at (created_at)
        )");
    } catch (Exception $e) {}

    $stmt = $pdo->prepare("SELECT id, username, email, role, avatar_path, created_at FROM users WHERE id = ?");
    $stmt->execute([$user_id]);
    $user = $stmt->fetch();
    if (!$user) json_error('User not found', 404);

    $statsStmt = $pdo->prepare("
        SELECT
            ((SELECT COUNT(*) FROM orders WHERE user_id = ?) + (SELECT COUNT(*) FROM topups WHERE user_id = ?)) AS total_orders,
            (COALESCE((SELECT SUM(total_price) FROM orders WHERE user_id = ?), 0) + COALESCE((SELECT SUM(final_amount) FROM topups WHERE user_id = ?), 0)) AS total_spent,
            ((SELECT SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) FROM orders WHERE user_id = ?) + (SELECT SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) FROM topups WHERE user_id = ?)) AS completed_orders,
            ((SELECT SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) FROM orders WHERE user_id = ?) + (SELECT SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) FROM topups WHERE user_id = ?)) AS pending_orders
    ");
    $statsStmt->execute([$user_id, $user_id, $user_id, $user_id, $user_id, $user_id, $user_id, $user_id]);

    $recentStmt = $pdo->prepare("
        SELECT * FROM (
            SELECT o.id, o.total_price AS total_price, o.status, o.created_at,
                   COUNT(oi.id) AS item_count,
                   'order' AS transaction_type,
                   GROUP_CONCAT(g.title ORDER BY g.title SEPARATOR ', ') AS game_titles
            FROM orders o
            JOIN order_items oi ON o.id = oi.order_id
            JOIN games g ON oi.game_id = g.id
            WHERE o.user_id = ?
            GROUP BY o.id

            UNION ALL

            SELECT t.id, t.final_amount AS total_price, t.status, t.created_at,
                   1 AS item_count,
                   'topup' AS transaction_type,
                   CONCAT(t.game_name, ' - ', t.item_name) AS game_titles
            FROM topups t
            WHERE t.user_id = ?
        ) combined
        ORDER BY created_at DESC
        LIMIT 3
    ");
    $recentStmt->execute([$user_id, $user_id]);

    echo json_encode([
        'user'          => $user,
        'stats'         => $statsStmt->fetch(),
        'recent_orders' => $recentStmt->fetchAll(),
    ]);
    exit;
}

// POST: update username/email
if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'update') {
    $username = trim($_POST['username'] ?? '');
    $email    = trim($_POST['email']    ?? '');

    if (strlen($username) < 3 || strlen($username) > 50) json_error('Username must be 3–50 characters.');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL))       json_error('Invalid email address.');

    $check = $pdo->prepare("SELECT id FROM users WHERE (email = ? OR username = ?) AND id != ?");
    $check->execute([$email, $username, $user_id]);
    if ($check->fetch()) json_error('Username or email already taken.');

    $pdo->prepare("UPDATE users SET username = ?, email = ? WHERE id = ?")->execute([$username, $email, $user_id]);
    $_SESSION['username'] = $username;
    json_ok(['username' => $username]);
}

// POST: change password
if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'change_password') {
    $current = $_POST['current_password']  ?? '';
    $new     = $_POST['new_password']      ?? '';
    $confirm = $_POST['confirm_password']  ?? '';

    if (strlen($new) < 6)      json_error('New password must be at least 6 characters.');
    if ($new !== $confirm)     json_error('New passwords do not match.');

    $stmt = $pdo->prepare("SELECT password FROM users WHERE id = ?");
    $stmt->execute([$user_id]);
    $user = $stmt->fetch();
    if (!$user || !password_verify($current, $user['password'])) json_error('Current password is incorrect.');

    $pdo->prepare("UPDATE users SET password = ? WHERE id = ?")->execute([password_hash($new, PASSWORD_DEFAULT), $user_id]);
    json_ok();
}

// POST: set a default preset avatar (no file upload)
if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'set_avatar') {
    $preset  = $_POST['avatar_preset'] ?? '';
    $allowed = ['jett', 'neon', 'tejo', 'omen', 'dogGhost', 'dogJackal', 'dogArmy', 'catGranger', 'catAlucard', 'catGusion'];

    if (!in_array($preset, $allowed, true)) json_error('Invalid avatar preset.');

    $avatar_path = 'preset:' . $preset;
    $pdo->prepare("UPDATE users SET avatar_path = ? WHERE id = ?")->execute([$avatar_path, $user_id]);
    $_SESSION['avatar_path'] = $avatar_path;

    json_ok(['avatar_path' => $avatar_path]);
}

json_error('Unknown action');