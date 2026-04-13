<?php
class Database {
    private $host = 'localhost';
    private $db   = 'battle_pigs';
    private $user = 'root';
    private $pass = '';
    public $pdo;

    public function __construct() {
        try {
            // First connect to the server without selecting a DB
            $this->pdo = new PDO("mysql:host=$this->host;charset=utf8mb4", $this->user, $this->pass);
            $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
            
            // Create database if not exists
            $this->pdo->exec("CREATE DATABASE IF NOT EXISTS `$this->db` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
            
            // Now switch to the database
            $this->pdo->exec("USE `$this->db` ");

            // Ensure tables exist
            $this->setupTables();

        } catch (PDOException $e) {
            die("Connection Error: " . $e->getMessage());
        }
    }

    private function setupTables() {
        $sqlUsers = "CREATE TABLE IF NOT EXISTS users (
            id INT AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(50) NOT NULL UNIQUE,
            password VARCHAR(255) NOT NULL,
            wins INT DEFAULT 0,
            loses INT DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )";
        $this->pdo->exec($sqlUsers);

        $sqlGames = "CREATE TABLE IF NOT EXISTS games (
            id INT AUTO_INCREMENT PRIMARY KEY,
            game_code VARCHAR(10) NOT NULL UNIQUE,
            host_id INT NOT NULL,
            status ENUM('lobby', 'active', 'finished') DEFAULT 'lobby',
            settings JSON,
            game_state JSON,
            current_round INT DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )";
        $this->pdo->exec($sqlGames);

        $sqlPlayers = "CREATE TABLE IF NOT EXISTS game_players (
            id INT AUTO_INCREMENT PRIMARY KEY,
            game_id INT NOT NULL,
            user_id INT,
            slot_id INT NOT NULL,
            name VARCHAR(50),
            avatar VARCHAR(10),
            color VARCHAR(20),
            control VARCHAR(20),
            is_ready BOOLEAN DEFAULT FALSE,
            moves JSON,
            health INT DEFAULT 5,
            x INT, y INT, direction CHAR(1),
            FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE
        )";
        $this->pdo->exec($sqlPlayers);
    }

    // USER MANAGEMENT
    public function register($username, $password) {
        $hash = password_hash($password, PASSWORD_DEFAULT);
        try {
            $sql = "INSERT INTO users (username, password) VALUES (?, ?)";
            return $this->pdo->prepare($sql)->execute([$username, $hash]);
        } catch(PDOException $e) { return false; }
    }

    public function login($username, $password) {
        $sql = "SELECT * FROM users WHERE username = ?";
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute([$username]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);
        
        if ($user && password_verify($password, $user['password'])) {
            return $user;
        }
        return false;
    }

    public function updateStats($userId, $won) {
        $field = $won ? 'wins' : 'loses';
        $sql = "UPDATE users SET $field = $field + 1 WHERE id = ?";
        return $this->pdo->prepare($sql)->execute([$userId]);
    }

    public function getUserStats($userId) {
        $sql = "SELECT username, wins, loses FROM users WHERE id = ?";
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute([$userId]);
        return $stmt->fetch(PDO::FETCH_ASSOC);
    }

    // MULTIPLAYER MANAGEMENT
    public function createGame($hostId, $settings) {
        $code = strtoupper(substr(md5(uniqid()), 0, 6)); // 6-char random code
        $sql = "INSERT INTO games (game_code, host_id, settings, status) VALUES (?, ?, ?, 'lobby')";
        $this->pdo->prepare($sql)->execute([$code, $hostId, json_encode($settings)]);
        return $code;
    }

    public function getGameByCode($code) {
        $sql = "SELECT * FROM games WHERE game_code = ?";
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute([$code]);
        return $stmt->fetch(PDO::FETCH_ASSOC);
    }

    public function joinGame($gameId, $userId, $pigData) {
        // Check if player already in game
        $sqlCheck = "SELECT * FROM game_players WHERE game_id = ? AND user_id = ?";
        $stmt = $this->pdo->prepare($sqlCheck);
        $stmt->execute([$gameId, $userId]);
        if ($stmt->fetch()) return true;

        // Get current player count to assign slot_id
        $sqlCount = "SELECT COUNT(*) FROM game_players WHERE game_id = ?";
        $stmtCount = $this->pdo->prepare($sqlCount);
        $stmtCount->execute([$gameId]);
        $slotId = $stmtCount->fetchColumn() + 1;

        $sql = "INSERT INTO game_players (game_id, user_id, slot_id, name, avatar, color, control) VALUES (?, ?, ?, ?, ?, ?, ?)";
        return $this->pdo->prepare($sql)->execute([
            $gameId, $userId, $slotId, 
            $pigData['name'], $pigData['avatar'], $pigData['color'], 'human'
        ]);
    }

    public function getPlayers($gameId) {
        $sql = "SELECT * FROM game_players WHERE game_id = ? ORDER BY slot_id ASC";
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute([$gameId]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }
}
$db = new Database();
?>
