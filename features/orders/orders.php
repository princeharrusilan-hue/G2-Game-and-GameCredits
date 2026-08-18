<?php
// features/orders/orders.php
// Actions: my_orders, all (admin), detail, checkout, update_status (admin)
require_once '../shared/db.php';
require_once '../shared/auth_helpers.php';

auto_login_from_cookie($pdo);
header('Content-Type: application/json');

if (!is_logged_in()) json_error('Not authenticated', 401);

$user_id = $_SESSION['user_id'];
$action  = $_GET['action'] ?? $_POST['action'] ?? '';

function ensureOrderPaymentColumns($pdo) {
    $checks = [
        'payment_method' => "ALTER TABLE orders ADD COLUMN payment_method VARCHAR(50) NOT NULL DEFAULT 'wallet' AFTER status",
        'reference_no' => "ALTER TABLE orders ADD COLUMN reference_no VARCHAR(100) DEFAULT NULL AFTER payment_method",
        'receipt_path' => "ALTER TABLE orders ADD COLUMN receipt_path VARCHAR(255) DEFAULT NULL AFTER reference_no"
    ];

    foreach ($checks as $column => $sql) {
        $stmt = $pdo->query("SHOW COLUMNS FROM orders LIKE '$column'");
        if ($stmt->fetch()) {
            continue;
        }

        try {
            $pdo->exec($sql);
        } catch (Exception $e) {
            // Ignore if the column already exists due to a race or different schema state.
        }
    }
}

ensureOrderPaymentColumns($pdo);

// GET: current user's orders and top-ups
if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'my_orders') {
    // Create topups table if doesn't exist
    $topupSql = "CREATE TABLE IF NOT EXISTS topups (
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
    )";
    try {
        $pdo->exec($topupSql);
    } catch (Exception $e) {}

    // UNION: orders and topups
    $stmt = $pdo->prepare("
    (
        SELECT o.id, o.total_price AS total_price, o.total_price AS final_amount, o.status, o.created_at, 
               o.payment_method, o.reference_no, o.receipt_path,
               COUNT(oi.id) AS item_count,
               GROUP_CONCAT(g.title ORDER BY g.title SEPARATOR ', ') AS game_titles,
               'order' AS transaction_type
        FROM orders o
        JOIN order_items oi ON o.id = oi.order_id
        JOIN games g ON oi.game_id = g.id
        WHERE o.user_id = ?
        GROUP BY o.id
    )
    UNION ALL
    (
        SELECT id, final_amount AS total_price, final_amount AS final_amount, status, created_at,
               payment_method, reference_no, receipt_path,
               1 AS item_count,
               CONCAT(game_name, ' - ', item_name) AS game_titles,
               'topup' AS transaction_type
        FROM topups
        WHERE user_id = ?
    )
    ORDER BY created_at DESC
    ");
    $stmt->execute([$user_id, $user_id]);
    $rows = $stmt->fetchAll();
    echo json_encode($rows);
    exit;
}

// GET: single order detail (user sees own, admin sees all)
if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'detail') {
    $order_id = intval($_GET['order_id'] ?? 0);
    $type = $_GET['type'] ?? 'order'; // 'order' or 'topup'

    if ($type === 'topup') {
        // Handle topup detail
        $stmt = $pdo->prepare("SELECT user_id FROM topups WHERE id = ?");
        $stmt->execute([$order_id]);
        $topup = $stmt->fetch();
        
        if (!$topup || ($topup['user_id'] != $user_id && !is_admin())) {
            json_error('Forbidden', 403);
        }

        $detailStmt = $pdo->prepare("SELECT * FROM topups WHERE id = ?");
        $detailStmt->execute([$order_id]);
        $topupData = $detailStmt->fetch();
        
        echo json_encode([
            'type' => 'topup',
            'data' => $topupData,
            'items' => [[
                'title' => $topupData['game_name'],
                'item_name' => $topupData['item_name'],
                'quantity' => 1,
                'price' => $topupData['final_amount']
            ]]
        ]);
    } else {
        // Handle regular order detail
        $ownerCheck = $pdo->prepare("SELECT user_id FROM orders WHERE id = ?");
        $ownerCheck->execute([$order_id]);
        $order = $ownerCheck->fetch();
        if (!$order || ($order['user_id'] != $user_id && !is_admin())) {
            json_error('Forbidden', 403);
        }
        $stmt = $pdo->prepare("
            SELECT oi.quantity, oi.price, g.title, g.image_url, g.image_path
            FROM order_items oi
            JOIN games g ON oi.game_id = g.id
            WHERE oi.order_id = ?
        ");
        $stmt->execute([$order_id]);
        $rows = $stmt->fetchAll();
        if (isset($_GET['include_meta']) && $_GET['include_meta'] === '1') {
            $metaStmt = $pdo->prepare("SELECT id, user_id, total_price, status, created_at, payment_method, reference_no, receipt_path FROM orders WHERE id = ?");
            $metaStmt->execute([$order_id]);
            $orderMeta = $metaStmt->fetch();
            echo json_encode(['order' => $orderMeta, 'items' => $rows, 'type' => 'order']);
        } else {
            echo json_encode($rows);
        }
    }
    exit;
}

// GET: all orders and topups — admin only
if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'all') {
    if (!is_admin()) json_error('Forbidden', 403);

    $paymentColumnStmt = $pdo->query("SHOW COLUMNS FROM orders LIKE 'payment_method'");
    $referenceColumnStmt = $pdo->query("SHOW COLUMNS FROM orders LIKE 'reference_no'");
    $receiptColumnStmt = $pdo->query("SHOW COLUMNS FROM orders LIKE 'receipt_path'");

    $selectExtras = [];
    if ($paymentColumnStmt->fetch()) {
        $selectExtras[] = 'o.payment_method';
    }
    if ($referenceColumnStmt->fetch()) {
        $selectExtras[] = 'o.reference_no';
    }
    if ($receiptColumnStmt->fetch()) {
        $selectExtras[] = 'o.receipt_path';
    }

    $extraSql = $selectExtras ? ', ' . implode(', ', $selectExtras) : '';
    
    $stmt = $pdo->query("
    (
        SELECT o.id, o.total_price AS total_price, o.total_price AS final_amount, o.status, o.created_at,
               o.payment_method, o.reference_no, o.receipt_path,
               u.username, u.email, u.avatar_path,
               COUNT(oi.id) AS item_count,
               GROUP_CONCAT(g.title ORDER BY g.title SEPARATOR ', ') AS game_titles,
               'order' AS transaction_type
        FROM orders o
        JOIN users u ON o.user_id = u.id
        JOIN order_items oi ON o.id = oi.order_id
        JOIN games g ON oi.game_id = g.id
        GROUP BY o.id
    )
    UNION ALL
    (
        SELECT t.id, t.final_amount AS total_price, t.final_amount AS final_amount, t.status, t.created_at,
               t.payment_method, t.reference_no, t.receipt_path,
               u.username, u.email, u.avatar_path,
               1 AS item_count,
               CONCAT(t.game_name, ' - ', t.item_name) AS game_titles,
               'topup' AS transaction_type
        FROM topups t
        JOIN users u ON t.user_id = u.id
    )
    ORDER BY created_at DESC
    ");
    echo json_encode($stmt->fetchAll());
    exit;
}

// POST: checkout
if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'checkout') {
    $gameId = intval($_POST['game_id'] ?? 0);
    if ($gameId > 0) {
        $stmt = $pdo->prepare("
            SELECT g.id AS game_id, 1 AS quantity, g.price
            FROM games g
            LEFT JOIN user_library ul ON ul.user_id = ? AND ul.game_id = g.id
            WHERE g.id = ? AND ul.game_id IS NULL
        ");
        $stmt->execute([$user_id, $gameId]);
        $items = $stmt->fetchAll();
        if (empty($items)) {
            json_error('Game not found or already owned.');
        }
    } else {
        $stmt = $pdo->prepare("
            SELECT c.game_id, c.quantity, g.price
            FROM cart c
            JOIN games g ON c.game_id = g.id
            LEFT JOIN user_library ul ON ul.user_id = ? AND ul.game_id = c.game_id
            WHERE c.user_id = ? AND ul.game_id IS NULL
        ");
        $stmt->execute([$user_id, $user_id]);
        $items = $stmt->fetchAll();

        if (empty($items)) json_error('Cart is empty');
    }

    $total = array_reduce($items, fn($carry, $i) => $carry + ($i['price'] * $i['quantity']), 0);

    $paymentMethod = trim($_POST['payment_method'] ?? 'wallet');
    $isWalletPayment = $paymentMethod === 'wallet';
    $allowedExternal = ['gcash'];
    $isExternalPayment = !$isWalletPayment && in_array($paymentMethod, $allowedExternal, true);

    if (!$isWalletPayment && !$isExternalPayment) {
        json_error('Invalid payment method', 400);
    }

    $referenceNo = trim($_POST['reference_no'] ?? '');
    $receiptPath = null;
    if ($isExternalPayment) {
        if (!empty($_FILES['receipt']['tmp_name'])) {
            $allowedExt = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
            $ext = strtolower(pathinfo($_FILES['receipt']['name'], PATHINFO_EXTENSION));
            if (!in_array($ext, $allowedExt, true)) {
                json_error('Receipt must be an image file.');
            }
            $filename = 'order_receipt_' . $user_id . '_' . time() . '.' . $ext;
            $destDir = __DIR__ . '/../../assets/receipts/';
            if (!is_dir($destDir)) {
                mkdir($destDir, 0755, true);
            }
            if (move_uploaded_file($_FILES['receipt']['tmp_name'], $destDir . $filename)) {
                $receiptPath = 'assets/receipts/' . $filename;
            }
        }
        if (!$referenceNo && !$receiptPath) {
            json_error('Upload a receipt image or enter a reference number.');
        }
    }

    $currentBalance = 0.0;
    if ($isWalletPayment) {
        $balanceStmt = $pdo->prepare("SELECT wallet_balance FROM users WHERE id = ?");
        $balanceStmt->execute([$user_id]);
        $balanceRow = $balanceStmt->fetch();
        $currentBalance = isset($balanceRow['wallet_balance']) ? (float) $balanceRow['wallet_balance'] : 0.0;

        if ($currentBalance < $total) {
            json_error('Insufficient wallet balance. Current: ₱' . number_format($currentBalance, 2) . ', Required: ₱' . number_format($total, 2), 400);
        }
    }

    $paymentMethodColumnExists = false;
    $referenceColumnExists = false;
    $receiptColumnExists = false;

    $paymentColumnStmt = $pdo->query("SHOW COLUMNS FROM orders LIKE 'payment_method'");
    if ($paymentColumnStmt->fetch()) {
        $paymentMethodColumnExists = true;
    }
    $referenceColumnStmt = $pdo->query("SHOW COLUMNS FROM orders LIKE 'reference_no'");
    if ($referenceColumnStmt->fetch()) {
        $referenceColumnExists = true;
    }
    $receiptColumnStmt = $pdo->query("SHOW COLUMNS FROM orders LIKE 'receipt_path'");
    if ($receiptColumnStmt->fetch()) {
        $receiptColumnExists = true;
    }

    $pdo->beginTransaction();
    try {
        $orderStatus = $isWalletPayment ? 'completed' : 'pending';
        $columns = ['user_id', 'total_price', 'status'];
        $placeholders = ['?', '?', '?'];
        $params = [$user_id, $total, $orderStatus];

        if ($paymentMethodColumnExists) {
            $columns[] = 'payment_method';
            $placeholders[] = '?';
            $params[] = $paymentMethod;
        }
        if (isset($referenceColumnExists) && $referenceColumnExists) {
            $columns[] = 'reference_no';
            $placeholders[] = '?';
            $params[] = $referenceNo ?: null;
        }
        if (isset($receiptColumnExists) && $receiptColumnExists) {
            $columns[] = 'receipt_path';
            $placeholders[] = '?';
            $params[] = $receiptPath;
        }

        $sql = sprintf("INSERT INTO orders (%s) VALUES (%s)", implode(', ', $columns), implode(', ', $placeholders));
        $pdo->prepare($sql)->execute($params);
        $order_id = $pdo->lastInsertId();

        $itemStmt = $pdo->prepare("INSERT INTO order_items (order_id, game_id, quantity, price) VALUES (?, ?, ?, ?)");
        foreach ($items as $item) {
            $itemStmt->execute([$order_id, $item['game_id'], 1, $item['price']]);
        }

        if ($isWalletPayment) {
            $libStmt = $pdo->prepare("INSERT IGNORE INTO user_library (user_id, game_id) VALUES (?, ?)");
            foreach ($items as $item) {
                $libStmt->execute([$user_id, $item['game_id']]);
            }

            $cashback = round($total * 0.05, 2);
            $pdo->prepare("UPDATE users SET wallet_balance = wallet_balance - ? + ? WHERE id = ?")
                ->execute([$total, $cashback, $user_id]);
        }

        if ($gameId > 0) {
            $deleteStmt = $pdo->prepare("DELETE FROM cart WHERE user_id = ? AND game_id = ?");
            foreach ($items as $item) {
                $deleteStmt->execute([$user_id, $item['game_id']]);
            }
        } else {
            $pdo->prepare("DELETE FROM cart WHERE user_id = ?")->execute([$user_id]);
        }
        $pdo->commit();

        $response = ['order_id' => $order_id, 'total' => $total];
        if ($isWalletPayment) {
            $response['cashback'] = $cashback;
            $response['remaining_balance'] = max($currentBalance - $total + $cashback, 0);
        }

        json_ok($response);
    } catch (Exception $e) {
        $pdo->rollBack();
        json_error('Checkout failed: ' . $e->getMessage(), 500);
    }
}

// POST: update order or topup status — admin only
if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'update_status') {
    if (!is_admin()) json_error('Forbidden', 403);

    $order_id = intval($_POST['order_id'] ?? 0);
    $type = $_POST['type'] ?? 'order'; // 'order' or 'topup'
    $status   = $_POST['status'] ?? '';
    $allowed  = ['pending', 'processing', 'completed', 'cancelled'];
    if (!in_array($status, $allowed)) json_error('Invalid status');

    if ($type === 'topup') {
        // Handle topup status update
        $curr = $pdo->prepare("SELECT status, user_id, final_amount, payment_method FROM topups WHERE id = ?");
        $curr->execute([$order_id]);
        $currentTopup = $curr->fetch();
        if (!$currentTopup) json_error('Topup not found', 404);

        $pdo->prepare("UPDATE topups SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")->execute([$status, $order_id]);

        // Add cashback for external payments when approved
        if ($status === 'completed' && $currentTopup['payment_method'] !== 'wallet') {
            $cashback = round($currentTopup['final_amount'] * 0.05, 2);
            $pdo->prepare("UPDATE users SET wallet_balance = wallet_balance + ? WHERE id = ?")
                ->execute([$cashback, $currentTopup['user_id']]);
        }
    } else {
        // Handle regular order status update
        $curr = $pdo->prepare("SELECT status, user_id FROM orders WHERE id = ?");
        $curr->execute([$order_id]);
        $currentOrder = $curr->fetch();
        if (!$currentOrder) json_error('Order not found', 404);

        $pdo->prepare("UPDATE orders SET status = ? WHERE id = ?")->execute([$status, $order_id]);

        // Auto-add games to library when marked completed
        if ($status === 'completed' && $currentOrder['status'] !== 'completed') {
            $order_user_id = (int) $currentOrder['user_id'];
            $gamesStmt = $pdo->prepare("SELECT game_id FROM order_items WHERE order_id = ?");
            $gamesStmt->execute([$order_id]);
            $libStmt = $pdo->prepare("INSERT IGNORE INTO user_library (user_id, game_id) VALUES (?, ?)");
            foreach ($gamesStmt->fetchAll() as $game) {
                $libStmt->execute([$order_user_id, $game['game_id']]);
            }
        }
    }

    json_ok();
}

json_error('Unknown action');
