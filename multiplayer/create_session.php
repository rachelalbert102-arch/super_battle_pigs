<?php
session_start();
require_once '../database.php';

if (!isset($_SESSION['user'])) {
    echo json_encode(['status' => 'error', 'message' => 'Please login first!']);
    exit;
}

$json = file_get_contents('php://input');
$settings = json_decode($json, true);

if (!$settings) {
    echo json_encode(['status' => 'error', 'message' => 'Invalid settings']);
    exit;
}

$code = $db->createGame($_SESSION['user']['id'], $settings);
$game = $db->getGameByCode($code);

// Host joins their own game automatically
$pigData = [
    'name' => $_SESSION['user']['username'],
    'avatar' => '🐷',
    'color' => '#ef4444'
];
$db->joinGame($game['id'], $_SESSION['user']['id'], $pigData);

$_SESSION['game_id'] = $game['id'];
$_SESSION['game_code'] = $code;

echo json_encode(['status' => 'success', 'code' => $code]);
?>
