<?php
session_start();
require_once 'database.php';

$isOnline = false;
$gameCode = "";
$userId = $_SESSION['user']['id'] ?? 0;

if (isset($_GET['code'])) {
    $gameCode = strtoupper($_GET['code']);
    $game = $db->getGameByCode($gameCode);
    if ($game) {
        $players = $db->getPlayers($game['id']);
        $settings = json_decode($game['settings'], true);
        $isOnline = true;
    } else {
        header("Location: index.php");
        exit;
    }
} else {
    // Local fallback
    if (!isset($_SESSION['game_setup'])) {
        header("Location: index.php");
        exit();
    }
    $setupData = $_SESSION['game_setup'];
    $players = isset($setupData['players']) ? $setupData['players'] : $setupData;
    $settings = isset($setupData['settings']) ? $setupData['settings'] : [
        'royale' => false, 'walls' => 'hard', 'attrition' => 50, 'turns' => 'simultaneous', 'items' => false
    ];
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Battle Pigs - Tactical War</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@300;400;500;600;700&family=IM+Fell+English&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="style.css?v=<?php echo time(); ?>">
</head>
<body 
    data-game-config='<?php echo json_encode($players, JSON_HEX_APOS | JSON_HEX_QUOT); ?>' 
    data-game-settings='<?php echo json_encode($settings, JSON_HEX_APOS | JSON_HEX_QUOT); ?>'
    data-is-online='<?php echo $isOnline ? "true" : "false"; ?>'
    data-game-code='<?php echo $gameCode; ?>'
    data-user-id='<?php echo $userId; ?>'
>

    <header class="game-header">
        <div class="round-counter">Round <span id="round-num">0</span></div>
        <div class="turn-display">
            <span id="turn-text"><span class="player-name" id="current-player-label">...</span></span>
        </div>
        <div style="margin-top: 10px;">
            <a href="index.php" style="color: var(--text-dim); text-decoration: none; font-weight: 700; font-size: 0.9rem;">← ABANDON BATTLE</a>
        </div>
    </header>

    <div class="game-layout">
        <!-- SINGLE CONSOLIDATED SIDE PANEL (Prevents Nausea/Flipping) -->
        <div class="side-panel-container">
            <?php foreach($players as $index => $p): ?>
                <aside class="side-panel" data-player-id="<?php echo $p['id']; ?>">
                    <div class="player-card" id="card-<?php echo $p['id']; ?>" style="border-bottom: 6px solid <?php echo $p['color']; ?>">
                        <div style="display: flex; justify-content: space-between; width: 100%; align-items: flex-start;">
                            <h3 style="font-size: 1rem;"><?php echo htmlspecialchars($p['name']); ?></h3>
                            <span style="font-size: 0.6rem; font-weight: 700; opacity: 0.5;"><?php echo strtoupper($p['control']); ?></span>
                        </div>
                        <div class="avatar-placeholder" style="border-color: <?php echo $p['color']; ?>;"><?php echo $p['avatar']; ?></div>
                        <div class="compass-container">
                            <div class="compass-tick tick-n"></div><div class="compass-tick tick-s"></div><div class="compass-tick tick-e"></div><div class="compass-tick tick-w"></div>
                            <div class="compass-arrow-wrapper" id="arrow-<?php echo $p['id']; ?>"><div class="compass-arrow-head" style="border-bottom-color: <?php echo $p['color']; ?>;"></div></div>
                        </div>
                        <div class="health-text">HP: <span id="hp-val-<?php echo $p['id']; ?>">5</span>/5</div>
                        <div class="health-container"><div class="health-bar" id="health-bar-<?php echo $p['id']; ?>" style="width: 100%;"></div></div>
                        <div class="status-label" id="status-<?php echo $p['id']; ?>" style="margin-top: 10px; font-weight: 600;">WAITING...</div>
                    </div>
                    <div class="input-area" id="input-area-<?php echo $p['id']; ?>">
                        <?php if($p['control'] === 'human'): ?>
                            <button class="random-btn" onclick="randomizeMoves('<?php echo $p['id']; ?>')">🎲 RANDOM FILL</button>
                        <?php endif; ?>
                        <div class="move-boxes">
                            <?php for($i=0; $i<5; $i++): ?><input type="text" class="box-input" data-index="<?php echo $i; ?>" maxlength="2" placeholder="<?php echo $i+1; ?>" autocomplete="off"><?php endfor; ?>
                        </div>
                        <?php if($p['control'] === 'human'): ?>
                            <button class="submit-btn" onclick="commitMoves('<?php echo $p['id']; ?>')">COMMIT MOVES</button>
                        <?php endif; ?>
                    </div>
                </aside>
            <?php endforeach; ?>
        </div>

        <!-- CENTER BOARD -->
        <main class="board-container">
            <div class="grid" id="game-board-grid">
                <?php for($i=0; $i<100; $i++): ?><div class="cell" id="cell-<?php echo $i; ?>"></div><?php endfor; ?>
            </div>
        </main>

        <!-- Placeholder to keep grid centered -->
        <div style="flex: 0 0 190px;"></div>
    </div>

    <div class="battle-log-tracker" id="action-tracker">
        <div class="clash-side left" id="tracker-left"></div>
        <div class="clash-center" id="tracker-clash">⚔️</div>
        <div class="clash-side right" id="tracker-right"></div>
    </div>

    <div id="game-over-overlay" class="game-over-overlay">
        <div class="game-over-content">
            <h1 id="game-over-title">GAME OVER!</h1>
            <div id="game-over-results"></div>
            <button class="btn-large" onclick="window.location.reload()" style="margin-top: 20px;">RESTART MISSION</button>
            <br>
            <a href="index.php" style="color: var(--text-dim); display: inline-block; margin-top: 15px;">Return to Base</a>
        </div>
    </div>

    <script src="pigs.js?v=<?php echo time(); ?>"></script>
    <script src="ai.js?v=<?php echo time(); ?>"></script>
    <script src="game_logic.js?v=<?php echo time(); ?>"></script>
</body>
</html>
