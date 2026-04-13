<?php
session_start();
require_once '../database.php';

if (!isset($_GET['code'])) exit;

$code = strtoupper($_GET['code']);
$game = $db->getGameByCode($code);
if (!$game) exit;

$players = $db->getPlayers($game['id']);

echo json_encode([
    'status' => $game['status'],
    'players' => $players
]);
?>
