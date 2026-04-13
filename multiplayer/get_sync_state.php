<?php
session_start();
require_once '../database.php';

if (!isset($_GET['code'])) exit;

$code = strtoupper($_GET['code']);
$game = $db->getGameByCode($code);
if (!$game) exit;

$players = $db->getPlayers($game['id']);

// Format players for JS
$playerData = [];
$allReady = true;

foreach ($players as $p) {
    if (!$p['is_ready'] && $p['health'] > 0) $allReady = false;
    
    $playerData[$p['user_id']] = [
        'id' => $p['user_id'],
        'name' => $p['name'],
        'avatar' => $p['avatar'],
        'color' => $p['color'],
        'ready' => (bool)$p['is_ready'],
        'moves' => json_decode($p['moves'] ?? '[]', true),
        'health' => (int)$p['health'],
        'x' => (int)$p['x'],
        'y' => (int)$p['y'],
        'direction' => $p['direction']
    ];
}

echo json_encode([
    'status' => $game['status'],
    'round' => (int)$game['current_round'],
    'players' => $playerData,
    'allReady' => $allReady
]);
?>
