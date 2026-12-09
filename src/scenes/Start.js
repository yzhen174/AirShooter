import { LEVELS, ENEMY_TYPES } from '../levels.js';
import { Effects } from '../effects.js';

const MAX_HEALTH = 3;

// registry keys that carry a run's progress from one level to the next
const RUN_KEYS = ['stage', 'wave', 'score', 'playerLevel', 'damage', 'bulletCount', 'health'];

// radius of the visible circle around the player on darkness levels
const LIGHT_RADIUS = 220;

export class Start extends Phaser.Scene {

    constructor() {
        super('Start');
    }

    preload() {
        this.load.image('space-bg', 'assets/space.png');
        this.load.image('stars-tile', 'assets/space-bg.png');
        this.load.image('player', 'assets/player.png');
        this.load.image('laser', 'assets/laser.png');
        this.load.image('enemy', 'assets/enemy.png');
        this.load.image('enemy-fast', 'assets/enemy-fast.png');
        this.load.image('enemy-tanker', 'assets/enemy-tanker.png');
        this.load.image('enemy-armorer', 'assets/enemy-armorer.png');
        this.load.image('enemy-laser', 'assets/enemy-laser.png');
        this.load.image('explosion', 'assets/explosion.png');
        this.load.audio('shoot', 'assets/shoot.ogg');
        this.load.audio('explosion-sound', 'assets/explosion.ogg');
        this.load.audio('lose-health', 'assets/lose-health.ogg');
        this.load.audio('level-up', 'assets/level-up.ogg');
    }

    create() {
        this.gameOver= false;
        this.inGame = false;
        // Phaser reuses this scene object on restart, so clear anything
        // left over from the previous run (its game objects were destroyed)
        this.darkness = null;

        if (this.registry.get('showMainMenu') !== false) {
            this.showMainMenu();
            return;
        }

        this.inGame = true;

        // which level we're on (1-based) and its settings from levels.js
        this.stage = this.registry.get('stage') || 1;
        this.levelConfig = LEVELS[this.stage - 1];

        // background
        const bg = this.levelConfig.background;
        if (bg.tiled) {
            this.background = this.add.tileSprite(640, 360, 1280, 720, bg.key);
            if (bg.tint) this.background.setTint(bg.tint);
        } else {
            this.background = this.add.image(640, 360, bg.key).setDisplaySize(1280, 720);
        }

        // player
        this.player = this.add.image(640, 620, 'player')
            .setScale(0.7);

        // visual effects (see effects.js)
        this.fx = new Effects(this);

        // bubble shown around the player while the Shield power-up is active
        this.shieldRing = this.add.circle(this.player.x, this.player.y, 52)
            .setStrokeStyle(3, 0x66ccff)
            .setFillStyle(0x66ccff, 0.12)
            .setDepth(9)
            .setVisible(false);

        // keyboard input
        this.cursors = this.input.keyboard.createCursorKeys();
        this.keys = this.input.keyboard.addKeys('A,D');

        // play settings
        this.playerSpeed = 400;
        this.last_time = 0;

        // lasers fired by the player
        this.lasers = [];
        this.sound.play('shoot', { volume: 0.3 });
        this.laserSpeed = 600;

        // spacebar shooting
        this.spaceKey = this.input.keyboard.addKey(
            Phaser.Input.Keyboard.KeyCodes.SPACE
        );

        // enemy
        this.enemies = [];

        // enemy spawning settings
        this.lastEnemySpawn = 0;
        this.nextEnemySpawn = 1000;
        this.enemySpawnCooldown = 1200;

        // player score
        this.score = this.registry.get('score') || 0;

        this.scoreText = this.add.text(20, 20, 'Score: ' + this.score, {
            fontSize: '28px',
            color: '#ffffff',
            fontStyle: 'bold'
        }).setDepth(10);

        this.levelText = this.add.text(1260, 20,
            'Level ' + this.stage + ': ' + this.levelConfig.name, {
            fontSize: '24px',
            color: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(1, 0).setDepth(10);

        this.lastShotTime = 0;
        this.shootCooldown = 250; // milliseconds

        // player health
        this.health = this.registry.get('health') ?? MAX_HEALTH;

        // one heart icon per point of health; lost hearts are greyed out
        this.hearts = [];
        for (let i = 0; i < MAX_HEALTH; i++) {
            const heart = this.add.image(36 + i * 40, 72, 'heart').setDepth(10);
            this.hearts.push(heart);
        }
        this.updateHearts();

        this.waveText = this.add.text(20, 98,
            'Wave: ' + (this.registry.get('wave') || 1) + ' / ' + this.levelConfig.waves, {
            fontSize: '24px',
            color: '#ffffff'
        }).setDepth(10);

        // projectiles fired by enemies
        this.enemyBullets = [];
        this.enemyBulletSpeed = 280;

        // enemy shooting timer
        this.lastEnemyShot = 0;
        this.enemyShootCooldown = 1000;

        // temporary protection after being hit
        this.lastPlayerHit = -1000;
        this.playerInvulnerability = 1000;

        // waves
        this.wave = this.registry.get('wave') || 1;
        this.enemiesToSpawn = 5 + (this.wave - 1) * 2;
        this.enemiesSpawned = 0;
        this.waveDelay = 0;

        // restart
        this.restartKey = this.input.keyboard.addKey(
            Phaser.Input.Keyboard.KeyCodes.R
        );

        this.waveAnnouncement = this.add.text(
            640, 300, '', {
            fontSize: '48px',
            color: '#00ffff',
            fontStyle: 'bold',
            align: 'center'
        }
        ).setOrigin(0.5);

        this.waveAnnouncement.setDepth(10);

        // show the level name when it starts
        this.waveAnnouncement.setText(
            'LEVEL ' + this.stage + ': ' + this.levelConfig.name.toUpperCase()
        );
        this.tweens.add({
            targets: this.waveAnnouncement,
            alpha: 0,
            duration: 1500,
            delay: 1500
        });
        this.nextEnemySpawn = this.time.now + 2500;

        // player's XP level (separate from this.stage, which is the map)
        this.playerLevel = this.registry.get('playerLevel') || 1;
        this.damage = this.registry.get('damage') || 1;
        this.bulletCount = this.registry.get('bulletCount') || 1;
        RUN_KEYS.forEach(key => this.registry.remove(key));

        if (this.levelConfig.hazard === 'darkness') {
            this.createDarkness();
        }
        this.shield = 0;
        this.speedUntil = 0;
        this.damageUntil = 0;
        this.immuneUntil = 0;
        this.powerups = [];
        this.effectMessage = this.add.text(640, 65, '', {
            fontSize: '24px', color: '#ffffff'
        }).setOrigin(0.5).setVisible(false).setDepth(10);
        this.effectTimer = null;

        
    }
    addButton(y, label, callback) {
            const button = this.add.rectangle(
        640, y, 768, 120, 0xffffff, 0)
        .setStrokeStyle(2, 0xffffff)
        .setInteractive({useHandCursor: true});

        this.add.text(640, y, label, {
        fontFamily: 'Arial, sans-serif',
        fontStyle: 'bold',
        fontSize: '60px',
        color: '#ffffff'
        }).setOrigin(0.5);

        button.on('pointerdown', callback);
        button.on('pointerover', () => button.setFillStyle(0xffffff, 0.15));
        button.on('pointerout', () => button.setFillStyle(0xffffff, 0));
        }
    showMainMenu() {
    this.inGame = false;
    this.children.removeAll(true);

    this.add.image(640, 360, 'space-bg')
        .setDisplaySize(1280, 720);

    this.add.text(640, 150, 'AIR SHOOTER', {
        fontFamily: 'Arial, sans-serif',
        fontStyle: 'bold',
        fontSize: '78px',
        color: '#ffffff'
    }).setOrigin(0.5);

    this.addButton(390, 'START GAME', () => {
        // a new game always starts fresh from level 1
        RUN_KEYS.forEach(key => this.registry.remove(key));
        this.registry.set('showMainMenu', false);
        this.scene.restart();
    });
}

    update(time) {
        if (!this.inGame) return;
        if (this.gameOver) {
            if (Phaser.Input.Keyboard.JustDown(this.restartKey)) {
                this.scene.restart();
            }
            return;
        }

        let dt = (time - this.last_time) / 1000;
        this.last_time = time;

        // player left and right
        if (this.cursors.left.isDown || this.keys.A.isDown) {
            this.player.x -= this.playerSpeed * dt;
        }

        if (this.cursors.right.isDown || this.keys.D.isDown) {
            this.player.x += this.playerSpeed * dt;
        }
        // keep player inside the screen
        const halfWidth = this.player.displayWidth / 2;

        this.player.x = Phaser.Math.Clamp(
            this.player.x,
            halfWidth,
            1280 - halfWidth
        );

        this.updatePowerups(time, dt);

        // power-up visuals: shield bubble follows the player,
        // and the ship glows gold while Immune is active
        this.shieldRing.setPosition(this.player.x, this.player.y);
        this.shieldRing.setVisible(this.shield > 0);
        this.player.setTint(time < this.immuneUntil ? 0xffe066 : 0xffffff);

        // slowly scroll tiled backgrounds so it feels like flying forward
        if (this.levelConfig.background.tiled) {
            this.background.tilePositionY -= 40 * dt;
        }

        // keep the light circle centered on the player
        if (this.darkness) {
            this.updateDarkness();
        }

        // shoot while holding spacebar
        if (
            this.spaceKey.isDown &&
            time - this.lastShotTime >= (time < this.speedUntil ? this.shootCooldown / 2 : this.shootCooldown)
        ) {
            this.shootLaser();
            this.lastShotTime = time;
            this.sound.play('shoot', { volume: 0.3 });
        }

        // move lasers upward and remove lasers off-screen
        for (let i = this.lasers.length - 1; i >= 0; i--) {
            const laser = this.lasers[i];

            laser.y -= this.laserSpeed * dt;

            if (laser.y < -laser.displayHeight) {
                laser.destroy();
                this.lasers.splice(i, 1);
            }
        }

        // waves difficulty increase
        if (
            this.enemiesSpawned < this.enemiesToSpawn &&
            time > this.nextEnemySpawn
        ) {
            this.spawnEnemy();
            this.enemiesSpawned++;
            this.nextEnemySpawn = time + 1200;
        }

        // move enemies
        const waveSpeedMultiplier =
            (1 + (this.wave - 1) * 0.1) * this.levelConfig.enemySpeedMult;
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const enemy = this.enemies[i];

            this.moveEnemy(enemy, time, dt, waveSpeedMultiplier);

            // in darkness, enemies outside the light circle are invisible
            if (this.darkness) {
                enemy.setAlpha(this.lightLevelAt(enemy.x, enemy.y));
            }

            // each enemy fire at intervals
            if (time >= enemy.nextShot) {
                this.enemyShoot(enemy);

                // enemy's next shot
                const [minDelay, maxDelay] = this.levelConfig.enemyFireDelay;
                enemy.nextShot = time + Phaser.Math.Between(minDelay, maxDelay);
            }

            // remove enemies that leave the bottom
            if (enemy.y > 760) {
                this.destroyEnemy(enemy);
                this.enemies.splice(i, 1);
            }
        }


        // check collisions between lasers and enemies
        for (let i = this.lasers.length - 1; i >= 0; i--) {
            const laser = this.lasers[i];

            for (let j = this.enemies.length - 1; j >= 0; j--) {
                const enemy = this.enemies[j];

                // check whether the laser overlaps the enemy
                if (
                    Phaser.Geom.Intersects.RectangleToRectangle(
                        laser.getBounds(),
                        enemy.getBounds()
                    )
                ) {
                    // destroy both objects
                    laser.destroy();
                    this.lasers.splice(i, 1);

                    // armored enemies lose armor instead of health
                    if (enemy.armor > 0) {
                        this.hitArmor(enemy);
                        break;
                    }

                    enemy.health -= laser.damage;
                    if (enemy.health > 0) {
                        this.fx.enemyHit(enemy, laser.damage);
                        break;
                    }
                    this.fx.enemyKilled(enemy, enemy.points);
                    this.spawnPowerup(enemy);
                    const explosion = this.add.image(
                        enemy.x,
                        enemy.y,
                        'explosion'
                    );

                    explosion.setScale(0.5);
                    explosion.setDepth(5);

                    this.tweens.add({
                        targets: explosion,
                        scale: 1,
                        alpha: 0,
                        duration: 300,
                        onComplete: () => explosion.destroy()
                    });
                    this.destroyEnemy(enemy);
                    this.sound.play('explosion-sound', { volume: 0.5 });

                    // remove them from their arrays
                    this.enemies.splice(j, 1);

                    // award points
                    this.score += enemy.points;

                    // update the score display
                    this.scoreText.setText('Score: ' + this.score);
                    this.checkLevelUp();

                    break;

                }
            }
        }


        // move enemy bullets and check for player hits
        for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
            const bullet = this.enemyBullets[i];

            bullet.x += bullet.vx * dt;
            bullet.y += bullet.vy * dt;

            // remove bullets that leave the screen
            if (bullet.y > 760 || bullet.x < -50 || bullet.x > 1330) {
                bullet.destroy();
                this.enemyBullets.splice(i, 1);
                continue;
            }

            // damage the player if hit, with temporary invulnerability
            if (
                time - this.lastPlayerHit >= this.playerInvulnerability &&
                Phaser.Geom.Intersects.RectangleToRectangle(
                    bullet.getBounds(),
                    this.player.getBounds()
                )
            ) {
                bullet.destroy();
                this.enemyBullets.splice(i, 1);

                if (time < this.immuneUntil) continue;
                if (this.shield > 0) {
                    this.shield--;
                    this.fx.shieldBlock(this.player);
                    continue;
                }
                this.health--;
                this.updateHearts(true);
                this.sound.play('lose-health', { volume: 0.6 });
                this.fx.playerHurt();
                this.lastPlayerHit = time;
                this.tweens.killTweensOf(this.player);

                this.player.setAlpha(1);

                this.tweens.add({
                    targets: this.player,
                    alpha: 0.3,
                    duration: 150,
                    yoyo: true,
                    repeat: 3,
                    onComplete: () => {
                        this.player.setAlpha(1);
                    }
                });

                if (this.health <= 0) {
                    this.gameOver = true;

                    this.registry.set('finalScore', this.score);
                    this.scene.start('GameOver');
                    return;
                }
            }
        }
        if (
            this.enemiesSpawned >= this.enemiesToSpawn &&
            this.enemies.length === 0
        ) {
            if (this.wave >= this.levelConfig.waves) {
                this.completeLevel();
                return;
            }
            this.wave++;
            this.enemiesToSpawn += 2;
            this.enemiesSpawned = 0;

            this.waveText.setText('Wave: ' + this.wave + ' / ' + this.levelConfig.waves);

            // warn the player when new enemy types start appearing this wave
            const startWaves = this.levelConfig.enemyStartWave || {};
            const newEnemies = Object.keys(startWaves)
                .filter(type => startWaves[type] === this.wave)
                .map(type => ENEMY_TYPES[type].name.toUpperCase());
            let announcement = 'WAVE ' + this.wave;
            if (newEnemies.length > 0) {
                announcement += '\nNEW ENEMIES: ' + newEnemies.join(', ');
            }
            this.waveAnnouncement.setText(announcement);
            this.waveAnnouncement.setAlpha(1);

            this.tweens.killTweensOf(this.waveAnnouncement);

            this.tweens.add({
                targets: this.waveAnnouncement,
                alpha: 0,
                duration: 1500,
                delay: 500
            });

            this.nextEnemySpawn = time + 2000;
        }

    }

    // show filled hearts for remaining health and faded ones for lost health;
    // pass justLost = true to make the heart that was just lost shrink away
    updateHearts(justLost = false) {
        this.hearts.forEach((heart, i) => {
            const filled = i < this.health;
            heart.setTint(filled ? 0xff4d6d : 0x444444);
            heart.setAlpha(filled ? 1 : 0.5);
        });

        if (justLost && this.hearts[this.health]) {
            const lostHeart = this.hearts[this.health];
            lostHeart.setScale(1.6);
            this.tweens.add({ targets: lostHeart, scale: 1, duration: 300, ease: 'Back.Out' });
        }
    }

    showPowerupMessage(text) {
        this.effectMessage.setText(text).setVisible(true);
        this.fx.pop(this.effectMessage);
        if (this.effectTimer) this.effectTimer.remove();
        this.effectTimer = this.time.delayedCall(2300, () => {
            this.effectMessage.setVisible(false);
        });
    }

    applyPowerup(type, time) {
        if (type === 'Shield') {
            this.shield = 3;
            this.showPowerupMessage('Shield: blocks 3 attacks');
        } else if (type === 'Speed up') {
            this.speedUntil = time + 4000;
            this.showPowerupMessage('Speed up: faster attacks for 4 seconds');
        } else if (type === '2x Damage') {
            this.damageUntil = time + 4000;
            this.showPowerupMessage('2x Damage: double damage for 4 seconds');
        } else if (type === 'Immune') {
            this.immuneUntil = time + 2000;
            this.showPowerupMessage('Immune: immune to attacks for 2 seconds');
        }
    }

    spawnPowerup(enemy) {
        if (Math.random() >= 0.25) return;
        const types = ['Shield', 'Speed up', '2x Damage', 'Immune'];
        const type = Phaser.Utils.Array.GetRandom(types);
        const powerup = this.add.text(enemy.x, enemy.y, type, {
            fontSize: '20px', color: '#ffff00'
        }).setOrigin(0.5);
        powerup.powerup_type = type;
        this.powerups.push(powerup);
    }

    updatePowerups(time, dt) {
        for (let i = this.powerups.length - 1; i >= 0; i--) {
            const powerup = this.powerups[i];
            powerup.y += 140 * dt;
            if (Phaser.Geom.Intersects.RectangleToRectangle(
                powerup.getBounds(), this.player.getBounds()
            )) {
                this.applyPowerup(powerup.powerup_type, time);
                powerup.destroy();
                this.powerups.splice(i, 1);
            } else if (powerup.y > 760) {
                powerup.destroy();
                this.powerups.splice(i, 1);
            }
        }
    }
    threshold(level) {const n = level; return (n*(n+1)*(2*n+1)/6)*10;}
    checkLevelUp() {
        while (this.score >= this.threshold(this.playerLevel)) {
            this.playerLevel++;
            this.sound.play('level-up', { volume: 0.6 });
            this.fx.levelUp(this.player);
            if (this.playerLevel % 2 === 0) {
                this.damage++;
                this.showPowerupMessage('Level up: Damage +1');
            } else {
                this.bulletCount++;
                this.showPowerupMessage('Level up: Bullet +1');
            }
        }
    }

    shootLaser() {
        for (let i = 0; i < this.bulletCount; i++) {
            const laser = this.add.image(
                this.player.x + (i - (this.bulletCount - 1) / 2) * 24,
                this.player.y - this.player.displayHeight / 2,
                'laser'
            );
            laser.damage = this.damage * (this.time.now < this.damageUntil ? 2 : 1);
            laser.setScale(0.8);
            this.lasers.push(laser);
        }
    }

    // pick an enemy type using the level's spawn weights,
    // e.g. { base: 6, sprinter: 4 } gives a 60% / 40% split
    // (types listed in the level's enemyStartWave only appear from that wave on)
    pickEnemyType() {
        const startWaves = this.levelConfig.enemyStartWave || {};
        const available = Object.entries(this.levelConfig.enemies)
            .filter(([type]) => this.wave >= (startWaves[type] || 1));

        const total = available.reduce((sum, [, weight]) => sum + weight, 0);
        let roll = Math.random() * total;
        for (const [type, weight] of available) {
            roll -= weight;
            if (roll < 0) return type;
        }
        return available[0][0];
    }

    spawnEnemy() {
        const enemyType = this.pickEnemyType();
        const stats = ENEMY_TYPES[enemyType];

        const enemy = this.add.image(
            Phaser.Math.Between(80, 1200),
            -40,
            stats.texture
        );

        enemy.setScale(stats.scale);
        enemy.enemyType = enemyType;
        enemy.path = stats.path;
        enemy.shot = stats.shot;
        enemy.points = stats.points;
        enemy.health = Math.ceil(stats.health * this.levelConfig.enemyHealthMult);
        enemy.speed = stats.speed;
        enemy.speedBoost = 1;

        // hover path: the height where this enemy stops, and its strafe direction
        if (enemy.path === 'hover') {
            enemy.hoverY = Phaser.Math.Between(130, 240);
            enemy.strafeDir = Phaser.Math.RND.sign();
        }

        // armor: absorbs hits before health is touched, shown by a bar above the enemy
        enemy.armor = stats.armor || 0;
        enemy.maxArmor = enemy.armor;
        if (enemy.armor > 0) {
            enemy.armorBar = this.add.rectangle(enemy.x, enemy.y, 50, 6, 0x66ccff)
                .setStrokeStyle(1, 0xffffff)
                .setDepth(9);
        }

        enemy.nextShot = this.time.now + Phaser.Math.Between(800, 1800);
        this.enemies.push(enemy);
    }

    // move one enemy according to its path type
    moveEnemy(enemy, time, dt, speedMultiplier) {
        const speed = enemy.speed * speedMultiplier * enemy.speedBoost;

        if (enemy.path === 'straight') {
            enemy.y += speed * dt;

        } else if (enemy.path === 'zigzag') {
            enemy.y += speed * dt;
            enemy.x += Math.sin(time / 150) * 180 * speedMultiplier * dt;

        } else if (enemy.path === 'hover') {
            // fly down to hoverY, then strafe left and right, bouncing off the edges
            if (enemy.y < enemy.hoverY) {
                enemy.y += speed * dt;
            } else {
                enemy.x += enemy.strafeDir * 90 * speedMultiplier * dt;
                if (enemy.x < 80 || enemy.x > 1200) {
                    enemy.strafeDir *= -1;
                }
            }

        } else if (enemy.path === 'hunter') {
            // drift down while steering toward the player's x position
            enemy.y += speed * dt;
            const maxSteer = 110 * speedMultiplier * enemy.speedBoost * dt;
            enemy.x += Phaser.Math.Clamp(this.player.x - enemy.x, -maxSteer, maxSteer);
        }

        enemy.x = Phaser.Math.Clamp(enemy.x, 30, 1250);

        if (enemy.armorBar) {
            enemy.armorBar.setPosition(enemy.x, enemy.y - enemy.displayHeight / 2 - 10);
        }
    }

    // fire one laser straight down, or three in a fan for 'spread' enemies
    enemyShoot(enemy) {
        const angles = enemy.shot === 'spread' ? [-0.3, 0, 0.3] : [0];

        for (const angle of angles) {
            const bullet = this.add.image(
                enemy.x,
                enemy.y + enemy.displayHeight / 2,
                'enemy-laser'
            );

            // velocity: angle 0 is straight down, positive angles lean right
            bullet.vx = Math.sin(angle) * this.enemyBulletSpeed;
            bullet.vy = Math.cos(angle) * this.enemyBulletSpeed;

            // the sprite points up, so rotate it to face its direction of travel
            bullet.setRotation(Math.PI - angle);
            bullet.setScale(0.8);
            // drawn above the darkness layer so shots stay visible
            bullet.setDepth(9);

            this.enemyBullets.push(bullet);
        }
    }

    // a laser hit an armored enemy: remove one armor point instead of health
    hitArmor(enemy) {
        enemy.armor--;
        enemy.armorBar.setScale(enemy.armor / enemy.maxArmor, 1);
        this.fx.armorHit(enemy);

        if (enemy.armor === 0) {
            // armor broken: the enemy turns red and gets faster
            enemy.armorBar.destroy();
            enemy.armorBar = null;
            enemy.baseTint = 0xff7777;
            enemy.setTint(enemy.baseTint);
            enemy.speedBoost = 1.6;
            this.fx.armorBroken(enemy);
        }
    }

    // destroy an enemy along with anything attached to it
    destroyEnemy(enemy) {
        if (enemy.armorBar) enemy.armorBar.destroy();
        enemy.destroy();
    }

    // called when the last wave of a level is cleared
    completeLevel() {
        const isLastLevel = this.stage >= LEVELS.length;

        if (isLastLevel) {
            // TODO: start the boss fight here once it exists
            this.registry.set('finalScore', this.score);
            this.scene.start('Win');
            return;
        }

        // carry the player's progress into the next level
        this.registry.set('stage', this.stage + 1);
        this.registry.set('score', this.score);
        this.registry.set('playerLevel', this.playerLevel);
        this.registry.set('damage', this.damage);
        this.registry.set('bulletCount', this.bulletCount);
        this.registry.set('health', this.health);
        this.scene.start('NextLvl');
    }

    // darkness hazard: a black layer over the level with a soft
    // circle of light cut out around the player
    createDarkness() {
        // build the light texture once: a white circle that fades out at the edge
        if (!this.textures.exists('light')) {
            const size = LIGHT_RADIUS * 2;
            const texture = this.textures.createCanvas('light', size, size);
            const ctx = texture.getContext();
            const gradient = ctx.createRadialGradient(
                LIGHT_RADIUS, LIGHT_RADIUS, 0,
                LIGHT_RADIUS, LIGHT_RADIUS, LIGHT_RADIUS
            );
            gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
            gradient.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
            gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, size, size);
            texture.refresh();
        }

        // above the game objects (depth 5 explosions) but below the HUD (depth 10)
        this.darkness = this.add.renderTexture(0, 0, 1280, 720)
            .setOrigin(0)
            .setDepth(8);
    }

    // how lit a point is: 1 near the player, fading to 0 at the light's edge
    // (matches the light texture, which is solid out to 50% of its radius)
    lightLevelAt(x, y) {
        const distance = Phaser.Math.Distance.Between(x, y, this.player.x, this.player.y);
        const fadeStart = LIGHT_RADIUS * 0.5;
        return Phaser.Math.Clamp(1 - (distance - fadeStart) / (LIGHT_RADIUS - fadeStart), 0, 1);
    }

    updateDarkness() {
        this.darkness.clear();
        this.darkness.fill(0x000000, 0.9);
        this.darkness.erase(
            'light',
            this.player.x - LIGHT_RADIUS,
            this.player.y - LIGHT_RADIUS
        );
    }
}
