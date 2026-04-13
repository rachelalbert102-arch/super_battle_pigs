<?php
session_start();
require_once '../database.php';

if (!isset($_GET['code'])) exit;

$code = strtoupper($_GET['code']);
$game = $db->getGameByCode($code);

if ($game && $_SESSION['user']['id'] == $game['host_id']) {
    // Initialize Pig Positions for everyone to sync
    $players = $db->getPlayers($game['id']);
    $dirs = ['N', 'S', 'E', 'W'];
    $pigs = [];
    $occupied = [];

    foreach ($players as $p) {
        do {
            $x = rand(0, 9);
            $y = rand(0, 9);
            $key = "$x,$y";
        } while (in_array($key, $occupied));
        $occupied[] = $key;
        $dir = $dirs[rand(0, 3)];
        
        $pigs[$p['user_id']] = [
            'x' => $x,
            'y' => $y,
            'dir' => $dir
        ];

        // Update player starting pos in DB
        $sqlUp = "UPDATE game_players SET x = ?, y = ?, direction = ?, health = 5 WHERE id = ?";
        $db->pdo->prepare($sqlUp)->execute([$x, $y, $dir, $p['id']]);
    }

    $sql = "UPDATE games SET status = 'active', game_state = ? WHERE id = ?";
    $db->pdo->prepare($sql)->execute([json_encode(['pigs' => $pigs]), $game['id']]);
    echo json_encode(['status' => 'success']);
} else {
    echo json_encode(['status' => 'error']);
}
?>
