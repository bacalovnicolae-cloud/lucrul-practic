/* ============================================
   CYBER ARENA SURVIVAL - GAME ENGINE
   ============================================ */

// ============================================
// GAME CONFIGURATION
// ============================================

const CONFIG = {
    CANVAS_WIDTH: 0,
    CANVAS_HEIGHT: 0,
    DIFFICULTY: {
        easy: { spawnRate: 3000, enemyHealth: 1, enemySpeed: 2, playerSpeed: 5 },
        normal: { spawnRate: 2000, enemyHealth: 2, enemySpeed: 3, playerSpeed: 5 },
        hard: { spawnRate: 1200, enemyHealth: 3, enemySpeed: 4, playerSpeed: 5 }
    },
    FPS_TARGET: 60,
    COLLISION_BUFFER: 5,
    POWERUP_SPAWN_INTERVAL: 8000,
    BOSS_SPAWN_LEVEL: 3,
    BOSS_FREQUENCY: 5
};

// ============================================
// VECTOR CLASS - UTILITY
// ============================================

class Vector {
    constructor(x = 0, y = 0) {
        this.x = x;
        this.y = y;
    }

    add(v) {
        this.x += v.x;
        this.y += v.y;
        return this;
    }

    subtract(v) {
        this.x -= v.x;
        this.y -= v.y;
        return this;
    }

    multiply(scalar) {
        this.x *= scalar;
        this.y *= scalar;
        return this;
    }

    distance(v) {
        const dx = this.x - v.x;
        const dy = this.y - v.y;
        return Math.sqrt(dx * dx + dy * dy);
    }

    length() {
        return Math.sqrt(this.x * this.x + this.y * this.y);
    }

    normalize() {
        const len = this.length();
        if (len > 0) {
            this.x /= len;
            this.y /= len;
        }
        return this;
    }

    clone() {
        return new Vector(this.x, this.y);
    }
}

// ============================================
// PLAYER CLASS
// ============================================

class Player {
    constructor(x, y) {
        this.position = new Vector(x, y);
        this.velocity = new Vector(0, 0);
        this.radius = 15;
        this.maxHealth = 100;
        this.health = this.maxHealth;
        this.speed = CONFIG.DIFFICULTY[gameManager.difficulty].playerSpeed;
        this.fireRate = 100; // milliseconds
        this.lastFireTime = 0;
        this.firepower = 1;
        this.angle = 0;
        this.isHit = false;
        this.hitFlashTime = 0;
    }

    handleInput(keys) {
        this.velocity.x = 0;
        this.velocity.y = 0;

        // Mișcare WASD / Săgeți
        if (keys['w'] || keys['arrowup']) this.velocity.y -= this.speed;
        if (keys['s'] || keys['arrowdown']) this.velocity.y += this.speed;
        if (keys['a'] || keys['arrowleft']) this.velocity.x -= this.speed;
        if (keys['d'] || keys['arrowright']) this.velocity.x += this.speed;

        // Update angle către mouse
        if (gameManager.mousePos) {
            const dx = gameManager.mousePos.x - this.position.x;
            const dy = gameManager.mousePos.y - this.position.y;
            this.angle = Math.atan2(dy, dx);
        }
    }

    update() {
        // Limitare pozițție în canvas
        this.position.add(this.velocity);
        
        if (this.position.x - this.radius < 0) this.position.x = this.radius;
        if (this.position.x + this.radius > CONFIG.CANVAS_WIDTH) this.position.x = CONFIG.CANVAS_WIDTH - this.radius;
        if (this.position.y - this.radius < 0) this.position.y = this.radius;
        if (this.position.y + this.radius > CONFIG.CANVAS_HEIGHT) this.position.y = CONFIG.CANVAS_HEIGHT - this.radius;

        // Update flash effect când este lovit
        if (this.isHit) {
            this.hitFlashTime--;
            if (this.hitFlashTime <= 0) {
                this.isHit = false;
            }
        }

        // Regenerare health (lent)
        if (this.health < this.maxHealth && gameManager.score % 100 === 0) {
            this.health = Math.min(this.health + 0.1, this.maxHealth);
        }
    }

    takeDamage(amount) {
        this.health = Math.max(0, this.health - amount);
        this.isHit = true;
        this.hitFlashTime = 10;
        gameManager.playSound('hit');

        // Screen flash effect
        const canvas = document.getElementById('gameCanvas');
        canvas.classList.add('hit-effect');
        setTimeout(() => canvas.classList.remove('hit-effect'), 200);

        if (this.health <= 0) {
            gameManager.endGame();
        }
    }

    heal(amount) {
        this.health = Math.min(this.health + amount, this.maxHealth);
    }

    fire() {
        const now = Date.now();
        if (now - this.lastFireTime > this.fireRate) {
            const projectile = new Projectile(
                this.position.x,
                this.position.y,
                this.angle,
                this.firepower
            );
            gameManager.projectiles.push(projectile);
            this.lastFireTime = now;
            gameManager.playSound('shoot');
        }
    }

    draw(ctx) {
        ctx.save();

        // Efect de flash când este lovit
        if (this.isHit) {
            ctx.globalAlpha = 0.5 + Math.random() * 0.5;
        }

        // Desenare corp playerul
        ctx.fillStyle = '#00ff99';
        ctx.shadowColor = 'rgba(0, 255, 153, 0.8)';
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.arc(this.position.x, this.position.y, this.radius, 0, Math.PI * 2);
        ctx.fill();

        // Desenare direcție (săgeată)
        ctx.strokeStyle = '#00ccff';
        ctx.lineWidth = 2;
        const arrowLength = this.radius * 1.5;
        ctx.beginPath();
        ctx.moveTo(
            this.position.x + Math.cos(this.angle) * this.radius,
            this.position.y + Math.sin(this.angle) * this.radius
        );
        ctx.lineTo(
            this.position.x + Math.cos(this.angle) * arrowLength,
            this.position.y + Math.sin(this.angle) * arrowLength
        );
        ctx.stroke();

        // Aură rotativă
        ctx.strokeStyle = `rgba(0, 255, 153, ${0.5 + Math.sin(gameManager.frameCount / 10) * 0.3})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.position.x, this.position.y, this.radius * 1.2, 0, Math.PI * 2);
        ctx.stroke();

        ctx.restore();
    }
}

// ============================================
// PROJECTILE CLASS
// ============================================

class Projectile {
    constructor(x, y, angle, firepower = 1) {
        this.position = new Vector(x, y);
        this.velocity = new Vector(
            Math.cos(angle) * 6,
            Math.sin(angle) * 6
        );
        this.radius = 5;
        this.damage = 1 * firepower;
        this.angle = angle;
        this.lifetime = 5000; // ms
        this.createdAt = Date.now();
    }

    update() {
        this.position.add(this.velocity);

        // Verificare lifetime
        if (Date.now() - this.createdAt > this.lifetime) {
            return false; // Mark for deletion
        }

        // Verificare limite canvas
        if (
            this.position.x < -20 ||
            this.position.x > CONFIG.CANVAS_WIDTH + 20 ||
            this.position.y < -20 ||
            this.position.y > CONFIG.CANVAS_HEIGHT + 20
        ) {
            return false;
        }

        return true;
    }

    draw(ctx) {
        ctx.save();

        // Rotire în direcția mișcării
        ctx.translate(this.position.x, this.position.y);
        ctx.rotate(this.angle);

        // Gradient pentru proiectil
        const gradient = ctx.createLinearGradient(-this.radius, 0, this.radius, 0);
        gradient.addColorStop(0, 'rgba(255, 190, 11, 0.5)');
        gradient.addColorStop(0.5, '#ffbe0b');
        gradient.addColorStop(1, 'rgba(255, 190, 11, 0.5)');

        ctx.fillStyle = gradient;
        ctx.shadowColor = '#ffbe0b';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}

// ============================================
// ENEMY CLASS
// ============================================

class Enemy {
    constructor(x, y, type = 'normal') {
        this.position = new Vector(x, y);
        this.velocity = new Vector(0, 0);
        this.type = type;
        this.radius = type === 'boss' ? 25 : 12;
        this.maxHealth = type === 'boss' ? 50 : CONFIG.DIFFICULTY[gameManager.difficulty].enemyHealth;
        this.health = this.maxHealth;
        this.speed = type === 'boss' ? 2 : CONFIG.DIFFICULTY[gameManager.difficulty].enemySpeed;
        this.scoreValue = type === 'boss' ? 500 : 100;
        this.angle = 0;
        this.shootTimer = 0;
    }

    update() {
        // Calcul direcție către player
        const dx = gameManager.player.position.x - this.position.x;
        const dy = gameManager.player.position.y - this.position.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance > 0) {
            this.velocity.x = (dx / distance) * this.speed;
            this.velocity.y = (dy / distance) * this.speed;
            this.angle = Math.atan2(dy, dx);
        }

        this.position.add(this.velocity);

        // Limitare în canvas
        if (this.position.x < this.radius) this.position.x = this.radius;
        if (this.position.x > CONFIG.CANVAS_WIDTH - this.radius) this.position.x = CONFIG.CANVAS_WIDTH - this.radius;
        if (this.position.y < this.radius) this.position.y = this.radius;
        if (this.position.y > CONFIG.CANVAS_HEIGHT - this.radius) this.position.y = CONFIG.CANVAS_HEIGHT - this.radius;

        // Boss shoot logic
        if (this.type === 'boss') {
            this.shootTimer++;
            if (this.shootTimer > 30) {
                this.shootProjectile();
                this.shootTimer = 0;
            }
        }
    }

    shootProjectile() {
        const dx = gameManager.player.position.x - this.position.x;
        const dy = gameManager.player.position.y - this.position.y;
        const angle = Math.atan2(dy, dx);

        const projectile = new EnemyProjectile(
            this.position.x,
            this.position.y,
            angle
        );
        gameManager.enemyProjectiles.push(projectile);
    }

    takeDamage(amount) {
        this.health -= amount;
        return this.health <= 0;
    }

    draw(ctx) {
        ctx.save();

        if (this.type === 'boss') {
            // Boss visual
            ctx.fillStyle = '#ff006e';
            ctx.shadowColor = 'rgba(255, 0, 110, 0.8)';
            ctx.shadowBlur = 20;

            // Hexagon shape
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
                const angle = (i / 6) * Math.PI * 2 + gameManager.frameCount / 20;
                const x = Math.cos(angle) * this.radius;
                const y = Math.sin(angle) * this.radius;
                if (i === 0) ctx.moveTo(this.position.x + x, this.position.y + y);
                else ctx.lineTo(this.position.x + x, this.position.y + y);
            }
            ctx.closePath();
            ctx.fill();

            // Boss glow
            ctx.strokeStyle = 'rgba(255, 0, 110, 0.6)';
            ctx.lineWidth = 2;
            ctx.stroke();
        } else {
            // Normal enemy
            ctx.fillStyle = '#00ccff';
            ctx.shadowColor = 'rgba(0, 204, 255, 0.8)';
            ctx.shadowBlur = 15;
            ctx.beginPath();
            ctx.arc(this.position.x, this.position.y, this.radius, 0, Math.PI * 2);
            ctx.fill();

            // Aură
            ctx.strokeStyle = `rgba(0, 204, 255, ${0.5 + Math.sin(gameManager.frameCount / 15) * 0.3})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(this.position.x, this.position.y, this.radius * 1.3, 0, Math.PI * 2);
            ctx.stroke();
        }

        ctx.restore();
    }
}

// ============================================
// ENEMY PROJECTILE CLASS
// ============================================

class EnemyProjectile {
    constructor(x, y, angle) {
        this.position = new Vector(x, y);
        this.velocity = new Vector(
            Math.cos(angle) * 4,
            Math.sin(angle) * 4
        );
        this.radius = 4;
        this.damage = 10;
        this.lifetime = 8000;
        this.createdAt = Date.now();
    }

    update() {
        this.position.add(this.velocity);

        if (Date.now() - this.createdAt > this.lifetime) {
            return false;
        }

        if (
            this.position.x < -20 ||
            this.position.x > CONFIG.CANVAS_WIDTH + 20 ||
            this.position.y < -20 ||
            this.position.y > CONFIG.CANVAS_HEIGHT + 20
        ) {
            return false;
        }

        return true;
    }

    draw(ctx) {
        ctx.fillStyle = '#ff006e';
        ctx.shadowColor = 'rgba(255, 0, 110, 0.8)';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(this.position.x, this.position.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
    }
}

// ============================================
// POWERUP CLASS
// ============================================

class PowerUp {
    constructor(x, y, type) {
        this.position = new Vector(x, y);
        this.type = type; // 'health', 'firepower'
        this.radius = 10;
        this.rotation = 0;
        this.lifetime = 8000;
        this.createdAt = Date.now();
    }

    update() {
        this.rotation += 0.1;

        if (Date.now() - this.createdAt > this.lifetime) {
            return false;
        }

        return true;
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.position.x, this.position.y);
        ctx.rotate(this.rotation);

        if (this.type === 'health') {
            // Cruce pentru health
            ctx.strokeStyle = '#00ff00';
            ctx.lineWidth = 3;
            ctx.shadowColor = 'rgba(0, 255, 0, 0.8)';
            ctx.shadowBlur = 15;

            ctx.beginPath();
            ctx.moveTo(-this.radius, 0);
            ctx.lineTo(this.radius, 0);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(0, -this.radius);
            ctx.lineTo(0, this.radius);
            ctx.stroke();
        } else {
            // Stea pentru firepower
            ctx.fillStyle = '#ffbe0b';
            ctx.shadowColor = 'rgba(255, 190, 11, 0.8)';
            ctx.shadowBlur = 15;

            ctx.beginPath();
            for (let i = 0; i < 5; i++) {
                const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
                const x = Math.cos(angle) * this.radius;
                const y = Math.sin(angle) * this.radius;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.fill();
        }

        ctx.restore();
    }
}

// ============================================
// GAME MANAGER CLASS
// ============================================

class GameManager {
    constructor() {
        this.state = 'menu'; // menu, playing, paused, gameover
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d', { alpha: false });
        
        this.player = null;
        this.enemies = [];
        this.projectiles = [];
        this.enemyProjectiles = [];
        this.powerups = [];

        this.score = 0;
        this.level = 1;
        this.difficulty = 'normal';
        this.startTime = 0;
        this.elapsedTime = 0;
        this.frameCount = 0;
        this.lastFrameTime = 0;
        this.fps = 60;

        this.keys = {};
        this.mousePos = null;
        this.soundEnabled = true;

        this.enemySpawnTimer = 0;
        this.powerupSpawnTimer = 0;
        this.enemiesKilled = 0;
        this.bossSpawned = false;

        this.setupEventListeners();
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
    }

    resizeCanvas() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight - 160; // Account for header/footer
        CONFIG.CANVAS_WIDTH = this.canvas.width;
        CONFIG.CANVAS_HEIGHT = this.canvas.height;
    }

    setupEventListeners() {
        // Menu buttons
        document.getElementById('startBtn').addEventListener('click', () => this.startGame());
        document.getElementById('instructionsBtn').addEventListener('click', () => {
            document.getElementById('instructionsPanel').classList.remove('hidden');
        });
        document.getElementById('leaderboardBtn').addEventListener('click', () => this.showLeaderboard());

        document.getElementById('difficultySelect').addEventListener('change', (e) => {
            this.difficulty = e.target.value;
        });

        // Game controls
        document.getElementById('pauseBtn').addEventListener('click', () => this.togglePause());
        document.getElementById('resumeBtn').addEventListener('click', () => this.togglePause());
        document.getElementById('soundBtn').addEventListener('click', () => this.toggleSound());

        document.getElementById('menuBtn').addEventListener('click', () => this.returnToMenu());
        document.getElementById('pauseMenuBtn').addEventListener('click', () => this.returnToMenu());

        document.getElementById('restartBtn').addEventListener('click', () => this.startGame());
        document.getElementById('mainMenuBtn').addEventListener('click', () => this.returnToMenu());

        // Mode toggle
        document.getElementById('modeToggle').addEventListener('click', () => {
            document.body.classList.toggle('neon-mode');
            localStorage.setItem('neon-mode', document.body.classList.contains('neon-mode'));
        });

        // Keyboard input
        document.addEventListener('keydown', (e) => {
            this.keys[e.key.toLowerCase()] = true;

            if (e.key.toLowerCase() === ' ') {
                e.preventDefault();
                if (this.state === 'playing') this.player.fire();
            }
            if (e.key.toLowerCase() === 'p') {
                if (this.state === 'playing' || this.state === 'paused') {
                    this.togglePause();
                }
            }
            if (e.key.toLowerCase() === 'm') {
                this.toggleSound();
            }
        });

        document.addEventListener('keyup', (e) => {
            this.keys[e.key.toLowerCase()] = false;
        });

        // Mouse tracking
        document.addEventListener('mousemove', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            this.mousePos = {
                x: e.clientX - rect.left,
                y: e.clientY - rect.top
            };
        });

        // Load neon mode preference
        if (localStorage.getItem('neon-mode') === 'true') {
            document.body.classList.add('neon-mode');
        }
    }

    startGame() {
        // Hide all panels
        document.getElementById('menuPanel').classList.add('hidden');
        document.getElementById('gameOverPanel').classList.add('hidden');
        document.getElementById('pausePanel').classList.add('hidden');

        // Reset game state
        this.state = 'playing';
        this.score = 0;
        this.level = 1;
        this.startTime = Date.now();
        this.elapsedTime = 0;
        this.frameCount = 0;
        this.enemySpawnTimer = 0;
        this.powerupSpawnTimer = 0;
        this.enemiesKilled = 0;
        this.bossSpawned = false;

        // Create player
        this.player = new Player(CONFIG.CANVAS_WIDTH / 2, CONFIG.CANVAS_HEIGHT / 2);

        // Clear all game objects
        this.enemies = [];
        this.projectiles = [];
        this.enemyProjectiles = [];
        this.powerups = [];

        // Start game loop
        this.gameLoop();
    }

    togglePause() {
        if (this.state === 'playing') {
            this.state = 'paused';
            document.getElementById('pausePanel').classList.remove('hidden');
            document.getElementById('pauseScore').textContent = this.score;
            document.getElementById('pauseLevel').textContent = this.level;
        } else if (this.state === 'paused') {
            this.state = 'playing';
            document.getElementById('pausePanel').classList.add('hidden');
            this.gameLoop();
        }
    }

    toggleSound() {
        this.soundEnabled = !this.soundEnabled;
        const btn = document.getElementById('soundBtn');
        btn.textContent = this.soundEnabled ? '🔊 SUNET ON' : '🔇 SUNET OFF';
    }

    returnToMenu() {
        this.state = 'menu';
        document.getElementById('menuPanel').classList.remove('hidden');
        document.getElementById('gameOverPanel').classList.add('hidden');
        document.getElementById('pausePanel').classList.add('hidden');
        
        // Clear canvas
        this.ctx.fillStyle = 'rgba(10, 14, 39, 0.9)';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }

    showLeaderboard() {
        const leaderboard = this.getLeaderboard();
        const leaderboardList = document.getElementById('leaderboardList');

        if (leaderboard.length === 0) {
            leaderboardList.innerHTML = '<p>Niciun scor salvat. Joacă jocul pentru a apărea aici!</p>';
        } else {
            leaderboardList.innerHTML = leaderboard
                .map((score, index) => `
                    <div class="leaderboard-item">
                        <span class="leaderboard-rank">#${index + 1}</span>
                        <span>${score.name || 'Jucător'}</span>
                        <span class="leaderboard-score">${score.score} (Nivel ${score.level})</span>
                    </div>
                `).join('');
        }

        document.getElementById('leaderboardPanel').classList.remove('hidden');
    }

    endGame() {
        this.state = 'gameover';

        // Save score
        this.saveScore();

        // Update game over panel
        document.getElementById('finalScore').textContent = this.score;
        document.getElementById('finalLevel').textContent = this.level;
        document.getElementById('finalTime').textContent = this.formatTime(this.elapsedTime);
        document.getElementById('enemiesKilled').textContent = this.enemiesKilled;

        document.getElementById('gameOverPanel').classList.remove('hidden');
    }

    saveScore() {
        let leaderboard = JSON.parse(localStorage.getItem('cyberArenaLeaderboard') || '[]');
        leaderboard.push({
            score: this.score,
            level: this.level,
            time: this.elapsedTime,
            date: new Date().toLocaleString()
        });
        leaderboard.sort((a, b) => b.score - a.score);
        leaderboard = leaderboard.slice(0, 10);
        localStorage.setItem('cyberArenaLeaderboard', JSON.stringify(leaderboard));
    }

    getLeaderboard() {
        return JSON.parse(localStorage.getItem('cyberArenaLeaderboard') || '[]');
    }

    updateLevel() {
        // Level increases every 1000 points
        const newLevel = Math.floor(this.score / 1000) + 1;
        if (newLevel > this.level) {
            this.level = newLevel;
            this.showMessage(`⭐ LEVEL UP! ${this.level} ⭐`);

            // Spawn boss at level 3 and every 5 levels
            if (this.level === 3 || (this.level > 3 && (this.level - 3) % CONFIG.BOSS_FREQUENCY === 0)) {
                this.bossSpawned = false;
            }
        }
    }

    showMessage(text) {
        const messageEl = document.getElementById('gameMessage');
        messageEl.textContent = text;
        messageEl.classList.remove('hidden');

        setTimeout(() => {
            messageEl.classList.add('hidden');
        }, 2000);
    }

    spawnEnemy() {
        const edge = Math.random();
        let x, y;

        if (edge < 0.25) {
            x = Math.random() * this.canvas.width;
            y = -20;
        } else if (edge < 0.5) {
            x = Math.random() * this.canvas.width;
            y = this.canvas.height + 20;
        } else if (edge < 0.75) {
            x = -20;
            y = Math.random() * this.canvas.height;
        } else {
            x = this.canvas.width + 20;
            y = Math.random() * this.canvas.height;
        }

        // Chance to spawn boss
        let type = 'normal';
        if (this.level >= 3 && !this.bossSpawned && Math.random() < 0.02) {
            type = 'boss';
            this.bossSpawned = true;
            this.showMessage('🔴 BOSS INBOUND! 🔴');
        }

        const enemy = new Enemy(x, y, type);
        this.enemies.push(enemy);
    }

    spawnPowerUp() {
        if (this.enemies.length === 0) return;

        const randomEnemy = this.enemies[Math.floor(Math.random() * this.enemies.length)];
        const type = Math.random() < 0.6 ? 'health' : 'firepower';
        const powerup = new PowerUp(randomEnemy.position.x, randomEnemy.position.y, type);
        this.powerups.push(powerup);
    }

    checkCollisions() {
        // Player vs Enemy projectiles
        for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
            const proj = this.enemyProjectiles[i];
            const dist = this.player.position.distance(proj.position);

            if (dist < this.player.radius + proj.radius) {
                this.player.takeDamage(proj.damage);
                this.enemyProjectiles.splice(i, 1);
            }
        }

        // Player projectiles vs Enemies
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const proj = this.projectiles[i];

            for (let j = this.enemies.length - 1; j >= 0; j--) {
                const enemy = this.enemies[j];
                const dist = proj.position.distance(enemy.position);

                if (dist < proj.radius + enemy.radius) {
                    if (enemy.takeDamage(proj.damage)) {
                        // Enemy defeated
                        this.score += enemy.scoreValue;
                        this.enemiesKilled++;
                        this.enemies.splice(j, 1);

                        // 20% chance to drop powerup
                        if (Math.random() < 0.2) {
                            const type = Math.random() < 0.6 ? 'health' : 'firepower';
                            const powerup = new PowerUp(enemy.position.x, enemy.position.y, type);
                            this.powerups.push(powerup);
                        }
                    }

                    this.projectiles.splice(i, 1);
                    break;
                }
            }
        }

        // Player vs Enemies (collision damage)
        for (const enemy of this.enemies) {
            const dist = this.player.position.distance(enemy.position);
            if (dist < this.player.radius + enemy.radius) {
                const damage = enemy.type === 'boss' ? 5 : 1;
                this.player.takeDamage(damage);
                enemy.position = new Vector(
                    Math.random() * this.canvas.width,
                    Math.random() * this.canvas.height
                );
            }
        }

        // Player vs PowerUps
        for (let i = this.powerups.length - 1; i >= 0; i--) {
            const powerup = this.powerups[i];
            const dist = this.player.position.distance(powerup.position);

            if (dist < this.player.radius + powerup.radius) {
                if (powerup.type === 'health') {
                    this.player.heal(25);
                    this.showMessage('💚 +25 HP');
                } else {
                    this.player.firepower += 0.5;
                    this.showMessage('⚡ FIREPOWER UP');
                }
                this.powerups.splice(i, 1);
                this.playSound('powerup');
            }
        }
    }

    update() {
        if (this.state !== 'playing') return;

        this.frameCount++;
        this.elapsedTime = Math.floor((Date.now() - this.startTime) / 1000);

        // Update player
        this.player.handleInput(this.keys);
        this.player.update();

        // Update and filter projectiles
        this.projectiles = this.projectiles.filter(p => p.update());

        // Update enemies
        for (const enemy of this.enemies) {
            enemy.update();
        }

        // Update enemy projectiles
        this.enemyProjectiles = this.enemyProjectiles.filter(p => p.update());

        // Update powerups
        this.powerups = this.powerups.filter(p => p.update());

        // Spawn enemies
        const spawnRate = CONFIG.DIFFICULTY[this.difficulty].spawnRate;
        this.enemySpawnTimer++;
        if (this.enemySpawnTimer > spawnRate / 20) {
            this.spawnEnemy();
            this.enemySpawnTimer = 0;
        }

        // Spawn powerups periodically
        this.powerupSpawnTimer++;
        if (this.powerupSpawnTimer > CONFIG.POWERUP_SPAWN_INTERVAL / 20) {
            this.spawnPowerUp();
            this.powerupSpawnTimer = 0;
        }

        // Check collisions
        this.checkCollisions();

        // Update level
        this.updateLevel();

        // Update UI
        this.updateUI();
    }

    updateUI() {
        document.getElementById('score').textContent = this.score;
        document.getElementById('level').textContent = this.level;
        document.getElementById('timer').textContent = this.formatTime(this.elapsedTime);
        document.getElementById('fps').textContent = Math.round(this.fps);
        document.getElementById('enemyCount').textContent = this.enemies.length;

        // HP Bar
        const hpPercent = (this.player.health / this.player.maxHealth) * 100;
        document.getElementById('hpBar').style.width = hpPercent + '%';
        document.getElementById('hpText').textContent = `${Math.ceil(this.player.health)} / ${this.player.maxHealth}`;
    }

    formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    }

    draw() {
        // Clear canvas with gradient
        const gradient = this.ctx.createLinearGradient(0, 0, this.canvas.width, this.canvas.height);
        gradient.addColorStop(0, 'rgba(10, 14, 39, 0.9)');
        gradient.addColorStop(1, 'rgba(26, 31, 58, 0.9)');
        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw grid background effect
        this.drawGrid();

        if (this.state !== 'playing' && this.state !== 'paused') return;

        // Draw game objects
        this.player.draw(this.ctx);

        for (const enemy of this.enemies) {
            enemy.draw(this.ctx);
        }

        for (const projectile of this.projectiles) {
            projectile.draw(this.ctx);
        }

        for (const projectile of this.enemyProjectiles) {
            projectile.draw(this.ctx);
        }

        for (const powerup of this.powerups) {
            powerup.draw(this.ctx);
        }

        // Draw FPS counter
        this.drawFPS();
    }

    drawGrid() {
        const gridSize = 50;
        this.ctx.strokeStyle = 'rgba(0, 255, 153, 0.05)';
        this.ctx.lineWidth = 1;

        for (let x = 0; x < this.canvas.width; x += gridSize) {
            this.ctx.beginPath();
            this.ctx.moveTo(x, 0);
            this.ctx.lineTo(x, this.canvas.height);
            this.ctx.stroke();
        }

        for (let y = 0; y < this.canvas.height; y += gridSize) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, y);
            this.ctx.lineTo(this.canvas.width, y);
            this.ctx.stroke();
        }
    }

    drawFPS() {
        const now = Date.now();
        if (this.lastFrameTime > 0) {
            this.fps = 1000 / (now - this.lastFrameTime);
        }
        this.lastFrameTime = now;
    }

    playSound(type) {
        if (!this.soundEnabled) return;

        try {
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);

            gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);

            switch (type) {
                case 'shoot':
                    oscillator.frequency.value = 800;
                    oscillator.start(audioContext.currentTime);
                    oscillator.stop(audioContext.currentTime + 0.1);
                    break;
                case 'hit':
                    oscillator.frequency.value = 400;
                    oscillator.start(audioContext.currentTime);
                    oscillator.stop(audioContext.currentTime + 0.15);
                    break;
                case 'powerup':
                    oscillator.frequency.value = 1200;
                    oscillator.start(audioContext.currentTime);
                    oscillator.stop(audioContext.currentTime + 0.2);
                    break;
            }
        } catch (e) {
            // Silent fail if audio context not available
        }
    }

    gameLoop() {
        if (this.state !== 'playing') return;

        this.update();
        this.draw();

        requestAnimationFrame(() => this.gameLoop());
    }
}

// ============================================
// INITIALIZATION
// ============================================

const gameManager = new GameManager();

// Start with menu visible
document.getElementById('menuPanel').classList.remove('hidden');
