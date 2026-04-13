<?php
session_start();
require_once '../database.php';

if (!isset($_GET['code'])) {
    echo json_encode(['status' => 'error', 'message' => 'Missing code']);
    exit;
}

$code = strtoupper($_GET['code']);
$game = $db->getGameByCode($code);

if ($game) {
    // If user is logged in, join them
    if (isset($_SESSION['user'])) {
        // Auto-assign some pig data for now, user can customize in lobby
        $pigData = [
            'name' => $_SESSION['user']['username'],
            'avatar' => '🐷',
            'color' => '#ef4444'
        ];
        $db->joinGame($game['id'], $_SESSION['user']['id'], $pigData);
        $_SESSION['game_id'] = $game['id'];
        $_SESSION['game_code'] = $code;
        echo json_encode(['status' => 'success']);
    } else {
        echo json_encode(['status' => 'error', 'message' => 'Please login first!']);
    }
} else {
    echo json_encode(['status' => 'error', 'message' => 'Invalid Game Code!']);
}
?>
