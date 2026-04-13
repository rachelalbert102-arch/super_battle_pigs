<?php
session_start();
require_once '../database.php';

if (!isset($_GET['code'])) exit;

$code = strtoupper($_GET['code']);
$game = $db->getGameByCode($code);

if ($game && $_SESSION['user']['id'] == $game['host_id']) {
    // Increment round and reset readiness
    $sqlGame = "UPDATE games SET current_round = current_round + 1 WHERE id = ?";
    $db->pdo->prepare($sqlGame)->execute([$game['id']]);
    
    $sqlPlayers = "UPDATE game_players SET is_ready = FALSE, moves = '[]' WHERE game_id = ?";
    $db->pdo->prepare($sqlPlayers)->execute([$game['id']]);
    
    echo json_encode(['status' => 'success']);
} else {
    echo json_encode(['status' => 'error']);
}
?>
