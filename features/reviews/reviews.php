<?php
// features/reviews/reviews.php
// Supports: get_reviews_by_game (per‑game), get_all_reviews (service), add_review, delete_review
require_once '../shared/db.php';
require_once '../shared/auth_helpers.php';

auto_login_from_cookie($pdo);
header('Content-Type: application/json');

$action = $_GET['action'] ?? $_POST['action'] ?? '';

// GET: all reviews (service – no game_id)
if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'get_all_reviews') {
    $stmt = $pdo->query("
        SELECT r.id, r.rating, r.comment, r.created_at,
               u.username, u.avatar_path
        FROM reviews r
        JOIN users u ON r.user_id = u.id
        WHERE r.game_id IS NULL
        ORDER BY r.created_at DESC
    ");
    echo json_encode($stmt->fetchAll());
    exit;
}

// GET: reviews for a specific game
if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'get_reviews_by_game') {
    $game_id = intval($_GET['game_id'] ?? 0);
    if ($game_id < 1) json_error('Invalid game ID');

    $stmt = $pdo->prepare("
        SELECT r.id, r.rating, r.comment, r.created_at,
               u.username, u.avatar_path
        FROM reviews r
        JOIN users u ON r.user_id = u.id
        WHERE r.game_id = ?
        ORDER BY r.created_at DESC
    ");
    $stmt->execute([$game_id]);
    echo json_encode($stmt->fetchAll());
    exit;
}

// POST: add a review (requires ownership check for game reviews)
if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'add_review') {
    if (!is_logged_in()) json_error('Not authenticated', 401);

    $user_id = $_SESSION['user_id'];
    $game_id = intval($_POST['game_id'] ?? 0);
    $rating  = intval($_POST['rating']  ?? 0);
    $comment = trim($_POST['comment']   ?? '');

    if ($rating < 1 || $rating > 5) json_error('Rating must be between 1 and 5');
    if (strlen($comment) > 1000)    json_error('Comment too long (max 1000 chars)');

    // If game_id is 0, it's a service review; else it's a game review.
    if ($game_id > 0) {
        // Check ownership
        $owns = $pdo->prepare("SELECT id FROM user_library WHERE user_id = ? AND game_id = ?");
        $owns->execute([$user_id, $game_id]);
        if (!$owns->fetch()) json_error('You must own this game to review it', 403);
    }

    // Upsert – one review per user per game (or one service review per user)
    $stmt = $pdo->prepare("
        INSERT INTO reviews (user_id, game_id, rating, comment)
        VALUES (?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE rating = VALUES(rating), comment = VALUES(comment)
    ");
    // The UNIQUE KEY should be (user_id, game_id) – if game_id is NULL, it's service review.
    // For service reviews, game_id = NULL, but MySQL UNIQUE doesn't treat NULL as equal,
    // so we need to handle that separately: delete existing service review first.
    if ($game_id === 0) {
        $pdo->prepare("DELETE FROM reviews WHERE user_id = ? AND game_id IS NULL")->execute([$user_id]);
        $stmt = $pdo->prepare("INSERT INTO reviews (user_id, game_id, rating, comment) VALUES (?, NULL, ?, ?)");
        $stmt->execute([$user_id, $rating, $comment]);
    } else {
        $stmt->execute([$user_id, $game_id, $rating, $comment]);
    }

    json_ok(['message' => 'Review saved']);
}

// DELETE: delete a review (admin only)
if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'delete_review') {
    if (!is_admin()) json_error('Forbidden', 403);
    $review_id = intval($_POST['review_id'] ?? 0);
    if ($review_id < 1) json_error('Invalid review ID');
    $pdo->prepare("DELETE FROM reviews WHERE id = ?")->execute([$review_id]);
    json_ok();
}

json_error('Unknown action');