/**
 * Battle Pigs - Artificial Intelligence
 */
class BattleAI {
    /**
     * Main entry point to generate 5 moves for a pig
     */
    static generateMoves(pig, gameState, level) {
        const moves = [];
        for (let i = 0; i < 5; i++) {
            switch(level) {
                case 'ai-easy': moves.push(this.getEasyMove()); break;
                case 'ai-medium': moves.push(this.getMediumMove(pig, gameState)); break;
                case 'ai-hard': moves.push(this.getHardMove(pig, gameState)); break;
                default: moves.push('P'); break;
            }
        }
        return moves;
    }

    static getEasyMove() {
        let options = ['F', 'TR', 'TL', 'FL', 'P', 'R'];
        if (window.gameSettings && window.gameSettings.items) options.push('DL', 'T');
        return options[Math.floor(Math.random() * options.length)];
    }

    static getMediumMove(pig, gameState) {
        const target = this.getNearestTarget(pig, gameState);
        if (!target) return this.getEasyMove();

        // Distance calc
        const dx = target.x - pig.x;
        const dy = target.y - pig.y;
        
        // 1. If in line of sight, fire laser! (Medium logic loves lasers)
        if (dx === 0 || dy === 0) {
            if (Math.random() > 0.3) return 'FL';
        }

        // 2. If close, punch
        if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) return 'P';

        // 3. Otherwise, move closer
        return this.moveTowards(pig, target);
    }

    static getHardMove(pig, gameState) {
        // Hard logic prioritizes survival
        if (pig.health < 5 && Math.random() > 0.5) return 'R';

        const target = this.getNearestTarget(pig, gameState);
        if (!target) return 'R';

        const dx = target.x - pig.x;
        const dy = target.y - pig.y;

        // Sniper logic: If at distance and aligned, stay and fire
        if ((dx === 0 && Math.abs(dy) > 2) || (dy === 0 && Math.abs(dx) > 2)) {
             // Check if already facing target
             if (this.isFacing(pig, target)) return 'FL';
             return this.faceTarget(pig, target);
        }

        // If too close, punch and move away
        if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) {
            if (this.isFacing(pig, target)) return 'P';
            return this.faceTarget(pig, target);
        }

        return this.moveTowards(pig, target);
    }

    // --- HELPERS ---

    static getNearestTarget(pig, gameState) {
        let nearest = null;
        let minDist = 999;
        
        Object.values(gameState.activePigs).forEach(other => {
            if (other === pig || other.isDead) return;
            const dist = Math.abs(other.x - pig.x) + Math.abs(other.y - pig.y);
            if (dist < minDist) {
                minDist = dist;
                nearest = other;
            }
        });
        return nearest;
    }

    static moveTowards(pig, target) {
        const dx = target.x - pig.x;
        const dy = target.y - pig.y;

        // Try to align X or Y
        if (Math.abs(dx) > Math.abs(dy)) {
            // Need to move horizontally
            const preferredDir = dx > 0 ? 'E' : 'W';
            if (pig.direction === preferredDir) return 'F';
            return this.rotateTowards(pig.direction, preferredDir);
        } else {
            // Need to move vertically
            const preferredDir = dy > 0 ? 'S' : 'N';
            if (pig.direction === preferredDir) return 'F';
            return this.rotateTowards(pig.direction, preferredDir);
        }
    }

    static isFacing(pig, target) {
        const dx = target.x - pig.x;
        const dy = target.y - pig.y;
        if (pig.direction === 'N' && dx === 0 && dy < 0) return true;
        if (pig.direction === 'S' && dx === 0 && dy > 0) return true;
        if (pig.direction === 'E' && dy === 0 && dx > 0) return true;
        if (pig.direction === 'W' && dy === 0 && dx < 0) return true;
        return false;
    }

    static faceTarget(pig, target) {
        const dx = target.x - pig.x;
        const dy = target.y - pig.y;
        let preferredDir = 'N';
        if (Math.abs(dx) > Math.abs(dy)) preferredDir = dx > 0 ? 'E' : 'W';
        else preferredDir = dy > 0 ? 'S' : 'N';
        return this.rotateTowards(pig.direction, preferredDir);
    }

    static rotateTowards(current, target) {
        const sequence = ['N', 'E', 'S', 'W'];
        const curIdx = sequence.indexOf(current);
        const tarIdx = sequence.indexOf(target);
        
        const diff = (tarIdx - curIdx + 4) % 4;
        if (diff === 1) return 'TR';
        if (diff === 3) return 'TL';
        return 'TR'; // Default to right for 180 turns
    }
}
