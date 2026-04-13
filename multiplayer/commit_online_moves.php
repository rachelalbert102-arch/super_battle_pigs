<?php
session_start();
require_once '../database.php';

if (!isset($_SESSION['user'])) exit;

$json = file_get_contents('php://input');
$data = json_decode($json, true);

if (!$data || !isset($data['code']) || !isset($data['moves'])) exit;

$code = strtoupper($data['code']);
$game = $db->getGameByCode($code);
if (!$game) exit;

$sql = "UPDATE game_players SET moves = ?, is_ready = TRUE WHERE game_id = ? AND user_id = ?";
$db->pdo->prepare($sql)->execute([json_encode($data['moves']), $game['id'], $_SESSION['user']['id']]);

echo json_encode(['status' => 'success']);
?>
