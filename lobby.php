<?php
session_start();
require_once 'database.php';

if (!isset($_GET['code'])) {
    header("Location: index.php");
    exit;
}

$code = strtoupper($_GET['code']);
$game = $db->getGameByCode($code);
if (!$game) {
    header("Location: index.php");
    exit;
}

$players = $db->getPlayers($game['id']);
$isHost = ($_SESSION['user']['id'] == $game['host_id']);
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Battle Lobby - <?php echo $code; ?></title>
    <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="style.css">
    <style>
        .lobby-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 20px; margin-top: 30px; }
        .player-slot { background: #f8fafc; border: 3px solid var(--text-main); border-radius: 20px; padding: 20px; text-align: center; box-shadow: 4px 4px 0px var(--text-main); }
        .code-display { font-size: 3rem; font-weight: 900; letter-spacing: 5px; color: var(--accent-p1); margin: 20px 0; }
    </style>
</head>
<body>
    <div class="setup-container">
        <h1 style="font-size: 2.5rem;">WAR ROOM 📡</h1>
        <p style="color: var(--text-dim);">Share this code with your platoon:</p>
        <div class="code-display"><?php echo $code; ?></div>
        
        <div id="player-list" class="lobby-grid">
            <!-- Polled via JS -->
            <?php foreach($players as $p): ?>
                <div class="player-slot">
                    <div style="font-size: 3rem;"><?php echo $p['avatar']; ?></div>
                    <div style="font-weight: 700; margin-top: 10px;"><?php echo htmlspecialchars($p['name']); ?></div>
                    <div style="color: <?php echo $p['color']; ?>; font-weight: 800; font-size: 0.8rem;">RECRUIT #<?php echo $p['slot_id']; ?></div>
                </div>
            <?php endforeach; ?>
        </div>

        <div style="margin-top: 40px;">
            <?php if($isHost): ?>
                <button class="btn-large" id="start-mission-btn" onclick="startOnlineMission()">START MISSION</button>
            <?php else: ?>
                <div class="btn-large" style="background: var(--text-dim); cursor: default;">AWAITING COMMANDER...</div>
            <?php endif; ?>
        </div>
        <p style="margin-top: 20px;"><a href="index.php" style="color: var(--text-dim);">Abandon Post</a></p>
    </div>

    <script>
        const gameCode = '<?php echo $code; ?>';
        
        function pollLobby() {
            fetch('multiplayer/lobby_poll.php?code=' + gameCode)
                .then(r => r.json())
                .then(data => {
                    if (data.status === 'active') {
                        window.location.href = 'game_board.php?code=' + gameCode;
                        return;
                    }
                    
                    // Update player list
                    const list = document.getElementById('player-list');
                    list.innerHTML = data.players.map(p => `
                        <div class="player-slot">
                            <div style="font-size: 3rem;">${p.avatar}</div>
                            <div style="font-weight: 700; margin-top: 10px;">${p.name}</div>
                            <div style="color: ${p.color}; font-weight: 800; font-size: 0.8rem;">RECRUIT #${p.slot_id}</div>
                        </div>
                    `).join('');
                });
        }

        function startOnlineMission() {
            fetch('multiplayer/start_session.php?code=' + gameCode)
                .then(r => r.json())
                .then(data => {
                    if (data.status === 'success') {
                        window.location.href = 'game_board.php?code=' + gameCode;
                    }
                });
        }

        setInterval(pollLobby, 2000);
    </script>
</body>
</html>
