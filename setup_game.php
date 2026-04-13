<?php
session_start();
$json = file_get_contents('php://input');
$data = json_decode($json, true);

if ($data) {
    $_SESSION['game_setup'] = $data;
    echo json_encode(['status' => 'success']);
} else {
    echo json_encode(['status' => 'error']);
}
?>
