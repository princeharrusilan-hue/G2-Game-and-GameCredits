<?php
// features/wallet/wallet.php
// Actions: get, topup
//
// NOTE: This endpoint now uses `topup_transactions` for wallet top-up records.
// Table columns supported by this endpoint:
//   id, user_id, reference_no, payment_method, amount, status,
//   receipt_path, created_at
// The `users` table is expected to include a `wallet_balance` decimal column.

require_once '../shared/db.php';
require_once '../shared/auth_helpers.php';

auto_login_from_cookie($pdo);
header('Content-Type: application/json');

if (!is_logged_in()) json_error('Not authenticated', 401);

$user_id = $_SESSION['user_id'];
$action  = $_GET['action'] ?? $_POST['action'] ?? '';

// GET: wallet balance + transaction history
if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'get') {
    $stmt = $pdo->prepare("SELECT wallet_balance FROM users WHERE id = ?");
    $stmt->execute([$user_id]);
    $user = $stmt->fetch();
    if (!$user) json_error('User not found', 404);

    $txStmt = $pdo->prepare("
        SELECT id, reference_no, payment_method AS method, amount, status, created_at, 'topup' AS type
        FROM topup_transactions
        WHERE user_id = ?
        ORDER BY created_at DESC
        LIMIT 20
    ");
    $txStmt->execute([$user_id]);

    echo json_encode([
        'balance'      => (float) $user['wallet_balance'],
        'transactions' => $txStmt->fetchAll(),
    ]);
    exit;
}

// POST: submit a GCash top-up for admin verification (does NOT credit balance yet)
if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'topup') {
    $amount    = (float) ($_POST['amount'] ?? 0);
    $method    = trim($_POST['method'] ?? 'gcash');
    $reference = trim($_POST['reference_no'] ?? '');

    if ($amount <= 0) json_error('Please enter a valid amount.');

    $receiptPath = null;
    if (!empty($_FILES['receipt']['tmp_name'])) {
        $ext = strtolower(pathinfo($_FILES['receipt']['name'], PATHINFO_EXTENSION));
        $allowedExt = ['jpg', 'jpeg', 'png', 'webp'];
        if (!in_array($ext, $allowedExt, true)) json_error('Receipt must be an image file.');

        $filename = 'receipt_' . $user_id . '_' . time() . '.' . $ext;
        $destDir  = __DIR__ . '/../../assets/receipts/';
        if (!is_dir($destDir)) mkdir($destDir, 0755, true);

        if (move_uploaded_file($_FILES['receipt']['tmp_name'], $destDir . $filename)) {
            $receiptPath = 'assets/receipts/' . $filename;
        }
    }

    if (!$reference && !$receiptPath) {
        json_error('Upload a receipt image or enter a reference number.');
    }

    $stmt = $pdo->prepare("
        INSERT INTO topup_transactions (user_id, reference_no, payment_method, amount, status, receipt_path, created_at)
        VALUES (?, ?, ?, ?, 'pending', ?, NOW())
    ");
    $stmt->execute([$user_id, $reference ?: null, $method, $amount, $receiptPath]);

    // Balance is intentionally NOT updated here — an admin must verify the
    // payment from the admin dashboard, which should then run:
    //   UPDATE topup_transactions SET status = 'completed' WHERE id = ?;
    //   UPDATE users SET wallet_balance = wallet_balance + ? WHERE id = ?;

    json_ok(['status' => 'pending']);
}

json_error('Unknown action');