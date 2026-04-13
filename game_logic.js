/**
 * Battle Pigs - Core Game Logic
 */
document.addEventListener('DOMContentLoaded', () => {
    const gameBoard = document.getElementById('game-board-grid');
    if (!gameBoard) return;

    // Load configuration from the DOM
    const rawConfig = document.body.dataset.gameConfig;
    const rawSettings = document.body.dataset.gameSettings;
    if (!rawConfig) return;

    window.gameConfig = JSON.parse(rawConfig);
    window.gameSettings = rawSettings ? JSON.parse(rawSettings) : { royale: false, walls: 'hard', attrition: 50, turns: 'simultaneous', items: false };
    
    // Multiplayer Data
    const isOnline = document.body.dataset.isOnline === 'true';
    const gameCode = document.body.dataset.gameCode;
    const userId = document.body.dataset.userId;

    const gameState = {
        round: 0,
        players: gameConfig.map(p => p.id),
        activePigs: {},
        playerData: {},
        currentPlayerId: gameConfig[0].id,
        bounds: { min: 0, max: 9 } // Royale Safe Zone
    };

    gameConfig.forEach(p => {
        gameState.playerData[p.id] = {
            moves: [],
            ready: false,
            name: p.name,
            color: p.color,
            avatar: p.avatar,
            control: p.control
        };
    });

    const ROTATIONS = { 'N': 0, 'E': 90, 'S': 180, 'W': 270 };

    function initGame() {
        const dirs = ['N', 'S', 'E', 'W'];
        gameConfig.forEach(p => {
            let x, y, dir;
            
            if (isOnline) {
                // Initial positions should be injected or polled. 
                // For the first frame, we use the config (already has x, y, direction from DB)
                x = parseInt(p.x);
                y = parseInt(p.y);
                dir = p.direction;
            } else {
                do { x = Math.floor(Math.random() * 10); y = Math.floor(Math.random() * 10); }
                while (Object.values(gameState.activePigs).some(pig => pig.x === x && pig.y === y));
                dir = dirs[Math.floor(Math.random() * 4)];
            }

            const pig = new Pig(p.id, p.avatar, x, y, dir);
            pig.color = p.color;
            if (isOnline) pig.health = parseInt(p.health);
            gameState.activePigs[p.id] = pig;
        });
        updateUI();
        
        if (isOnline) {
            startPolling();
        } else {
            transitionTurn(gameState.currentPlayerId);
        }
    }

    let pollInterval = null;
    function startPolling() {
        if (pollInterval) return;
        pollInterval = setInterval(syncMultiplayerState, 2000);
    }

    function stopPolling() {
        clearInterval(pollInterval);
        pollInterval = null;
    }

    async function syncMultiplayerState() {
        if (!isOnline) return;
        const res = await fetch(`multiplayer/get_sync_state.php?code=${gameCode}`);
        const data = await res.json();

        // Update round
        if (data.round > gameState.round) {
            gameState.round = data.round;
            // Round advanced! New turn.
            resetForNextRound();
        }

        // Update player readiness
        Object.keys(data.players).forEach(pid => {
            if (gameState.playerData[pid]) {
                gameState.playerData[pid].ready = data.players[pid].ready;
                gameState.playerData[pid].moves = data.players[pid].moves;
            }
        });

        updateUI();

        // Check if we start simulation
        if (data.allReady && !gameState.simulating) {
            stopPolling();
            startSimulation();
        }
    }

    function resetForNextRound() {
        gameState.simulating = false;
        Object.keys(gameState.playerData).forEach(pid => {
            gameState.playerData[pid].ready = false;
            gameState.playerData[pid].moves = [];
        });
        updateUI();
        if (isOnline) startPolling();
        else transitionTurn(gameState.players[0]);
    }

    function updateUI() {
        document.querySelectorAll('.cell').forEach(c => {
            c.innerHTML = '';
            c.classList.remove('dead-zone');
            const cellIdStr = c.id.replace('cell-', '');
            if (!cellIdStr) return;
            // Calculate X/Y from cell ID
            const idx = parseInt(cellIdStr);
            const y = Math.floor(idx / 10);
            const x = idx % 10;

            // Render Dead Zones if Royale shrinking has begun
            if (window.gameState && window.gameState.bounds) {
                if (x < window.gameState.bounds.min || x > window.gameState.bounds.max || y < window.gameState.bounds.min || y > window.gameState.bounds.max) {
                    c.classList.add('dead-zone');
                }
            }
        });

        Object.keys(gameState.activePigs).forEach(pid => {
            const pig = gameState.activePigs[pid];
            const cell = document.getElementById(`cell-${pig.y * 10 + pig.x}`);
            if (cell) {
                const backing = document.createElement('div');
                backing.className = 'pig-backing';
                if (pid === gameState.currentPlayerId) backing.classList.add('current-pig');
                backing.style.backgroundColor = pig.color + '33';
                backing.style.border = `2px solid ${pig.color}`;
                const el = document.createElement('div');
                el.className = `pig-icon pig-${pig.direction.toLowerCase()}`;
                if (pig.isDead) { el.style.opacity = '0.5'; el.innerHTML = '🥓'; }
                else { el.innerHTML = pig.icon; el.style.filter = `drop-shadow(0 0 3px ${pig.color})`; }
                backing.appendChild(el);
                cell.appendChild(backing);
            }
            const bar = document.getElementById(`health-bar-${pid}`);
            const val = document.getElementById(`hp-val-${pid}`);
            const arrowWrapper = document.getElementById(`arrow-${pid}`);
            if (bar && val && arrowWrapper) {
                bar.style.width = (pig.health * 20) + '%';
                val.innerText = pig.health;
                if (pig.isDead) { arrowWrapper.innerHTML = '🥓'; arrowWrapper.style.transform = 'none'; }
                else {
                    const head = arrowWrapper.querySelector('.compass-arrow-head');
                    if (head) head.style.borderBottomColor = pig.color;
                    arrowWrapper.style.transform = `rotate(${ROTATIONS[pig.direction]}deg)`;
                }
            }
        });
        if (gameState.currentPlayerId && gameState.playerData[gameState.currentPlayerId]) {
            document.getElementById('current-player-label').innerText = gameState.playerData[gameState.currentPlayerId].name;
        } else {
            document.getElementById('current-player-label').innerText = 'COMBAT PHASE';
        }
        document.getElementById('round-num').innerText = gameState.round;
    }

    window.randomizeMoves = function (pid) {
        const panel = document.querySelector(`.side-panel[data-player-id="${pid}"]`);
        const inputs = panel.querySelectorAll('.box-input');
        let options = ['F', 'TR', 'TL', 'FL', 'P', 'R'];
        if (window.gameSettings && window.gameSettings.items) options.push('DL', 'T');
        inputs.forEach(input => input.value = options[Math.floor(Math.random() * options.length)]);
    };

    window.commitMoves = function (pid) {
        if (isOnline && pid != userId) return; // Only control YOUR pig
        if (!isOnline && gameState.currentPlayerId !== pid) return;

        const panel = document.querySelector(`.side-panel[data-player-id="${pid}"]`);
        const moves = Array.from(panel.querySelectorAll('.box-input')).map(i => i.value.toUpperCase().trim());
        
        if (!validate(moves)) {
            alert(`INVALID MOVE SEQUENCE DETECTED.\nYou inputted: [${moves.join(", ")}]\nEnsure every box contains one of: F, TR, TL, FL, P, R.\nIf you have Items enabled, you may also use T and DL.`);
            return;
        }

        if (isOnline) {
            fetch('multiplayer/commit_online_moves.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code: gameCode, moves: moves })
            }).then(() => {
                gameState.playerData[pid].ready = true;
                gameState.playerData[pid].moves = moves;
                updateUI();
            });
        } else {
            gameState.playerData[pid].moves = moves;
            gameState.playerData[pid].ready = true;
            const currentIdx = gameState.players.indexOf(pid);
            if (currentIdx < gameState.players.length - 1) transitionTurn(gameState.players[currentIdx + 1]);
            else startSimulation();
        }
    };

    async function handleAITurn(pid) {
        if (isOnline) {
            // Only host handles AIs
            const isHost = window.gameConfig.find(p => p.slot_id == 1 && p.user_id == userId);
            if (!isHost) return;
        }

        document.getElementById(`status-${pid}`).innerText = 'THINKING...';
        // Reduced AI delay from 800ms to 10ms to prevent massive freezes with 99 AIs
        await new Promise(r => setTimeout(r, 10));
        const moves = BattleAI.generateMoves(gameState.activePigs[pid], gameState, gameState.playerData[pid].control);
        
        if (isOnline) {
            fetch('multiplayer/commit_online_moves.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code: gameCode, moves: moves })
            });
        } else {
            gameState.playerData[pid].moves = moves;
            gameState.playerData[pid].ready = true;
            document.querySelector(`.side-panel[data-player-id="${pid}"]`).querySelectorAll('.box-input').forEach((inp, i) => inp.value = moves[i]);
            const currentIdx = gameState.players.indexOf(pid);
            if (currentIdx < gameState.players.length - 1) transitionTurn(gameState.players[currentIdx + 1]);
            else startSimulation();
        }
    }

    function validate(moves) {
        let allowed = ['F', 'TR', 'TL', 'FL', 'P', 'R'];
        if (window.gameSettings.items) allowed.push('DL', 'T');
        return !moves.some(m => !allowed.includes(m));
    }

    function transitionTurn(nextId) {
        if (isOnline) {
            // Online mode: Show all panels, but lockdown control to LOCAL pig only
            document.querySelectorAll('.side-panel').forEach(panel => {
                const pid = panel.dataset.playerId;
                panel.classList.add('visible'); // Everyone can see everyone
                const area = document.getElementById(`input-area-${pid}`);
                const card = document.getElementById(`card-${pid}`);
                
                if (pid == userId && !gameState.playerData[pid].ready) {
                    area.classList.add('active-input');
                    if (card) {
                        card.classList.add('active-card');
                        card.style.setProperty('--p-active', gameState.playerData[pid].color);
                        card.style.background = gameState.playerData[pid].color + '0a';
                        document.getElementById(`status-${pid}`).innerText = 'YOUR TURN';
                    }
                } else {
                    area.classList.remove('active-input');
                    if (card) {
                        card.classList.remove('active-card');
                        card.style.background = '#fff';
                        document.getElementById(`status-${pid}`).innerText = gameState.playerData[pid].ready ? 'READY' : 'WAITING...';
                    }
                }
            });
            updateUI();
            return;
        }

        const nextPig = gameState.activePigs[nextId];
        document.getElementById('current-player-label').innerText = gameState.playerData[nextId].name;
        gameState.currentPlayerId = nextId;

        // RE-RENDER BOARD to move the current-pig highlight
        updateUI();

        if (gameState.playerData[nextId].control.startsWith('ai-')) handleAITurn(nextId);
        else {
            const focusInput = document.querySelector(`.side-panel[data-player-id="${nextId}"] .box-input`);
            if (focusInput) focusInput.focus();
        }
    }

    function setupActionTracker() {
        const left = document.getElementById('tracker-left');
        const right = document.getElementById('tracker-right');
        left.innerHTML = ''; right.innerHTML = '';

        gameState.players.forEach((pid, idx) => {
            const p = gameState.playerData[pid];
            const pig = gameState.activePigs[pid];
            if (!pig || pig.isDead) return; // Prevent crashes if pig has rotted away

            const targetSide = (idx % 2 === 0) ? left : right;
            const isLeft = (idx % 2 === 0);

            p.moves.forEach((move, moveIdx) => {
                const token = document.createElement('div');
                token.className = 'move-token';
                token.id = `token-${pid}-${moveIdx}`;
                token.innerText = move;
                token.style.borderColor = p.color;
                if (!isLeft) targetSide.appendChild(token);
                else targetSide.insertAdjacentElement('afterbegin', token);
            });
        });
        document.getElementById('action-tracker').classList.add('visible');
    }

    async function startSimulation() {
        // Battle Royale: The Zone Shrinks
        if (window.gameSettings && window.gameSettings.royale && gameState.round > 0 && gameState.round % 10 === 0) {
            gameState.bounds.min++;
            gameState.bounds.max--;
            // Eliminate outliers
            Object.values(gameState.activePigs).forEach(pig => {
                if (!pig.isDead && (pig.x < gameState.bounds.min || pig.x > gameState.bounds.max || pig.y < gameState.bounds.min || pig.y > gameState.bounds.max)) {
                    pig.takeDamage(5); // INSTANT KILL
                }
            });
        }

        // Stop the highlighting of the active pig
        gameState.currentPlayerId = null;
        updateUI();

        // HIDE HUD during round
        document.querySelectorAll('.side-panel').forEach(p => p.classList.remove('visible'));

        gameState.players.forEach(pid => {
            const status = document.getElementById(`status-${pid}`);
            if (status) status.innerText = 'SIMULATING...';
        });

        // Track how many die this round
        const startDeadCount = Object.values(gameState.activePigs).filter(p => p.isDead).length;

        setupActionTracker();
        const TRANSITION_TIME = 800;
        const clashZone = document.getElementById('tracker-clash');
        const centerX = clashZone.getBoundingClientRect().left + (clashZone.getBoundingClientRect().width / 2);

        for (let i = 0; i < 5; i++) {
            const tokens = [];
            gameState.players.forEach(pid => {
                const t = document.getElementById(`token-${pid}-${i}`);
                if (t) tokens.push(t);
            });

            if (!window.gameSettings || window.gameSettings.turns !== 'sequential') {
                // SIMULTANEOUS MODE
                tokens.forEach(t => {
                    const rect = t.getBoundingClientRect();
                    t.style.transform = `translateX(${centerX - (rect.left + rect.width / 2)}px) scale(1.4)`;
                    t.classList.add('active');
                });

                await new Promise(r => setTimeout(r, TRANSITION_TIME));
                clashZone.innerHTML = '💥';
                clashZone.classList.add('clash-bounce');
                gameState.players.forEach(pid => {
                    const pig = gameState.activePigs[pid];
                    if (pig && !pig.isDead) visualExecute(pig, gameState.playerData[pid].moves[i]);

                    // Check for death during any action to trigger blood
                    if (pig && pig.isDead && !pig._bloodTriggered) {
                        addBloodSplotch(pig.color);
                        pig._bloodTriggered = true;
                        const deadPanel = document.querySelector(`.side-panel[data-player-id="${pid}"]`);
                        if (deadPanel) deadPanel.classList.add('dead-panel');
                    }
                });
                updateUI();
                await new Promise(r => setTimeout(r, 700));
            } else {
                // SEQUENTIAL MODE: Each player takes their turn fully before the next.
                for (let pIdx = 0; pIdx < gameState.players.length; pIdx++) {
                    const pid = gameState.players[pIdx];
                    const pig = gameState.activePigs[pid];
                    if (pig && !pig.isDead && gameState.playerData[pid].moves[i]) {
                        // Just highlight this user's token
                        const t = document.getElementById(`token-${pid}-${i}`);
                        if (t) t.classList.add('active');

                        visualExecute(pig, gameState.playerData[pid].moves[i]);

                        if (pig.isDead && !pig._bloodTriggered) {
                            addBloodSplotch(pig.color);
                            pig._bloodTriggered = true;
                            const deadPanelSeq = document.querySelector(`.side-panel[data-player-id="${pid}"]`);
                            if (deadPanelSeq) deadPanelSeq.classList.add('dead-panel');
                        }
                        updateUI();
                        // Brief pause so sequential moves are readable
                        await new Promise(r => setTimeout(r, 300));
                        clearVisuals();
                    }
                }
            }

            tokens.forEach(t => { t.style.opacity = '0'; t.style.transform = 'scale(0)'; });
            clashZone.classList.remove('clash-bounce');
            clashZone.innerHTML = '⚔️';
            clearVisuals();
        }
        document.getElementById('action-tracker').classList.remove('visible');

        // Show Round Summary
        const endDeadCount = Object.values(gameState.activePigs).filter(p => p.isDead).length;
        const deathsThisRound = endDeadCount - startDeadCount;

        if (!isOnline) {
            gameState.round++;
        }

        if (!checkForGameOver()) {
            if (deathsThisRound > 0) {
                flashRoundSummary(deathsThisRound);
            } else {
                // If no deaths, proceed
                if (isOnline) {
                    const hostRec = window.gameConfig.find(p => p.slot_id == 1);
                    if (hostRec && hostRec.user_id == userId) fetch(`multiplayer/end_round.php?code=${gameCode}`);
                    startPolling();
                } else {
                    const attritionStart = (window.gameSettings && window.gameSettings.attrition !== undefined) ? window.gameSettings.attrition : 50;
                    if (gameState.round === attritionStart && attritionStart > 0) showSuddenDeathWarning();
                    else resetForNextRound();
                }
            }
        }
    }

    function showSuddenDeathWarning() {
        const overlay = document.createElement('div');
        overlay.className = 'round-summary-overlay';
        overlay.innerHTML = `
            <div class="round-summary-content" style="background: #000; border-color: #f00;">
                <div class="round-summary-text" style="color: #f00;">SUDDEN DEATH</div>
                <div class="summary-stats">
                    <div style="color: #f00; font-size: 2rem;">HEALING BOTS OFFLINE</div>
                    <div style="color: #fff; margin-top: 10px;">All damage is now permanent.</div>
                </div>
                <button class="btn-large" id="close-warning-btn" style="background: #f00; color: #000; border: none; font-weight: 900;">ACKNOWLEDGE</button>
            </div>
        `;
        document.body.appendChild(overlay);
        document.getElementById('close-warning-btn').addEventListener('click', () => {
            overlay.remove();
            resetForNextRound();
        });
    }

    function flashRoundSummary(count) {
        const overlay = document.createElement('div');
        overlay.className = 'round-summary-overlay';

        const aliveCount = Object.values(gameState.activePigs).filter(p => !p.isDead).length;

        // Color intensity
        const intensity = Math.min(255, 100 + (count * 6));
        const color = `rgb(${intensity}, 0, 0)`;

        overlay.innerHTML = `
            <div class="round-summary-content">
                <div class="round-summary-text">
                    ${count > 20 ? 'MASSACRE' : 'CASUALTY REPORT'}
                </div>
                <div class="summary-stats">
                    <div class="summary-death">Piggies Lost: ${count}</div>
                    <div class="summary-remain">Piggies Remaining: ${aliveCount}</div>
                </div>
                <button class="btn-large" id="close-summary-btn" style="background: #ef4444; color: white; border: none; font-family: sans-serif; font-weight: 800;">PROCEED TO NEXT ROUND</button>
            </div>
        `;

        document.body.appendChild(overlay);

        document.getElementById('close-summary-btn').addEventListener('click', () => {
            overlay.remove();
            const attritionStart = (window.gameSettings && window.gameSettings.attrition !== undefined) ? window.gameSettings.attrition : 50;
            if (gameState.round === attritionStart && attritionStart > 0) showSuddenDeathWarning();
            else resetForNextRound();
        });
    }

    function checkForGameOver() {
        const alive = Object.values(gameState.activePigs).filter(p => !p.isDead);
        if (alive.length === 1) {
            showGameOver(alive[0].owner); // PIG uses .owner, not .id
            return true;
        } else if (alive.length === 0) {
            showGameOver(null);
            return true;
        }
        return false;
    }

    function showGameOver(winnerId) {
        const overlay = document.getElementById('game-over-overlay');
        const results = document.getElementById('game-over-results');
        const title = document.getElementById('game-over-title');

        overlay.style.display = 'flex';
        results.innerHTML = '';

        if (winnerId) {
            title.innerText = "VICTORY!";
            title.style.color = "#22c55e";
            results.innerHTML += `<div class="result-row winner-text">🏆 ${gameState.playerData[winnerId].name} REIGNS SUPREME!</div>`;
        } else {
            title.innerText = "MUTUAL BACON!";
            title.style.color = "#ef4444";
        }

        // Funny Lose Logic: Listing ALL Fallen (even rotted ones)
        gameState.players.forEach(pid => {
            if (pid !== winnerId) {
                results.innerHTML += `<div class="result-row loser-text">🥓 ${gameState.playerData[pid].name} is now Bacon.</div>`;
            }
        });
    }

    function visualExecute(pig, token) {
        const allPigs = Object.values(gameState.activePigs);

        // Attrition Rule: Configurable No-Heals phase
        const attritionStart = window.gameSettings?.attrition ?? 50;
        if (token === 'R' && gameState.round >= attritionStart) {
            console.log("HEALING DISABLED - ATTRITION PHASE");
            return;
        }

        if (token === 'FL') showLaser(pig);
        else if (token === 'DL') { showLaser(pig); setTimeout(() => showLaser(pig), 200); }
        else if (token === 'P') showPunch(pig);
        else if (token === 'R') showRepair(pig);

        switch (token) {
            case 'F': pig.forward(allPigs); break;
            case 'TR': pig.turnRight(); break;
            case 'TL': pig.turnLeft(); break;
            case 'FL': pig.fireLaser(allPigs); break;
            case 'DL':
                pig.fireLaser(allPigs);
                pig.fireLaser(allPigs); // Fire twice!
                break;
            case 'T':
                // Teleport randomly within bounds!
                const bMin = window.gameState.bounds.min;
                const bMax = window.gameState.bounds.max;
                let tx, ty;
                do { tx = Math.floor(Math.random() * (bMax - bMin + 1)) + bMin; ty = Math.floor(Math.random() * (bMax - bMin + 1)) + bMin; }
                while (allPigs.some(p => p.x === tx && p.y === ty));
                pig.x = tx; pig.y = ty;
                break;
            case 'P': pig.punch(allPigs); break;
            case 'R': pig.repair(); break;
        }
    }

    function showRepair(pig) {
        const repairCell = document.getElementById(`cell-${pig.y * 10 + pig.x}`);
        if (repairCell) repairCell.classList.add('repair-effect');
    }

    function showLaser(pig) {
        const isVertical = pig.direction === 'N' || pig.direction === 'S';
        let tx = pig.x, ty = pig.y;
        while (true) {
            if (pig.direction === 'N') ty--; else if (pig.direction === 'S') ty++;
            else if (pig.direction === 'E') tx++; else if (pig.direction === 'W') tx--;

            if (tx < 0 || tx > 9 || ty < 0 || ty > 9) break;

            const cell = document.getElementById(`cell-${ty * 10 + tx}`);
            if (cell) {
                cell.classList.add('laser-effect', isVertical ? 'laser-v' : 'laser-h');
                cell.style.setProperty('--laser', pig.color);
            }
        }
    }

    function showPunch(pig) {
        const spaces = [];
        if (pig.direction === 'N') spaces.push({ x: pig.x - 1, y: pig.y - 1 }, { x: pig.x, y: pig.y - 1 }, { x: pig.x + 1, y: pig.y - 1 });
        if (pig.direction === 'S') spaces.push({ x: pig.x - 1, y: pig.y + 1 }, { x: pig.x, y: pig.y + 1 }, { x: pig.x + 1, y: pig.y + 1 });
        if (pig.direction === 'E') spaces.push({ x: pig.x + 1, y: pig.y - 1 }, { x: pig.x + 1, y: pig.y }, { x: pig.x + 1, y: pig.y + 1 });
        if (pig.direction === 'W') spaces.push({ x: pig.x - 1, y: pig.y - 1 }, { x: pig.x - 1, y: pig.y }, { x: pig.x - 1, y: pig.y + 1 });

        spaces.forEach(s => {
            // Verify bounds to prevent wrapping
            if (s.x >= 0 && s.x < 10 && s.y >= 0 && s.y < 10) {
                const cell = document.getElementById(`cell-${s.y * 10 + s.x}`);
                if (cell) {
                    cell.classList.add('punch-effect');
                    cell.style.setProperty('--punch', pig.color);
                }
            }
        });
    }

    function clearVisuals() { document.querySelectorAll('.cell').forEach(c => { c.classList.remove('laser-effect', 'laser-v', 'laser-h', 'punch-effect', 'repair-effect'); }); }

    function resetForNextRound() {
        gameState.players.forEach(pid => {
            const pig = gameState.activePigs[pid];
            if (pig && pig.isDead) {
                pig.baconAge++;
                if (pig.baconAge >= 2) {
                    delete gameState.activePigs[pid];
                }
            }
            gameState.playerData[pid].ready = false;
            gameState.playerData[pid].moves = [];
            const clearPanel = document.querySelector(`.side-panel[data-player-id="${pid}"]`);
            if (clearPanel) clearPanel.querySelectorAll('.box-input').forEach(i => i.value = '');
        });
        transitionTurn(gameState.players[0]);
    }

    function addBloodSplotch(hex) {
        const body = document.body;
        
        const splotch = document.createElement('div');
        splotch.className = 'blood-splotch';
        
        const redPart = hex.substring(1, 3);
        const bloodColor = `#${redPart}0000`;
        
        splotch.style.background = `radial-gradient(circle, ${bloodColor}44 0%, ${bloodColor}0d 60%, transparent 80%)`;
        
        // Random placement across the entire screen
        const posX = Math.random() * window.innerWidth;
        const posY = Math.random() * window.innerHeight;
        
        splotch.style.left = posX + 'px';
        splotch.style.top = posY + 'px';
        splotch.style.position = 'fixed';
        splotch.style.zIndex = '-1';
        splotch.style.width = (300 + Math.random() * 300) + 'px';
        splotch.style.height = (300 + Math.random() * 300) + 'px';
        splotch.style.transform = `translate(-50%, -50%) rotate(${Math.random() * 360}deg)`;
        
        body.appendChild(splotch);
    }

    // Event listeners for inputs
    document.querySelectorAll('.box-input').forEach((input) => {
        input.addEventListener('input', (e) => {
            const val = e.target.value.toUpperCase();
            const boxes = input.parentElement.querySelectorAll('.box-input');
            const idx = parseInt(input.dataset.index);
            input.value = val; // Force uppercase in real-time

            // Auto-advance cursor logic
            if ((['F', 'P', 'R'].includes(val) || val.length === 2) && idx < 4) {
                boxes[idx + 1].focus();
            }
        });
    });

    initGame();
});
