/**
 * Battle Pigs - Pig Object Class
 */
class Pig {
    constructor(owner, icon, x, y, direction) {
        this.owner = owner;     // 'Player 1' or 'Player 2'
        this.icon = icon;       // Emoji: 🐷 or 🐽
        this.health = 5;        // Starts at 5
        this.x = x;             // Grid X (0-9)
        this.y = y;             // Grid Y (0-9)
        this.direction = direction; // 'N', 'S', 'E', 'W'
        this.isDead = false;
        this.baconAge = 0; // Tracks rounds since death
    }

    // --- USER ACTIONS ---

    /**
     * Move forward 1 space in the current direction
     */
    forward(allPigs = []) {
        if (this.isDead) return;

        const moves = {
            'N': { x: 0, y: -1 },
            'S': { x: 0, y: 1 },
            'E': { x: 1, y: 0 },
            'W': { x: -1, y: 0 }
        };

        const min = (window.gameState && window.gameState.bounds) ? window.gameState.bounds.min : 0;
        const max = (window.gameState && window.gameState.bounds) ? window.gameState.bounds.max : 9;

        const nextX = this.x + moves[this.direction].x;
        const nextY = this.y + moves[this.direction].y;

        // Boundary Check
        const outOfBounds = nextX < min || nextX > max || nextY < min || nextY > max;

        if (outOfBounds) {
            if (window.gameSettings?.walls === 'loop') {
                // Chaos Portals: Teleport to a random perimeter spot!
                let edge = ['N', 'S', 'E', 'W'][Math.floor(Math.random() * 4)];
                let rpX = nextX, rpY = nextY;
                if (edge === 'N') { rpX = Math.floor(Math.random()*(max-min+1))+min; rpY = min; }
                if (edge === 'S') { rpX = Math.floor(Math.random()*(max-min+1))+min; rpY = max; }
                if (edge === 'E') { rpX = max; rpY = Math.floor(Math.random()*(max-min+1))+min; }
                if (edge === 'W') { rpX = min; rpY = Math.floor(Math.random()*(max-min+1))+min; }
                
                const occupied = allPigs.some(p => p !== this && !p.isDead && p.x === rpX && p.y === rpY);
                if (!occupied) {
                    this.x = rpX;
                    this.y = rpY;
                }
            }
            // Hard Walls mode -> movement is blocked.
        } else {
            // Collision Check: Pigs and Bacon both block the path!
            const occupied = allPigs.some(p => p !== this && p.x === nextX && p.y === nextY);
            if (!occupied) {
                this.x = nextX;
                this.y = nextY;
            }
        }
    }

    /**
     * Rotate the pig 90 degrees clockwise
     */
    turnRight() {
        if (this.isDead) return;
        const sequence = ['N', 'E', 'S', 'W'];
        let currentIndex = sequence.indexOf(this.direction);
        this.direction = sequence[(currentIndex + 1) % 4];
    }

    /**
     * Rotate the pig 90 degrees counter-clockwise
     */
    turnLeft() {
        if (this.isDead) return;
        const sequence = ['N', 'E', 'S', 'W'];
        let currentIndex = sequence.indexOf(this.direction);
        this.direction = sequence[(currentIndex + 3) % 4];
    }

    /**
     * Fire a laser in front of the pig (inf range in current row/column)
     * @param {Array<Pig>} allPigs - List of all pigs in game to check for collisions
     */
    fireLaser(allPigs) {
        if (this.isDead) return;

        allPigs.forEach(otherPig => {
            if (otherPig === this || otherPig.isDead) return;

            let isHit = false;
            switch(this.direction) {
                case 'N': if (otherPig.x === this.x && otherPig.y < this.y) isHit = true; break;
                case 'S': if (otherPig.x === this.x && otherPig.y > this.y) isHit = true; break;
                case 'E': if (otherPig.y === this.y && otherPig.x > this.x) isHit = true; break;
                case 'W': if (otherPig.y === this.y && otherPig.x < this.x) isHit = true; break;
            }

            if (isHit) {
                otherPig.takeDamage(1);
            }
        });

        // WALL BOUNCE: If aiming directly at a wall 1 square away, take self damage
        const min = (window.gameState && window.gameState.bounds) ? window.gameState.bounds.min : 0;
        const max = (window.gameState && window.gameState.bounds) ? window.gameState.bounds.max : 9;

        const moves = { 'N': { x: 0, y: -1 }, 'S': { x: 0, y: 1 }, 'E': { x: 1, y: 0 }, 'W': { x: -1, y: 0 } };
        const nextX = this.x + moves[this.direction].x;
        const nextY = this.y + moves[this.direction].y;
        
        const outOfBounds = nextX < min || nextX > max || nextY < min || nextY > max;
        
        if (outOfBounds) {
            if (window.gameSettings?.walls === 'loop') {
                // Portal Laser! Strikes a random tile on the board
                const rx = Math.floor(Math.random()*(max-min+1))+min;
                const ry = Math.floor(Math.random()*(max-min+1))+min;
                allPigs.forEach(p => { if (!p.isDead && p.x === rx && p.y === ry) p.takeDamage(1); });
            } else {
                this.takeDamage(1); // Hard Wall Recoil
            }
        }
    }

    /**
     * Punch 1 square ahead (affects 3 squares perp to direction)
     * @param {Array<Pig>} allPigs 
     */
    punch(allPigs) {
        if (this.isDead) return;

        const targetSquares = [];
        switch(this.direction) {
            case 'N': 
                targetSquares.push({x: this.x - 1, y: this.y - 1}, {x: this.x, y: this.y - 1}, {x: this.x + 1, y: this.y - 1});
                break;
            case 'S':
                targetSquares.push({x: this.x - 1, y: this.y + 1}, {x: this.x, y: this.y + 1}, {x: this.x + 1, y: this.y + 1});
                break;
            case 'E':
                targetSquares.push({x: this.x + 1, y: this.y - 1}, {x: this.x + 1, y: this.y}, {x: this.x + 1, y: this.y + 1});
                break;
            case 'W':
                targetSquares.push({x: this.x - 1, y: this.y - 1}, {x: this.x - 1, y: this.y}, {x: this.x - 1, y: this.y + 1});
                break;
        }

        allPigs.forEach(otherPig => {
            if (otherPig === this || otherPig.isDead) return;
            const hit = targetSquares.some(sq => sq.x === otherPig.x && sq.y === otherPig.y);
            if (hit) otherPig.takeDamage(1);
        });

        // PUNCH WALL: Recoil if punching a wall
        const min = (window.gameState && window.gameState.bounds) ? window.gameState.bounds.min : 0;
        const max = (window.gameState && window.gameState.bounds) ? window.gameState.bounds.max : 9;
        const moves = { 'N': { x: 0, y: -1 }, 'S': { x: 0, y: 1 }, 'E': { x: 1, y: 0 }, 'W': { x: -1, y: 0 } };
        const nextX = this.x + moves[this.direction].x;
        const nextY = this.y + moves[this.direction].y;
        
        const outOfBounds = nextX < min || nextX > max || nextY < min || nextY > max;
        
        if (outOfBounds) {
            if (window.gameSettings?.walls === 'loop') {
                // Portal Punch! Strikes a random area
                const rx = Math.floor(Math.random()*(max-min+1))+min;
                const ry = Math.floor(Math.random()*(max-min+1))+min;
                allPigs.forEach(p => { if (!p.isDead && p.x === rx && p.y === ry) p.takeDamage(1); });
            } else {
                this.takeDamage(1); // Hard Wall Recoil
            }
        }
    }

    /**
     * Heal 1 point of damage (max 5)
     */
    repair() {
        if (this.isDead) return;
        if (this.health < 5) {
            this.health++;
        }
    }


    // --- INTERNAL ENGINE FUNCTIONS ---

    /**
     * Static function to drop two pigs randomly on the board
     */
    static create(p1Icon, p2Icon) {
        const dirs = ['N', 'S', 'E', 'W'];
        
        // Random Pos 1
        const p1X = Math.floor(Math.random() * 10);
        const p1Y = Math.floor(Math.random() * 10);
        const p1Dir = dirs[Math.floor(Math.random() * 4)];

        // Random Pos 2 (different from Pos 1)
        let p2X, p2Y;
        do {
            p2X = Math.floor(Math.random() * 10);
            p2Y = Math.floor(Math.random() * 10);
        } while (p1X === p2X && p1Y === p2Y);
        const p2Dir = dirs[Math.floor(Math.random() * 4)];

        return [
            new Pig('Player 1', p1Icon, p1X, p1Y, p1Dir),
            new Pig('Player 2', p2Icon, p2X, p2Y, p2Dir)
        ];
    }

    /**
     * Handles taking damage and checking for death
     */
    takeDamage(amount) {
        if (this.isDead) return;
        this.health -= amount;
        if (this.health <= 0) {
            this.health = 0;
            this.death();
        }
    }

    /**
     * Kills the pig and turns it into bacon
     */
    death() {
        this.isDead = true;
        this.icon = '🥓'; 
        this.baconAge = 0;
    }
}
