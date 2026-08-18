<?php
// features/credit_shop/topup.php
// Handle game top-up transactions (CODM, MLBB, etc.) with G2 Wallet or External Payment

require_once '../shared/db.php';
require_once '../shared/auth_helpers.php';

auto_login_from_cookie($pdo);
header('Content-Type: application/json');

if (!is_logged_in()) json_error('Not authenticated', 401);

$user_id = $_SESSION['user_id'];
$action = $_GET['action'] ?? $_POST['action'] ?? '';

// Ensure topups table exists
function ensureTopupsTable($pdo) {
    $sql = "CREATE TABLE IF NOT EXISTS topups (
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
        INDEX idx_game_name (game_name),
        INDEX idx_status (status),
        INDEX idx_created_at (created_at)
    )";
    
    try {
        $pdo->exec($sql);
    } catch (Exception $e) {
        // Table might already exist
    }
}

ensureTopupsTable($pdo);

// POST: create topup transaction
if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'topup') {
    $gameName = trim($_POST['game_name'] ?? '');
    $uid = trim($_POST['uid'] ?? '');
    $ign = trim($_POST['ign'] ?? '');
    $serverId = trim($_POST['server_id'] ?? '');
    $email = trim($_POST['email'] ?? '');
    $itemName = trim($_POST['item_name'] ?? '');
    $originalAmount = floatval($_POST['original_amount'] ?? 0);
    $discountAmount = floatval($_POST['discount_amount'] ?? 0);
    $finalAmount = floatval($_POST['final_amount'] ?? 0);
    
    if (!$gameName || !$uid || !$itemName || $finalAmount <= 0) {
        json_error('Missing or invalid required fields', 400);
    }

    $paymentMethod = trim($_POST['payment_method'] ?? 'wallet');
    $isWalletPayment = $paymentMethod === 'wallet';
    $allowedExternal = ['gcash'];
    $isExternalPayment = !$isWalletPayment && in_array($paymentMethod, $allowedExternal, true);

    if (!$isWalletPayment && !$isExternalPayment) {
        json_error('Invalid payment method', 400);
    }

    // Handle external payment files and reference
    $referenceNo = trim($_POST['reference_no'] ?? '');
    $receiptPath = null;

    if ($isExternalPayment) {
        if (!empty($_FILES['receipt']['tmp_name'])) {
            $allowedExt = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
            $ext = strtolower(pathinfo($_FILES['receipt']['name'], PATHINFO_EXTENSION));
            if (!in_array($ext, $allowedExt, true)) {
                json_error('Receipt must be an image file.', 400);
            }
            
            $filename = 'topup_receipt_' . $user_id . '_' . time() . '.' . $ext;
            $destDir = __DIR__ . '/../../assets/receipts/';
            if (!is_dir($destDir)) {
                mkdir($destDir, 0755, true);
            }
            
            if (move_uploaded_file($_FILES['receipt']['tmp_name'], $destDir . $filename)) {
                $receiptPath = 'assets/receipts/' . $filename;
            }
        }
        
        if (!$referenceNo && !$receiptPath) {
            json_error('Upload a receipt image or enter a reference number.', 400);
        }
    }

    // Check wallet balance for wallet payments
    $currentBalance = 0.0;
    if ($isWalletPayment) {
        $balanceStmt = $pdo->prepare("SELECT wallet_balance FROM users WHERE id = ?");
        $balanceStmt->execute([$user_id]);
        $balanceRow = $balanceStmt->fetch();
        $currentBalance = isset($balanceRow['wallet_balance']) ? (float) $balanceRow['wallet_balance'] : 0.0;

        if ($currentBalance < $finalAmount) {
            json_error('Insufficient wallet balance. Current: ₱' . number_format($currentBalance, 2) . ', Required: ₱' . number_format($finalAmount, 2), 400);
        }
    }

    // Begin transaction
    $pdo->beginTransaction();
    try {
        // Determine status based on payment method
        $status = $isWalletPayment ? 'completed' : 'pending';

        // Insert topup record
        $stmt = $pdo->prepare("
            INSERT INTO topups (
                user_id, game_name, uid, ign, server_id, email,
                item_name, original_amount, discount_amount, final_amount,
                payment_method, reference_no, receipt_path, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ");

        $stmt->execute([
            $user_id,
            $gameName,
            $uid,
            $ign ?: null,
            $serverId ?: null,
            $email ?: null,
            $itemName,
            $originalAmount,
            $discountAmount,
            $finalAmount,
            $paymentMethod,
            $referenceNo ?: null,
            $receiptPath,
            $status
        ]);

        $topup_id = $pdo->lastInsertId();

        // Process wallet payment
        if ($isWalletPayment) {
            $cashback = round($finalAmount * 0.05, 2);
            
            // Deduct payment and add cashback
            $updateStmt = $pdo->prepare("
                UPDATE users 
                SET wallet_balance = wallet_balance - ? + ?
                WHERE id = ?
            ");
            $updateStmt->execute([$finalAmount, $cashback, $user_id]);
        }

        $pdo->commit();

        $response = [
            'success' => true,
            'order_id' => $topup_id,
            'total' => $finalAmount,
            'status' => $status
        ];

        if ($isWalletPayment) {
            $response['cashback'] = $cashback;
            $response['remaining_balance'] = max($currentBalance - $finalAmount + $cashback, 0);
        }

        json_ok($response);

    } catch (Exception $e) {
        $pdo->rollBack();
        json_error('Top-up failed: ' . $e->getMessage(), 500);
    }
    exit;
}

// GET: user's topup history
if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'my_topups') {
    $stmt = $pdo->prepare("
        SELECT id, game_name, uid, ign, item_name, final_amount, 
               payment_method, status, created_at
        FROM topups
        WHERE user_id = ?
        ORDER BY created_at DESC
        LIMIT 50
    ");
    $stmt->execute([$user_id]);
    json_ok($stmt->fetchAll());
    exit;
}

// GET: topup detail (admin and user can view their own)
if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'detail') {
    $topup_id = intval($_GET['topup_id'] ?? 0);
    
    $stmt = $pdo->prepare("SELECT user_id FROM topups WHERE id = ?");
    $stmt->execute([$topup_id]);
    $topup = $stmt->fetch();
    
    if (!$topup || ($topup['user_id'] != $user_id && !is_admin())) {
        json_error('Forbidden', 403);
    }

    $detailStmt = $pdo->prepare("
        SELECT * FROM topups WHERE id = ?
    ");
    $detailStmt->execute([$topup_id]);
    json_ok($detailStmt->fetch());
    exit;
}

// GET: all topups (admin only)
if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'all') {
    if (!is_admin()) json_error('Forbidden', 403);

    $filter = $_GET['filter'] ?? '';
    $where = '';
    $params = [];

    if ($filter === 'pending') {
        $where = 'WHERE status = ?';
        $params[] = 'pending';
    }

    $stmt = $pdo->prepare("
        SELECT t.*, u.username, u.email as user_email
        FROM topups t
        JOIN users u ON t.user_id = u.id
        $where
        ORDER BY t.created_at DESC
        LIMIT 100
    ");
    $stmt->execute($params);
    json_ok($stmt->fetchAll());
    exit;
}

// POST: update topup status (admin only)
if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'update_status') {
    if (!is_admin()) json_error('Forbidden', 403);

    $topup_id = intval($_POST['topup_id'] ?? 0);
    $status = trim($_POST['status'] ?? '');
    $allowed = ['pending', 'completed', 'rejected'];

    if (!in_array($status, $allowed)) {
        json_error('Invalid status', 400);
    }

    $stmt = $pdo->prepare("
        UPDATE topups
        SET status = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
    ");
    $stmt->execute([$status, $topup_id]);

    // If completed and was pending, add balance if it was external payment
    if ($status === 'completed') {
        $topupStmt = $pdo->prepare("
            SELECT user_id, final_amount, payment_method FROM topups WHERE id = ?
        ");
        $topupStmt->execute([$topup_id]);
        $topup = $topupStmt->fetch();

        if ($topup && $topup['payment_method'] !== 'wallet') {
            // Add cashback for external payments when approved
            $cashback = round($topup['final_amount'] * 0.05, 2);
            $pdo->prepare("
                UPDATE users SET wallet_balance = wallet_balance + ? WHERE id = ?
            ")->execute([$cashback, $topup['user_id']]);
        }
    }

    json_ok(['success' => true, 'topup_id' => $topup_id, 'status' => $status]);
    exit;
}

json_error('Invalid action', 400);
?>
