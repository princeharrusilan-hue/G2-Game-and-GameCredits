<?php
// features/admin/claim_promo.php
// Handle promo claim for users

header('Content-Type: application/json');
session_start();
require '../shared/auth_helpers.php';
require '../shared/db.php';

if (!is_logged_in($_SESSION)) {
    http_response_code(401);
    exit(json_encode(['error' => 'Not logged in']));
}

$user_id = $_SESSION['user_id'];
$action = $_POST['action'] ?? null;

switch ($action) {
    case 'check_available':
        check_available_promos();
        break;
    case 'claim':
        claim_promo();
        break;
    case 'get_claimed':
        get_claimed_promos();
        break;
    default:
        http_response_code(400);
        echo json_encode(['error' => 'Invalid action']);
}

function check_available_promos() {
    global $conn, $user_id;
    
    // Get active signup promos that still have spots available
    $query = "SELECT p.id, p.name, p.description, g.id as game_id, g.title as game_title, 
                     g.image_path, g.price, p.users_claimed, p.max_users,
                     (p.max_users - p.users_claimed) as remaining,
                     CASE WHEN pc.id IS NOT NULL THEN 1 ELSE 0 END as already_claimed
              FROM promotions p
              LEFT JOIN games g ON p.game_id = g.id
              LEFT JOIN promo_claims pc ON p.id = pc.promotion_id AND pc.user_id = ?
              WHERE p.is_active = 1 
                AND p.promo_type = 'signup'
                AND p.users_claimed < p.max_users
              ORDER BY p.created_at ASC";
    
    $stmt = $conn->prepare($query);
    $stmt->bind_param('i', $user_id);
    $stmt->execute();
    $result = $stmt->get_result();
    
    $promos = [];
    while ($row = $result->fetch_assoc()) {
        $promos[] = $row;
    }
    echo json_encode($promos);
}

function claim_promo() {
    global $conn, $user_id;
    
    $promo_id = $_POST['promo_id'] ?? 0;
    
    // Begin transaction
    $conn->begin_transaction();
    
    try {
        // Check if promo exists and is available
        $check_query = "SELECT id, game_id, max_users, users_claimed FROM promotions 
                        WHERE id = ? AND is_active = 1 AND users_claimed < max_users";
        $check_stmt = $conn->prepare($check_query);
        $check_stmt->bind_param('i', $promo_id);
        $check_stmt->execute();
        $promo_result = $check_stmt->get_result();
        
        if ($promo_result->num_rows === 0) {
            throw new Exception('Promotion not available');
        }
        
        $promo = $promo_result->fetch_assoc();
        $game_id = $promo['game_id'];
        
        // Check if user already claimed this promo
        $claimed_query = "SELECT id FROM promo_claims WHERE promotion_id = ? AND user_id = ?";
        $claimed_stmt = $conn->prepare($claimed_query);
        $claimed_stmt->bind_param('ii', $promo_id, $user_id);
        $claimed_stmt->execute();
        
        if ($claimed_stmt->get_result()->num_rows > 0) {
            throw new Exception('You have already claimed this promotion');
        }
        
        // Add game to user library
        $library_query = "INSERT INTO user_library (user_id, game_id) VALUES (?, ?)
                          ON DUPLICATE KEY UPDATE user_id = user_id";
        $library_stmt = $conn->prepare($library_query);
        $library_stmt->bind_param('ii', $user_id, $game_id);
        if (!$library_stmt->execute()) {
            throw new Exception('Failed to add game to library');
        }
        
        // Record the claim
        $claim_query = "INSERT INTO promo_claims (promotion_id, user_id) VALUES (?, ?)";
        $claim_stmt = $conn->prepare($claim_query);
        $claim_stmt->bind_param('ii', $promo_id, $user_id);
        if (!$claim_stmt->execute()) {
            throw new Exception('Failed to record claim');
        }
        
        // Update promo counter
        $update_query = "UPDATE promotions SET users_claimed = users_claimed + 1 WHERE id = ?";
        $update_stmt = $conn->prepare($update_query);
        $update_stmt->bind_param('i', $promo_id);
        if (!$update_stmt->execute()) {
            throw new Exception('Failed to update promo counter');
        }
        
        $conn->commit();
        echo json_encode(['success' => true, 'message' => 'Promotion claimed successfully!']);
        
    } catch (Exception $e) {
        $conn->rollback();
        http_response_code(400);
        echo json_encode(['error' => $e->getMessage()]);
    }
}

function get_claimed_promos() {
    global $conn, $user_id;
    
    $query = "SELECT p.id, p.name, g.title as game_title, p.created_at as promo_start,
                     pc.claimed_at, g.image_path
              FROM promo_claims pc
              JOIN promotions p ON pc.promotion_id = p.id
              LEFT JOIN games g ON p.game_id = g.id
              WHERE pc.user_id = ?
              ORDER BY pc.claimed_at DESC";
    
    $stmt = $conn->prepare($query);
    $stmt->bind_param('i', $user_id);
    $stmt->execute();
    $result = $stmt->get_result();
    
    $claimed = [];
    while ($row = $result->fetch_assoc()) {
        $claimed[] = $row;
    }
    echo json_encode($claimed);
}
?>
