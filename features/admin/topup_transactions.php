<?php
// features/admin/topup_transactions.php
// Admin-only endpoints for wallet top-up (GCash) approval and history
// Table: topup_transactions
// Columns: id, user_id, reference_no, payment_method, amount, status, receipt_path, created_at

require_once '../shared/db.php';
require_once '../shared/auth_helpers.php';

auto_login_from_cookie($pdo);
header('Content-Type: application/json');

if (!is_logged_in()) {
    http_response_code(401);
    echo json_encode(['success' => false, 'error' => 'Not authenticated']);
    exit;
}

if (!is_admin()) {
    http_response_code(403);
    echo json_encode(['success' => false, 'error' => 'Forbidden']);
    exit;
}

$action = $_GET['action'] ?? $_POST['action'] ?? '';

if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'get_pending') {
    $stmt = $pdo->prepare(
        "SELECT t.id, t.user_id, u.username, u.email as user_email, t.amount,
                t.status, t.payment_method, t.reference_no, t.receipt_path, t.created_at
         FROM topup_transactions t
         JOIN users u ON u.id = t.user_id
         WHERE t.status = 'pending'
         ORDER BY t.created_at DESC"
    );
    $stmt->execute();
    echo json_encode($stmt->fetchAll());
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'get_all') {
    $sql = "SELECT t.id, t.user_id, u.username, u.email as user_email, t.amount,
                   t.status, t.payment_method, t.reference_no, t.receipt_path, t.created_at
            FROM topup_transactions t
            JOIN users u ON u.id = t.user_id
            WHERE 1=1";
    $params = [];

    if (!empty($_GET['status'])) {
        $sql .= ' AND t.status = ?';
        $params[] = $_GET['status'];
    }

    if (!empty($_GET['user'])) {
        $sql .= ' AND (u.username LIKE ? OR u.email LIKE ?)';
        $term = '%' . trim($_GET['user']) . '%';
        $params[] = $term;
        $params[] = $term;
    }

    $sql .= ' ORDER BY t.created_at DESC';
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    echo json_encode($stmt->fetchAll());
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'approve') {
    $id = intval($_POST['id'] ?? 0);
    if ($id <= 0) {
        json_error('Invalid transaction id', 400);
    }

    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare("SELECT user_id, amount, status, payment_method FROM topup_transactions WHERE id = ?");
        $stmt->execute([$id]);
        $txn = $stmt->fetch();

        if (!$txn) {
            throw new Exception('Top-up not found');
        }

        if ($txn['status'] === 'completed') {
            $pdo->commit();
            echo json_encode(['success' => true, 'message' => 'Already completed']);
            exit;
        }

        if ($txn['status'] === 'rejected') {
            throw new Exception('Top-up was already rejected');
        }

        $updateStmt = $pdo->prepare("UPDATE topup_transactions SET status = 'completed' WHERE id = ? AND status = 'pending'");
        $updateStmt->execute([$id]);
        if ($updateStmt->rowCount() === 0) {
            throw new Exception('Top-up is no longer pending');
        }

        // Credit the wallet with the top-up amount now that it's verified
        $walletStmt = $pdo->prepare("UPDATE users SET wallet_balance = wallet_balance + ? WHERE id = ?");
        $walletStmt->execute([$txn['amount'], $txn['user_id']]);

        $pdo->commit();
        echo json_encode(['success' => true, 'status' => 'completed']);
        exit;
    } catch (Exception $e) {
        $pdo->rollBack();
        json_error($e->getMessage(), 400);
    }
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'reject') {
    $id = intval($_POST['id'] ?? 0);
    if ($id <= 0) {
        json_error('Invalid transaction id', 400);
    }

    $stmt = $pdo->prepare("UPDATE topup_transactions SET status = 'rejected' WHERE id = ? AND status = 'pending'");
    $stmt->execute([$id]);

    if ($stmt->rowCount() === 0) {
        json_error('Top-up is no longer pending', 400);
    }

    echo json_encode(['success' => true, 'status' => 'rejected']);
    exit;
}

json_error('Unknown action');