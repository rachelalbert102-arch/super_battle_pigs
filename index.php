<?php
session_start();
require_once 'database.php';

$error = '';
if (isset($_POST['action'])) {
    if ($_POST['action'] === 'register') {
        if ($db->register($_POST['username'], $_POST['password'])) {
            $_SESSION['user'] = $db->login($_POST['username'], $_POST['password']);
        } else { $error = "Username already exists!"; }
    } elseif ($_POST['action'] === 'login') {
        $user = $db->login($_POST['username'], $_POST['password']);
        if ($user) { $_SESSION['user'] = $user; } else { $error = "Invalid credentials!"; }
    }
}

if (isset($_GET['logout'])) {
    session_destroy();
    header("Location: index.php");
    exit();
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Battle Pigs - Start</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="style.css">
</head>
<body>

    <div class="setup-container">
        <h1 class="main-title">BATTLE PIGS 🐷⚔️</h1>

        <?php if (!isset($_SESSION['user'])): ?>
            <div id="auth-section">
                <h2 style="margin-bottom: 20px;">Welcome, Recruit!</h2>
                <?php if ($error): ?><p style="color: red; margin-bottom: 15px; font-weight: 700;"><?php echo $error; ?></p><?php endif; ?>
                <form id="auth-form" method="POST">
                    <input type="hidden" name="action" id="auth-action" value="login">
                    <div class="form-group"><label>Username</label><input type="text" name="username" required></div>
                    <div class="form-group"><label>Password</label><input type="password" name="password" required></div>
                    <button type="submit" class="btn-large" id="auth-submit-btn">LOGIN</button>
                    <p class="auth-toggle" onclick="toggleAuth()">Don't have an account? REGISTER</p>
                </form>
            </div>
        <?php else: ?>
            <div id="setup-section">
                <p style="margin-bottom: 20px;">
                    Logged in as <strong><?php echo $_SESSION['user']['username']; ?></strong> | 
                    <a href="?logout=1" style="color: var(--text-dim);">Logout</a> | 
                    <a href="javascript:void(0)" onclick="toggleSettings(true)" style="color: var(--accent-p1); font-weight: 700; text-decoration: none; border-bottom: 2px solid transparent; transition: all 0.2s;" onmouseover="this.style.borderBottomColor='var(--accent-p1)'" onmouseout="this.style.borderBottomColor='transparent'">⚙️ Game Modifiers</a>
                </p>

                <div class="mode-selector" style="display: flex; gap: 10px; justify-content: center; margin-bottom: 30px; background: #f1f5f9; padding: 8px; border-radius: 20px; border: 3px solid var(--text-main);">
                    <button class="mode-tab active" id="tab-local" onclick="setMode('local')" style="flex: 1; padding: 8px; border: none; border-radius: 12px; font-weight: 700; cursor: pointer; transition: 0.3s; font-size: 0.8rem;">🏠 LOCAL</button>
                    <button class="mode-tab" id="tab-host" onclick="setMode('host')" style="flex: 1; padding: 8px; border: none; border-radius: 12px; font-weight: 700; cursor: pointer; transition: 0.3s; font-size: 0.8rem;">📡 HOST</button>
                    <button class="mode-tab" id="tab-online" onclick="setMode('online')" style="flex: 1; padding: 8px; border: none; border-radius: 12px; font-weight: 700; cursor: pointer; transition: 0.3s; font-size: 0.8rem;">🌍 JOIN</button>
                </div>

                <div id="local-config" class="mode-pane active">
                    <div class="setup-step active" id="step-1">
                        <h2 style="margin-bottom: 20px;">Local Platoon Setup</h2>
                        <div class="form-group">
                            <label>How many pigs are entering the arena?</label>
                            <input type="number" id="player-count" min="2" max="100" value="2">
                        </div>
                        <button class="btn-large" onclick="goToStep2()">NEXT: PLATOON SETUP</button>
                    </div>
                    <div class="setup-step" id="step-2">
                        <h2 style="margin-bottom: 20px;">Customize Your Pigs</h2>
                        <div style="display: grid; grid-template-columns: 30px 1fr 100px 100px 150px; gap: 10px; font-weight: 700; font-size: 0.8rem; margin-bottom: 10px; padding: 0 12px; text-transform: uppercase; color: var(--text-dim);">
                            <span>#</span><span>Name</span><span>Avatar</span><span>Color</span><span>Control</span>
                        </div>
                        <div id="player-inputs" style="max-height: 400px; overflow-y: auto; padding-right: 10px; margin-bottom: 20px;"></div>
                        <button class="btn-large" onclick="startGame()">DEPLOY PIGS!</button>
                        <p class="auth-toggle" onclick="backToStep1()">Back to Config</p>
                    </div>
                </div>

                <div id="host-config" class="mode-pane" style="display: none; padding: 20px;">
                    <h2 style="margin-bottom: 10px;">Establish a War Post</h2>
                    <p style="color: var(--text-dim); margin-bottom: 25px;">Generate a code and await your platoon.</p>
                    <button class="btn-large" style="width: 100%;" onclick="hostOnlineGame()">INITIALIZE SESSION</button>
                </div>

                <div id="online-config" class="mode-pane" style="display: none; padding: 20px;">
                    <h2 style="margin-bottom: 10px;">Enlist in a Battle</h2>
                    <p style="color: var(--text-dim); margin-bottom: 30px;">Enter a commander's code to join.</p>
                    <div class="form-group">
                        <label>Game Code</label>
                        <input type="text" id="join-code" placeholder="PIG-XXXX" style="letter-spacing: 5px; text-transform: uppercase; font-size: 1.5rem; text-align: center;">
                    </div>
                    <button class="btn-large" style="width: 100%;" onclick="joinOnlineGame()">COMMENCE ENLISTMENT</button>
                </div>
            </div>
        <?php endif; ?>
    </div>

    <!-- ADVANCED MODIFIERS MODAL -->
    <div class="modal-backdrop" id="settings-modal-backdrop">
        <div class="settings-modal">
            <span class="modal-close" onclick="toggleSettings(false)">×</span>
            <h2 style="margin-bottom: 25px; font-weight: 900; letter-spacing: -1px;">MISSION MODIFIERS 🛠️</h2>
            
            <div class="form-group">
                <label>Battle Royale (Shrinking Board)</label>
                <select id="mod-royale">
                    <option value="off">Off - Stable Grid</option>
                    <option value="on">On - Shrinks every 10 rounds</option>
                </select>
            </div>

            <div class="form-group">
                <label>Wall Physics</label>
                <select id="mod-walls">
                    <option value="hard">Hard Walls (Recoil Damage)</option>
                    <option value="loop">Chaos Portals (Random Wrap)</option>
                </select>
            </div>

            <div class="form-group">
                <label>Items / Extra Moves</label>
                <select id="mod-items">
                    <option value="off">Standard Moves Only</option>
                    <option value="on">Enable Teleport (T) & Double Laser (DL)</option>
                </select>
            </div>

            <div class="form-group">
                <label>Turn Execution</label>
                <select id="mod-turns">
                    <option value="simultaneous">Simultaneous Play (Chaos)</option>
                    <option value="sequential">One-by-One (Sequential)</option>
                </select>
            </div>

            <div class="form-group">
                <label>Attrition Phase (No-Heal Round)</label>
                <input type="number" id="mod-attrition" min="0" max="999" value="50">
                <p style="font-size: 0.8rem; color: var(--text-dim);">Set to 0 to disable healing entirely.</p>
            </div>

            <button class="btn-large" style="width: 100%; border-radius: 20px;" onclick="toggleSettings(false)">SAVE & CLOSE</button>
        </div>
    </div>

    <script>
        const avatars = ['🐷', '🐽', '🐹', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐸', '🐶', '🐱', '🐭', '🐰', '🦊', '🐵', '🦄', '🦖', '🐉', '🐙'];
        const colors = [
            { name: 'Red', hex: '#ef4444' }, { name: 'Pink', hex: '#ec4899' }, { name: 'Purple', hex: '#a855f7' }, 
            { name: 'Indigo', hex: '#6366f1' }, { name: 'Blue', hex: '#3b82f6' }, { name: 'Sky', hex: '#0ea5e9' },
            { name: 'Cyan', hex: '#06b6d4' }, { name: 'Teal', hex: '#14b8a6' }, { name: 'Emerald', hex: '#10b981' }, 
            { name: 'Green', hex: '#22c55e' }, { name: 'Lime', hex: '#84cc16' }, { name: 'Yellow', hex: '#eab308' },
            { name: 'Amber', hex: '#f59e0b' }, { name: 'Orange', hex: '#f97316' }, { name: 'Stone', hex: '#78716c' },
            { name: 'Slate', hex: '#64748b' }, { name: 'Deep Purple', hex: '#4c1d95' }, { name: 'Rose', hex: '#fb7185' },
            { name: 'Gold', hex: '#ffd700' }, { name: 'Crimson', hex: '#991b1b' }
        ];

        function toggleSettings(show) {
            const backdrop = document.getElementById('settings-modal-backdrop');
            if (show) backdrop.classList.add('active');
            else backdrop.classList.remove('active');
        }

        function setMode(mode) {
            document.querySelectorAll('.mode-tab').forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.mode-pane').forEach(p => p.style.display = 'none');
            
            document.getElementById('tab-' + mode).classList.add('active');
            document.getElementById(mode + '-config').style.display = 'block';
        }

        function hostOnlineGame() {
            const settings = {
                royale: document.getElementById('mod-royale').value === 'on',
                walls: document.getElementById('mod-walls').value,
                items: document.getElementById('mod-items').value === 'on',
                turns: document.getElementById('mod-turns').value,
                attrition: parseInt(document.getElementById('mod-attrition').value)
            };

            fetch('multiplayer/create_session.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(settings) })
                .then(r => r.json())
                .then(data => {
                    if (data.status === 'success') {
                        window.location.href = 'lobby.php?code=' + data.code;
                    } else {
                        alert(data.message || "Failed to host!");
                    }
                });
        }

        function joinOnlineGame() {
            const code = document.getElementById('join-code').value.toUpperCase().trim();
            if(!code) return alert("Enter a code!");
            
            fetch('multiplayer/join_session.php?code=' + code)
                .then(r => r.json())
                .then(data => {
                    if (data.status === 'success') {
                        window.location.href = 'lobby.php?code=' + code;
                    } else {
                        alert(data.message || "Game not found!");
                    }
                });
        }

        function toggleAuth() {
            const action = document.getElementById('auth-action');
            const toggle = document.querySelector('.auth-toggle');
            if (action.value === 'login') {
                action.value = 'register';
                document.getElementById('auth-submit-btn').innerText = 'REGISTER';
                toggle.innerText = 'Already have an account? LOGIN';
            } else {
                action.value = 'login';
                document.getElementById('auth-submit-btn').innerText = 'LOGIN';
                toggle.innerText = 'Don\'t have an account? REGISTER';
            }
        }

        function goToStep2() {
            const count = document.getElementById('player-count').value;
            if (count < 2) return alert("Min 2 pigs!");
            const container = document.getElementById('player-inputs');
            container.innerHTML = '';
            for (let i = 1; i <= count; i++) {
                // Smart rotation: 20 avatars * 20 colors = 400 unique combos
                const avatarIdx = (i - 1) % avatars.length;
                const colorIdx = Math.floor((i - 1) / avatars.length) % colors.length;

                container.innerHTML += `
                    <div class="player-row">
                        <span style="font-weight: 700;">${i}</span>
                        <input type="text" class="p-name" value="Piggy ${i}">
                        <select class="p-avatar">
                            ${avatars.map((a, idx) => `<option value="${a}" ${idx === avatarIdx ? 'selected' : ''}>${a}</option>`).join('')}
                        </select>
                        <select class="p-color">
                            ${colors.map((c, idx) => `<option value="${c.hex}" ${idx === colorIdx ? 'selected' : ''}>${c.name}</option>`).join('')}
                        </select>
                        <select class="p-control">
                            <option value="human">Human</option>
                            <option value="ai-easy" ${i > 1 ? 'selected' : ''}>AI: Easy</option>
                            <option value="ai-medium">AI: Medium</option>
                            <option value="ai-hard">AI: Hard</option>
                        </select>
                    </div>
                `;
            }
            document.getElementById('step-1').classList.remove('active');
            document.getElementById('step-2').classList.add('active');
        }

        function backToStep1() { document.getElementById('step-2').classList.remove('active'); document.getElementById('step-1').classList.add('active'); }

        function startGame() {
            const players = Array.from(document.querySelectorAll('.player-row')).map((row, i) => ({
                id: 'P'+(i+1),
                name: row.querySelector('.p-name').value,
                avatar: row.querySelector('.p-avatar').value,
                color: row.querySelector('.p-color').value,
                control: row.querySelector('.p-control').value
            }));

            // Validate uniqueness
            const combos = new Set();
            for (const p of players) {
                const key = `${p.avatar}-${p.color}`;
                if (combos.has(key)) {
                    return alert(`Conflict! Two pigs have the same Avatar and Color combo. Please change one so you can tell them apart!`);
                }
                combos.add(key);
            }

            const setup = {
                players: players,
                settings: {
                    royale: document.getElementById('mod-royale').value === 'on',
                    walls: document.getElementById('mod-walls').value,
                    items: document.getElementById('mod-items').value === 'on',
                    turns: document.getElementById('mod-turns').value,
                    attrition: parseInt(document.getElementById('mod-attrition').value)
                }
            };

            fetch('setup_game.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(setup) }).then(() => { window.location.href = 'game_board.php'; });
        }
    </script>
</body>
</html>
