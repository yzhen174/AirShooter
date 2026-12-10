import { LEVELS, ENEMY_TYPES } from '../levels.js';
import { Effects } from '../effects.js';
import { addButton } from '../ui.js';
import { TRADER_OFFERS, TRADER_TIERS } from '../trader.js';
import { Boss } from '../boss.js';
import { getHighScore } from '../highscore.js';

const STARTING_HEALTH = 3;
const MAX_HEARTS = 5;        // Reinforced Hull can raise max health up to this
const MAX_SHIELD = 3;
const BASE_PLAYER_SPEED = 400;
const BASE_SHOOT_COOLDOWN = 250; // ms between shots
const AUTO_SHIELD_INTERVAL = 10000; // ms between Auto-Shield charges

// the play area is bigger than the screen; the camera follows the player
const WORLD_WIDTH = 2560;
const WORLD_HEIGHT = 1920;
const SCREEN_WIDTH = 1280;
const SCREEN_HEIGHT = 720;
// how far behind the camera the background scrolls (0 = fixed, 1 = with the world)
const BG_PARALLAX = 0.3;
// how quickly the camera catches up to the player (higher = snappier)
const CAMERA_FOLLOW_SPEED = 9;
// how fast the ship turns to face its target or movement direction (radians per second)
const PLAYER_TURN_SPEED = 14;
// auto-aim only locks on to enemies closer than this
const AUTO_AIM_RANGE = 650;
// in darkness, an enemy must be at least this lit (0-1) to be targeted
const MIN_LIGHT_TO_TARGET = 0.25;

// enemy movement (see moveEnemy)
const ORBIT_RADIUS = 300;        // Tankers circle the player at about this distance
const LUNGE_RANGE = 420;         // Armorers start a dash when this close
const LUNGE_WINDUP = 550;        // ms an Armorer shakes before dashing (the warning)
const LUNGE_DURATION = 450;      // ms a dash lasts
const LUNGE_SPEED_MULT = 4.5;    // dash speed compared to normal speed
const LUNGE_COOLDOWN = 2000;     // ms between dashes
const ENEMY_SPACING = 56;        // enemies push apart if closer than this
const ENEMY_HEALTH_PER_WAVE = 0.15; // enemy health grows by this fraction each wave

// wave size: wave 1 has FIRST_WAVE_ENEMIES, each later wave adds EXTRA_ENEMIES_PER_WAVE
const FIRST_WAVE_ENEMIES = 10;
const EXTRA_ENEMIES_PER_WAVE = 4;
const ENEMY_SPAWN_COOLDOWN = 800; // ms between enemies appearing during a wave

const POWERUP_LIFETIME = 8000;   // ms a dropped power-up stays before vanishing

// registry keys that carry a run's progress from one level to the next
const RUN_KEYS = [
    'stage', 'wave', 'score', 'playerLevel', 'damage', 'bulletCount', 'health',
    'maxHealth', 'moveSpeedMult', 'fireRateMult', 'perks'
];

// radius of the visible circle around the player on darkness levels
const LIGHT_RADIUS = 220;
// how dark the darkness hazard is outside the light (0 = none, 1 = black)
const DARKNESS_ALPHA = 0.9;
// how bright enemies' red eyes are in the dark (0-1)
const EYES_BRIGHTNESS = 0.8;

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
        this.load.image('npc-ship', 'assets/npc-ship.png');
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
        this.boss = null;
        this.cameras.main.setScroll(0, 0);

        if (this.registry.get('showMainMenu') !== false) {
            this.showMainMenu();
            return;
        }

        this.inGame = true;

        // which level we're on (1-based) and its settings from levels.js
        this.stage = this.registry.get('stage') || 1;
        this.levelConfig = LEVELS[this.stage - 1];

        // progress carried over from the previous level (defaults for a new run)
        const registry = this.registry;
        this.wave = registry.get('wave') || 1;
        this.score = registry.get('score') || 0;
        // player's XP level (separate from this.stage, which is the map)
        this.playerLevel = registry.get('playerLevel') || 1;
        this.damage = registry.get('damage') || 1;
        this.bulletCount = registry.get('bulletCount') || 1;
        this.maxHealth = registry.get('maxHealth') || STARTING_HEALTH;
        this.health = registry.get('health') ?? this.maxHealth;
        this.moveSpeedMult = registry.get('moveSpeedMult') || 1;
        this.fireRateMult = registry.get('fireRateMult') || 1;
        this.perks = registry.get('perks') || []; // unique Trader upgrades owned
        RUN_KEYS.forEach(key => registry.remove(key));

        this.createWorld();

        // player starts in the middle of the world
        this.player = this.add.image(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, 'player')
            .setScale(0.7);

        // where the player may fly: the whole world, shrunk to the
        // current screen when the boss arena locks
        this.playArea = new Phaser.Geom.Rectangle(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
        this.cameraLocked = false;
        this.updateCamera(0);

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
        this.keys = this.input.keyboard.addKeys('W,A,S,D');

        // play settings
        this.playerSpeed = BASE_PLAYER_SPEED * this.moveSpeedMult;
        // time of the previous frame; null until the first update so the
        // first frame doesn't get a huge time step
        this.last_time = null;

        // lasers fired by the player
        this.lasers = [];
        this.laserSpeed = 600;

        // auto-aim: the ship fires by itself at the closest enemy in range,
        // marked by this spinning reticle
        this.autoTarget = null;
        this.reticle = this.add.circle(0, 0, 36)
            .setStrokeStyle(3, 0xff5555, 0.9)
            .setDepth(9)
            .setVisible(false);

        // enemy
        this.enemies = [];

        // enemy spawning settings (first spawn is set after the level banner below)
        this.enemySpawnCooldown = ENEMY_SPAWN_COOLDOWN;

        this.scoreText = this.add.text(20, 20, 'Score: ' + this.score, {
            fontSize: '28px',
            color: '#ffffff',
            fontStyle: 'bold'
        }).setScrollFactor(0).setDepth(10);

        this.levelText = this.add.text(1260, 20,
            'Level ' + this.stage + ': ' + this.levelConfig.name, {
            fontSize: '24px',
            color: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(1, 0).setScrollFactor(0).setDepth(10);

        this.lastShotTime = 0;
        this.shootCooldown = BASE_SHOOT_COOLDOWN / this.fireRateMult;

        // one heart icon per point of max health; lost hearts are greyed out
        this.hearts = [];
        this.rebuildHearts();

        this.waveText = this.add.text(20, 98,
            'Wave: ' + this.wave + ' / ' + this.levelConfig.waves, {
            fontSize: '24px',
            color: '#ffffff'
        }).setScrollFactor(0).setDepth(10);

        // projectiles fired by enemies
        this.enemyBullets = [];
        this.enemyBulletSpeed = 280;

        // temporary protection after being hit
        this.lastPlayerHit = -1000;
        this.playerInvulnerability = 1000;

        // waves
        this.enemiesToSpawn = FIRST_WAVE_ENEMIES + (this.wave - 1) * EXTRA_ENEMIES_PER_WAVE;
        this.enemiesSpawned = 0;

        this.waveAnnouncement = this.add.text(
            640, 300, '', {
            fontSize: '48px',
            color: '#00ffff',
            fontStyle: 'bold',
            align: 'center'
        }
        ).setOrigin(0.5);

        this.waveAnnouncement.setScrollFactor(0).setDepth(10);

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

        // the Trader may visit before the first wave; otherwise start spawning
        // once the level banner has had time to show
        const traderVisit = this.getTraderVisit(this.wave);
        if (traderVisit) {
            this.nextEnemySpawn = Infinity;
            this.time.delayedCall(1800, () => this.openTrader(traderVisit));
        } else {
            this.nextEnemySpawn = this.now() + 2500;
        }

        if (this.levelConfig.hazard === 'darkness') {
            this.createDarkness();
        }
        this.nextAutoShield = this.now() + AUTO_SHIELD_INTERVAL;
        this.shield = 0;
        this.speedUntil = 0;
        this.damageUntil = 0;
        this.immuneUntil = 0;
        this.powerups = [];
        this.effectMessage = this.add.text(640, 65, '', {
            fontSize: '24px', color: '#ffffff'
        }).setOrigin(0.5).setVisible(false).setScrollFactor(0).setDepth(10);
        this.effectTimer = null;

        // reaching a new stage restores 1 heart (before the Trader opens,
        // so his Repair card only shows up if the player is still hurt)
        if (this.stage > 1) this.restoreHeart();
    }

    // stage reward: +1 heart if the player is not at full health
    restoreHeart() {
        if (this.health >= this.maxHealth) return;
        this.health++;
        this.updateHearts();
        const heart = this.hearts[this.health - 1];
        heart.setScale(1.8);
        this.tweens.add({ targets: heart, scale: 1, duration: 400, ease: 'Back.Out' });
        // the hearts are part of the HUD, so pin the "+1" to the screen too
        this.fx.floatingText(heart.x, heart.y + 10, '+1', '#ff4d6d', 26).setScrollFactor(0);
        this.sound.play('level-up');
        this.showPowerupMessage('Stage reward: +1 heart');
    }

    // --- Open world and camera ---

    // background layers and the world's border
    createWorld() {
        // the far background moves slower than the world (parallax), so it
        // only needs to be big enough to cover the screen at every camera position
        const bgWidth = SCREEN_WIDTH + (WORLD_WIDTH - SCREEN_WIDTH) * BG_PARALLAX;
        const bgHeight = SCREEN_HEIGHT + (WORLD_HEIGHT - SCREEN_HEIGHT) * BG_PARALLAX;
        const bg = this.levelConfig.background;
        if (bg.tiled) {
            this.background = this.add.tileSprite(0, 0, bgWidth, bgHeight, bg.key);
            if (bg.tint) this.background.setTint(bg.tint);
        } else {
            this.background = this.add.image(0, 0, bg.key).setDisplaySize(bgWidth, bgHeight);
        }
        this.background.setOrigin(0).setScrollFactor(BG_PARALLAX);

        // a layer of faint dust that moves with the world,
        // so you can always see that you're moving
        if (!this.textures.exists('stardust')) {
            const g = this.make.graphics({}, false);
            for (let i = 0; i < 40; i++) {
                g.fillStyle(0xffffff, Phaser.Math.FloatBetween(0.15, 0.5));
                g.fillCircle(Phaser.Math.Between(2, 254), Phaser.Math.Between(2, 254),
                    Phaser.Math.FloatBetween(0.8, 1.8));
            }
            g.generateTexture('stardust', 256, 256);
            g.destroy();
        }
        this.add.tileSprite(0, 0, WORLD_WIDTH, WORLD_HEIGHT, 'stardust').setOrigin(0);

        // glowing edge of the play area
        this.add.rectangle(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, WORLD_WIDTH, WORLD_HEIGHT)
            .setStrokeStyle(6, 0x66ccff, 0.5);
    }

    // smoothly move the camera toward the player, without showing past the
    // world's edge. Done here (not with Phaser's startFollow) so the camera
    // position is already up to date for the rest of this frame's update,
    // e.g. the darkness light circle
    updateCamera(dt) {
        if (this.cameraLocked) return;
        const cam = this.cameras.main;
        const targetX = Phaser.Math.Clamp(this.player.x - SCREEN_WIDTH / 2, 0, WORLD_WIDTH - SCREEN_WIDTH);
        const targetY = Phaser.Math.Clamp(this.player.y - SCREEN_HEIGHT / 2, 0, WORLD_HEIGHT - SCREEN_HEIGHT);
        // fraction of the remaining distance to cover this frame
        // (dt = 0 on the first frame: jump straight there)
        const t = dt === 0 ? 1 : 1 - Math.exp(-CAMERA_FOLLOW_SPEED * dt);
        cam.setScroll(
            cam.scrollX + (targetX - cam.scrollX) * t,
            cam.scrollY + (targetY - cam.scrollY) * t
        );
    }

    // the part of the world currently on screen
    getView() {
        const cam = this.cameras.main;
        return new Phaser.Geom.Rectangle(cam.scrollX, cam.scrollY, SCREEN_WIDTH, SCREEN_HEIGHT);
    }

    // true if a point is more than `margin` pixels outside the screen
    isOffscreen(x, y, margin) {
        const view = this.getView();
        return x < view.left - margin || x > view.right + margin ||
            y < view.top - margin || y > view.bottom + margin;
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

        const best = getHighScore();
        if (best > 0) {
            this.add.text(640, 235, 'HIGH SCORE: ' + best, {
                fontFamily: 'Arial, sans-serif',
                fontStyle: 'bold',
                fontSize: '32px',
                color: '#ffd700'
            }).setOrigin(0.5);
        }

        addButton(this, 640, 360, 'START GAME', () => {
            // a new game always starts fresh from level 1
            RUN_KEYS.forEach(key => this.registry.remove(key));
            this.registry.set('showMainMenu', false);
            this.scene.restart();
        });

        addButton(this, 640, 520, 'HOW TO PLAY', () => {
            this.scene.start('HowToPlay');
        });
    }

    update(time) {
        if (!this.inGame) return;
        // the player has been destroyed; wait for the Game Over screen
        if (this.gameOver) return;

        // seconds since the last frame, capped so a lag spike or switching
        // browser tabs can't make everything jump forward at once
        const dt = this.last_time === null ? 0 : Math.min((time - this.last_time) / 1000, 0.05);
        this.last_time = time;

        // player movement: WASD or arrow keys, in any direction
        const move = new Phaser.Math.Vector2(0, 0);
        if (this.cursors.left.isDown || this.keys.A.isDown) move.x -= 1;
        if (this.cursors.right.isDown || this.keys.D.isDown) move.x += 1;
        if (this.cursors.up.isDown || this.keys.W.isDown) move.y -= 1;
        if (this.cursors.down.isDown || this.keys.S.isDown) move.y += 1;
        // normalize so moving diagonally isn't faster than moving straight
        move.normalize().scale(this.playerSpeed * dt);
        this.player.x += move.x;
        this.player.y += move.y;

        // turn the ship smoothly toward its auto-aim target, or if there's
        // none, the way it's moving. The sprite points up, so add a quarter turn.
        let facing = null;
        const target = this.autoTarget;
        if (target && target.active) {
            facing = Phaser.Math.Angle.Between(this.player.x, this.player.y, target.x, target.y);
        } else if (move.lengthSq() > 0) {
            facing = Math.atan2(move.y, move.x);
        }
        if (facing !== null) {
            this.player.rotation = Phaser.Math.Angle.RotateTo(
                this.player.rotation, facing + Math.PI / 2, PLAYER_TURN_SPEED * dt
            );
        }

        // keep the player inside the world (or the boss arena)
        const halfWidth = this.player.displayWidth / 2;
        const halfHeight = this.player.displayHeight / 2;
        const area = this.playArea;
        this.player.x = Phaser.Math.Clamp(this.player.x, area.left + halfWidth, area.right - halfWidth);
        this.player.y = Phaser.Math.Clamp(this.player.y, area.top + halfHeight, area.bottom - halfHeight);

        this.updateCamera(dt);

        this.updatePowerups(time);

        if (this.boss) {
            this.boss.update(time, dt);
        }

        // Auto-Shield (Trader perk): regain a shield charge every few seconds
        if (this.hasPerk('autoShield') && time >= this.nextAutoShield) {
            if (this.shield < MAX_SHIELD) {
                this.shield++;
                this.fx.shieldBlock(this.player);
            }
            this.nextAutoShield = time + AUTO_SHIELD_INTERVAL;
        }

        // power-up visuals: shield bubble follows the player,
        // and the ship glows gold while Immune is active
        this.shieldRing.setPosition(this.player.x, this.player.y);
        this.shieldRing.setVisible(this.shield > 0);
        this.player.setTint(time < this.immuneUntil ? 0xffe066 : 0xffffff);

        // keep the light circle centered on the player
        if (this.darkness) {
            this.updateDarkness();
        }

        // auto-fire at the closest enemy in range
        this.autoTarget = this.findAutoTarget();
        this.updateReticle(time);
        if (
            this.autoTarget &&
            time - this.lastShotTime >= (time < this.speedUntil ? this.shootCooldown / 2 : this.shootCooldown)
        ) {
            this.shootLaser(Phaser.Math.Angle.Between(
                this.player.x, this.player.y, this.autoTarget.x, this.autoTarget.y
            ));
            this.lastShotTime = time;
            this.sound.play('shoot', { volume: 0.2 });
        }

        // move lasers and remove lasers off-screen
        for (let i = this.lasers.length - 1; i >= 0; i--) {
            const laser = this.lasers[i];

            if (this.hasPerk('homing')) {
                this.steerLaser(laser, dt);
            }
            laser.x += laser.vx * dt;
            laser.y += laser.vy * dt;

            if (this.isOffscreen(laser.x, laser.y, 50)) {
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
            this.nextEnemySpawn = time + this.enemySpawnCooldown;
        }

        // move enemies
        const waveSpeedMultiplier =
            (1 + (this.wave - 1) * 0.1) * this.levelConfig.enemySpeedMult;
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const enemy = this.enemies[i];

            this.moveEnemy(enemy, time, dt, waveSpeedMultiplier);

            // in darkness, enemies outside the light circle are invisible,
            // except for their glowing eyes
            if (this.darkness) {
                const light = this.lightLevelAt(enemy.x, enemy.y);
                enemy.setAlpha(light);
                this.updateEnemyEyes(enemy, light, time);
            }

            // each enemy fires at intervals, but only once it's on screen,
            // so the player is never shot by something they couldn't see coming
            if (time >= enemy.nextShot && !this.isOffscreen(enemy.x, enemy.y, -20)) {
                this.enemyShoot(enemy);

                // enemy's next shot
                const [minDelay, maxDelay] = this.levelConfig.enemyFireDelay;
                enemy.nextShot = time + Phaser.Math.Between(minDelay, maxDelay);
            }

            // crashing into an enemy destroys it (no points) and hurts the player
            if (Phaser.Geom.Intersects.RectangleToRectangle(
                enemy.getBounds(), this.getPlayerHitbox()
            )) {
                this.explodeEnemy(enemy);
                this.enemies.splice(i, 1);
                if (this.damagePlayer(time)) return;
            }
        }
        this.separateEnemies();

        // check collisions between lasers and enemies
        const piercing = this.hasPerk('piercing');
        for (let i = this.lasers.length - 1; i >= 0; i--) {
            const laser = this.lasers[i];

            // the boss
            if (
                this.boss && this.boss.canBeHit() &&
                !laser.hitEnemies.has(this.boss) &&
                Phaser.Geom.Intersects.RectangleToRectangle(
                    laser.getBounds(), this.boss.getBounds()
                )
            ) {
                laser.hitEnemies.add(this.boss);
                this.boss.takeDamage(laser.damage);
                if (!piercing) {
                    laser.destroy();
                    this.lasers.splice(i, 1);
                    continue;
                }
            }

            for (let j = this.enemies.length - 1; j >= 0; j--) {
                const enemy = this.enemies[j];

                // a piercing laser hits each enemy only once
                if (laser.hitEnemies.has(enemy)) continue;
                if (!Phaser.Geom.Intersects.RectangleToRectangle(
                    laser.getBounds(), enemy.getBounds()
                )) continue;

                laser.hitEnemies.add(enemy);
                if (this.laserHitEnemy(laser, enemy)) {
                    this.enemies.splice(j, 1);
                }

                // normal lasers stop at the first enemy they hit
                if (!piercing) {
                    laser.destroy();
                    this.lasers.splice(i, 1);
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
            if (this.isOffscreen(bullet.x, bullet.y, 100)) {
                bullet.destroy();
                this.enemyBullets.splice(i, 1);
                continue;
            }

            // damage the player if hit; during the brief invulnerability
            // after a hit, bullets pass through
            if (
                !this.isPlayerInvulnerable(time) &&
                Phaser.Geom.Intersects.RectangleToRectangle(
                    bullet.getBounds(),
                    this.getPlayerHitbox()
                )
            ) {
                bullet.destroy();
                this.enemyBullets.splice(i, 1);
                if (this.damagePlayer(time)) return;
            }
        }
        // wave cleared (not checked during the boss fight, where minions come and go)
        if (
            !this.boss &&
            this.enemiesSpawned >= this.enemiesToSpawn &&
            this.enemies.length === 0
        ) {
            if (this.wave >= this.levelConfig.waves) {
                if (this.levelConfig.boss) {
                    this.startBoss();
                } else {
                    this.completeLevel();
                }
                return;
            }
            this.wave++;
            this.enemiesToSpawn += EXTRA_ENEMIES_PER_WAVE;
            this.enemiesSpawned = 0;
            this.waveText.setText('Wave: ' + this.wave + ' / ' + this.levelConfig.waves);

            // the Trader may visit before this wave starts
            const traderVisit = this.getTraderVisit(this.wave);
            if (traderVisit) {
                this.nextEnemySpawn = Infinity;
                this.openTrader(traderVisit);
                return;
            }
            this.announceWave(time);
        }
    }

    // show the "WAVE N" banner and start spawning shortly after
    announceWave(time) {
        // warn the player when new enemy types start appearing this wave
        const startWaves = this.levelConfig.enemyStartWave || {};
        const newEnemies = Object.keys(startWaves)
            .filter(type => startWaves[type] === this.wave)
            .map(type => ENEMY_TYPES[type].name.toUpperCase());
        let announcement = 'WAVE ' + this.wave;
        if (newEnemies.length > 0) {
            announcement += '\nNEW ENEMIES: ' + newEnemies.join(', ');
        }

        this.showAnnouncement(announcement);
        this.nextEnemySpawn = time + 2000;
    }

    // big centered banner that fades out
    showAnnouncement(text, color = '#00ffff') {
        this.waveAnnouncement.setText(text).setColor(color).setAlpha(1);
        this.tweens.killTweensOf(this.waveAnnouncement);
        this.tweens.add({
            targets: this.waveAnnouncement,
            alpha: 0,
            duration: 1500,
            delay: 800
        });
    }

    // --- Boss fight (end of a level with a `boss` in levels.js) ---

    startBoss() {
        const config = this.levelConfig.boss;

        // boss health scales with the player's firepower so the fight
        // lasts a similar time however strong the player has become
        const maxHealth = Math.max(
            config.minHealth,
            config.healthPerFirepower * this.damage * this.bulletCount
        );

        // lock the camera: the fight happens on the current screen,
        // and the player can't fly out of it
        const cam = this.cameras.main;
        cam.setScroll(Math.round(cam.scrollX), Math.round(cam.scrollY));
        this.cameraLocked = true;
        this.playArea = this.getView();
        this.add.rectangle(640, 360, SCREEN_WIDTH - 6, SCREEN_HEIGHT - 6)
            .setStrokeStyle(6, 0xff4444, 0.6)
            .setScrollFactor(0)
            .setDepth(9);

        this.boss = new Boss(this, config, maxHealth);
        this.waveText.setText('BOSS');
        this.showAnnouncement('WARNING\n' + config.name + ' APPROACHING', '#ff4444');
        this.cameras.main.shake(2500, 0.004);
        this.restoreHeart();

        // the nebula's darkness clears so the fight is fully visible
        if (this.darkness) {
            this.tweens.add({
                targets: this,
                darknessAlpha: 0,
                duration: 2500,
                onComplete: () => {
                    this.darkness.destroy();
                    this.darkness = null;
                    this.enemies.forEach(enemy => {
                        enemy.setAlpha(1);
                        if (enemy.eyes) {
                            enemy.eyes.destroy();
                            enemy.eyes = null;
                        }
                    });
                }
            });
        }
    }

    // called by the Boss after its death explosions finish
    onBossDefeated() {
        if (this.gameOver) return;
        const points = this.levelConfig.boss.points;
        this.score += points;
        this.scoreText.setText('Score: ' + this.score);
        this.fx.floatingText(640, 200, '+' + points, '#ffff66', 48).setScrollFactor(0);
        this.showAnnouncement(this.levelConfig.boss.name + ' DESTROYED!', '#ffff66');

        this.time.delayedCall(2000, () => {
            if (!this.gameOver) this.completeLevel();
        });
    }

    // fire one enemy laser. angle is the direction of travel in radians
    // (0 = right, PI/2 = straight down)
    fireEnemyBullet(x, y, angle, speed = this.enemyBulletSpeed) {
        const bullet = this.add.image(x, y, 'enemy-laser');
        bullet.vx = Math.cos(angle) * speed;
        bullet.vy = Math.sin(angle) * speed;
        // the sprite points up, so rotate it to face its direction of travel
        bullet.setRotation(angle + Math.PI / 2);
        bullet.setScale(0.8);
        // drawn above the darkness layer so shots stay visible
        bullet.setDepth(9);
        this.enemyBullets.push(bullet);
    }

    // remove every enemy laser on screen (used when the boss changes phase)
    clearEnemyBullets() {
        this.enemyBullets.forEach(bullet => {
            this.fx.sparks.explode(2, bullet.x, bullet.y);
            bullet.destroy();
        });
        this.enemyBullets = [];
    }

    // a laser touched an enemy: damage it (or its armor).
    // Returns true if the enemy was destroyed.
    laserHitEnemy(laser, enemy) {
        // armored enemies lose armor instead of health
        if (enemy.armor > 0) {
            this.hitArmor(enemy);
            return false;
        }

        enemy.health -= laser.damage;
        if (enemy.health > 0) {
            this.fx.enemyHit(enemy, laser.damage);
            return false;
        }

        this.fx.enemyKilled(enemy, enemy.points);
        this.spawnPowerup(enemy);
        this.explodeEnemy(enemy);

        this.score += enemy.points;
        this.scoreText.setText('Score: ' + this.score);
        this.checkLevelUp();
        return true;
    }

    // Homing Lasers (Trader perk): turn a laser toward the closest enemy
    // in front of it (enemies behind it are ignored)
    steerLaser(laser, dt) {
        let target = null;
        let closest = Infinity;
        const targets = this.boss && this.boss.canBeHit()
            ? [...this.enemies, this.boss.sprite]
            : this.enemies;
        for (const enemy of targets) {
            const dx = enemy.x - laser.x;
            const dy = enemy.y - laser.y;
            // dot product <= 0 means the enemy is behind the laser
            if (dx * laser.vx + dy * laser.vy <= 0) continue;
            const distance = Math.hypot(dx, dy);
            if (distance < closest) {
                closest = distance;
                target = enemy;
            }
        }
        if (!target) return;

        // turn at most 5 radians per second, keeping the same speed
        const heading = Phaser.Math.Angle.RotateTo(
            Math.atan2(laser.vy, laser.vx),
            Phaser.Math.Angle.Between(laser.x, laser.y, target.x, target.y),
            5 * dt
        );
        this.setLaserHeading(laser, heading);
    }

    // point a laser in a direction (radians, 0 = right) at full speed
    setLaserHeading(laser, angle) {
        laser.vx = Math.cos(angle) * this.laserSpeed;
        laser.vy = Math.sin(angle) * this.laserSpeed;
        // the sprite points up, so add a quarter turn
        laser.setRotation(angle + Math.PI / 2);
    }

    // (re)create one heart icon per point of max health
    rebuildHearts() {
        this.hearts.forEach(heart => heart.destroy());
        this.hearts = [];
        for (let i = 0; i < this.maxHealth; i++) {
            this.hearts.push(this.add.image(36 + i * 40, 72, 'heart').setScrollFactor(0).setDepth(10));
        }
        this.updateHearts();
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
            this.shield = MAX_SHIELD;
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
        // power-ups stay where they dropped, blink, then vanish if not collected
        powerup.expiresAt = this.now() + POWERUP_LIFETIME;
        this.powerups.push(powerup);
    }

    updatePowerups(time) {
        for (let i = this.powerups.length - 1; i >= 0; i--) {
            const powerup = this.powerups[i];
            if (Phaser.Geom.Intersects.RectangleToRectangle(
                powerup.getBounds(), this.player.getBounds()
            )) {
                this.applyPowerup(powerup.powerup_type, time);
                powerup.destroy();
                this.powerups.splice(i, 1);
            } else if (time >= powerup.expiresAt) {
                powerup.destroy();
                this.powerups.splice(i, 1);
            } else if (powerup.expiresAt - time < 3000) {
                // about to disappear: blink
                powerup.setAlpha(Math.sin(time / 70) > 0 ? 1 : 0.25);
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

    // the closest enemy (or the boss) that's on screen and within range,
    // or null if there's nothing to shoot at
    findAutoTarget() {
        const range = AUTO_AIM_RANGE;
        const candidates = this.boss && this.boss.canBeHit()
            ? [...this.enemies, this.boss.sprite]
            : this.enemies;

        let target = null;
        let closest = range;
        for (const enemy of candidates) {
            if (this.isOffscreen(enemy.x, enemy.y, -10)) continue;
            // in the dark, only enemies you can actually see (inside your
            // light circle) can be targeted
            if (this.darkness && this.lightLevelAt(enemy.x, enemy.y) < MIN_LIGHT_TO_TARGET) continue;
            const distance = Phaser.Math.Distance.Between(
                this.player.x, this.player.y, enemy.x, enemy.y
            );
            if (distance < closest) {
                closest = distance;
                target = enemy;
            }
        }
        return target;
    }

    // show the reticle on the current target, with a gentle pulse
    updateReticle(time) {
        const target = this.autoTarget;
        this.reticle.setVisible(target !== null);
        if (!target) return;
        const radius = Math.max(target.displayWidth, target.displayHeight) / 2 + 8;
        this.reticle.setPosition(target.x, target.y);
        this.reticle.setScale(radius / 36 * (1 + 0.08 * Math.sin(time / 90)));
    }

    // fire bulletCount lasers side by side in a direction (radians, 0 = right)
    shootLaser(angle) {
        const dirX = Math.cos(angle);
        const dirY = Math.sin(angle);
        const noseDistance = this.player.displayHeight / 2;

        for (let i = 0; i < this.bulletCount; i++) {
            // spread the lasers sideways, perpendicular to the facing direction
            const offset = (i - (this.bulletCount - 1) / 2) * 24;
            const laser = this.add.image(
                this.player.x + dirX * noseDistance - dirY * offset,
                this.player.y + dirY * noseDistance + dirX * offset,
                'laser'
            );
            laser.damage = this.damage * (this.now() < this.damageUntil ? 2 : 1);
            this.setLaserHeading(laser, angle);
            laser.hitEnemies = new Set(); // enemies already hit, for Piercing Lasers
            laser.setScale(0.8);
            // Trader perks change the laser color so they're easy to notice
            if (this.hasPerk('piercing')) laser.setTint(0xd9a3ff);
            else if (this.hasPerk('homing')) laser.setTint(0x7dffd4);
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

        const spawn = this.pickSpawnPoint();
        const enemy = this.add.image(spawn.x, spawn.y, stats.texture);

        enemy.setScale(stats.scale);
        enemy.baseScale = stats.scale;
        enemy.enemyType = enemyType;
        enemy.path = stats.path;
        enemy.shot = stats.shot;
        enemy.points = stats.points;
        // tougher each wave (+15% per wave), so enemies keep up with the
        // player's damage as they level up
        const waveHealthMult = 1 + (this.wave - 1) * ENEMY_HEALTH_PER_WAVE;
        enemy.health = Math.ceil(stats.health * this.levelConfig.enemyHealthMult * waveHealthMult);
        enemy.speed = stats.speed;
        enemy.speedBoost = 1;
        // face the player from the start
        this.faceEnemy(enemy, Phaser.Math.Angle.Between(enemy.x, enemy.y, this.player.x, this.player.y));

        // per-enemy randomness so a group doesn't move in perfect lockstep
        enemy.weavePhase = Math.random() * Math.PI * 2;   // Sprinter
        enemy.orbitDir = Phaser.Math.RND.sign();          // Tanker: clockwise or not
        enemy.lungeState = 'approach';                    // Armorer
        enemy.nextLunge = this.now() + Phaser.Math.Between(1000, 2000);

        // armor: absorbs hits before health is touched, shown by a bar above the enemy
        enemy.armor = stats.armor || 0;
        enemy.maxArmor = enemy.armor;
        if (enemy.armor > 0) {
            enemy.armorBar = this.add.rectangle(enemy.x, enemy.y, 50, 6, 0x66ccff)
                .setStrokeStyle(1, 0xffffff)
                .setDepth(9);
        }

        // in darkness: a pair of glowing red eyes, drawn above the dark layer
        if (this.darkness) {
            enemy.eyes = this.add.image(enemy.x, enemy.y, 'enemy-eyes')
                .setBlendMode(Phaser.BlendModes.ADD)
                .setDepth(8.5)
                .setAlpha(0);
        }

        enemy.nextShot = this.now() + Phaser.Math.Between(800, 1800);
        this.enemies.push(enemy);
    }

    // a random point just outside the screen, on any side, inside the world
    pickSpawnPoint() {
        const view = this.getView();
        const margin = 60;
        let x = 0;
        let y = 0;
        // near a corner of the world some sides are outside it; try again
        for (let tries = 0; tries < 12; tries++) {
            const side = Phaser.Math.Between(0, 3);
            if (side === 0 || side === 1) {         // top or bottom
                x = Phaser.Math.Between(view.left, view.right);
                y = side === 0 ? view.top - margin : view.bottom + margin;
            } else {                                // left or right
                x = side === 2 ? view.left - margin : view.right + margin;
                y = Phaser.Math.Between(view.top, view.bottom);
            }
            if (x > 30 && x < WORLD_WIDTH - 30 && y > 30 && y < WORLD_HEIGHT - 30) {
                return { x, y };
            }
        }
        return {
            x: Phaser.Math.Clamp(x, 30, WORLD_WIDTH - 30),
            y: Phaser.Math.Clamp(y, 30, WORLD_HEIGHT - 30)
        };
    }

    // rotate an enemy to face a direction (radians, 0 = right).
    // Enemy sprites point down, so subtract a quarter turn.
    faceEnemy(enemy, angle) {
        enemy.setRotation(angle - Math.PI / 2);
    }

    // move one enemy according to its path type. Every path heads for the
    // player, each in its own way:
    //   chase:  straight at the player
    //   weave:  toward the player, swerving side to side
    //   orbit:  closes to ORBIT_RADIUS, then circles the player
    //   lunge:  creeps closer, winds up (with a warning line), then dashes
    moveEnemy(enemy, time, dt, speedMultiplier) {
        const speed = enemy.speed * speedMultiplier * enemy.speedBoost;
        const player = this.player;
        const toPlayer = Phaser.Math.Angle.Between(enemy.x, enemy.y, player.x, player.y);
        const distance = Phaser.Math.Distance.Between(enemy.x, enemy.y, player.x, player.y);
        let vx = 0;
        let vy = 0;
        let facing = toPlayer;

        if (enemy.path === 'chase') {
            vx = Math.cos(toPlayer) * speed;
            vy = Math.sin(toPlayer) * speed;

        } else if (enemy.path === 'weave') {
            // the heading swings up to ~50 degrees either side of the player
            const heading = toPlayer + Math.sin(time / 220 + enemy.weavePhase) * 0.9;
            vx = Math.cos(heading) * speed;
            vy = Math.sin(heading) * speed;
            facing = heading;

        } else if (enemy.path === 'orbit') {
            // sideways around the player, plus in/out to hold the orbit distance
            const sideways = toPlayer + enemy.orbitDir * Math.PI / 2;
            const inward = Phaser.Math.Clamp((distance - ORBIT_RADIUS) * 1.5, -speed, speed * 1.5);
            vx = Math.cos(sideways) * speed + Math.cos(toPlayer) * inward;
            vy = Math.sin(sideways) * speed + Math.sin(toPlayer) * inward;
            // stays facing the player so its guns point at them

        } else if (enemy.path === 'lunge') {
            if (enemy.lungeState === 'approach') {
                vx = Math.cos(toPlayer) * speed;
                vy = Math.sin(toPlayer) * speed;
                if (distance < LUNGE_RANGE && time >= enemy.nextLunge) {
                    this.startLungeWindup(enemy, toPlayer, time);
                }

            } else if (enemy.lungeState === 'windup') {
                // stand still and pulse; the dash direction is already locked in
                facing = enemy.lungeAngle;
                enemy.setScale(enemy.baseScale * (1 + 0.12 * Math.sin(time / 35)));
                if (time >= enemy.lungeStateEnds) {
                    enemy.setScale(enemy.baseScale);
                    enemy.lungeLine.destroy();
                    enemy.lungeLine = null;
                    enemy.lungeState = 'dash';
                    enemy.lungeStateEnds = time + LUNGE_DURATION;
                }

            } else {
                // dash in a straight line; it doesn't turn to follow the player
                facing = enemy.lungeAngle;
                vx = Math.cos(enemy.lungeAngle) * speed * LUNGE_SPEED_MULT;
                vy = Math.sin(enemy.lungeAngle) * speed * LUNGE_SPEED_MULT;
                if (time >= enemy.lungeStateEnds) {
                    enemy.lungeState = 'approach';
                    enemy.nextLunge = time + LUNGE_COOLDOWN;
                }
            }
        }

        enemy.x = Phaser.Math.Clamp(enemy.x + vx * dt, 30, WORLD_WIDTH - 30);
        enemy.y = Phaser.Math.Clamp(enemy.y + vy * dt, 30, WORLD_HEIGHT - 30);
        // turn smoothly instead of snapping
        enemy.rotation = Phaser.Math.Angle.RotateTo(enemy.rotation, facing - Math.PI / 2, 8 * dt);

        if (enemy.armorBar) {
            enemy.armorBar.setPosition(enemy.x, enemy.y - 50);
        }
    }

    // Armorer: stop, show a red line where it's about to dash, then dash.
    // The direction is fixed now, so the player can dodge out of the line.
    startLungeWindup(enemy, angle, time) {
        enemy.lungeState = 'windup';
        enemy.lungeAngle = angle;
        enemy.lungeStateEnds = time + LUNGE_WINDUP;

        const length = enemy.speed * enemy.speedBoost * LUNGE_SPEED_MULT * LUNGE_DURATION / 1000;
        enemy.lungeLine = this.add.rectangle(enemy.x, enemy.y, length, 4, 0xff4444, 0.45)
            .setOrigin(0, 0.5)
            .setRotation(angle)
            .setDepth(3);
    }

    // keep enemies from piling up on the same spot: any two that are too
    // close get pushed apart
    separateEnemies() {
        const enemies = this.enemies;
        for (let i = 0; i < enemies.length; i++) {
            for (let j = i + 1; j < enemies.length; j++) {
                const a = enemies[i];
                const b = enemies[j];
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const distance = Math.hypot(dx, dy) || 0.01;
                if (distance >= ENEMY_SPACING) continue;
                // each moves half of the overlap, directly away from the other
                const push = (ENEMY_SPACING - distance) / 2;
                a.x -= (dx / distance) * push;
                a.y -= (dy / distance) * push;
                b.x += (dx / distance) * push;
                b.y += (dy / distance) * push;
            }
        }
    }

    // fire one laser at the player, or three in a fan for 'spread' enemies
    enemyShoot(enemy) {
        const aim = Phaser.Math.Angle.Between(enemy.x, enemy.y, this.player.x, this.player.y);
        const offsets = enemy.shot === 'spread' ? [-0.3, 0, 0.3] : [0];

        for (const offset of offsets) {
            // start at the enemy's nose, not its center
            this.fireEnemyBullet(
                enemy.x + Math.cos(aim) * 30,
                enemy.y + Math.sin(aim) * 30,
                aim + offset
            );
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
        if (enemy.lungeLine) enemy.lungeLine.destroy();
        if (enemy.eyes) enemy.eyes.destroy();
        enemy.destroy();
    }

    // destroy an enemy with an explosion and sound
    explodeEnemy(enemy) {
        const explosion = this.add.image(enemy.x, enemy.y, 'explosion')
            .setScale(0.5)
            .setDepth(5);

        this.tweens.add({
            targets: explosion,
            scale: 1,
            alpha: 0,
            duration: 300,
            onComplete: () => explosion.destroy()
        });

        this.sound.play('explosion-sound', { volume: 0.5 });
        this.destroyEnemy(enemy);
    }

    // the area that counts as the player being hit: a bit smaller than the
    // sprite so shots that only clip the wing tips miss
    getPlayerHitbox() {
        const bounds = this.player.getBounds();
        return Phaser.Geom.Rectangle.Inflate(bounds, -bounds.width * 0.15, -bounds.height * 0.15);
    }

    // true during the short grace period after taking damage
    isPlayerInvulnerable(time) {
        return time - this.lastPlayerHit < this.playerInvulnerability;
    }

    // something hit the player. Power-ups may block it; otherwise lose a heart.
    // Returns true if this killed the player.
    damagePlayer(time) {
        if (this.isPlayerInvulnerable(time)) return false;
        if (time < this.immuneUntil) return false;
        if (this.shield > 0) {
            this.shield--;
            this.fx.shieldBlock(this.player);
            return false;
        }

        this.health--;
        this.updateHearts(true);
        this.sound.play('lose-health', { volume: 0.6 });
        this.fx.playerHurt();
        this.lastPlayerHit = time;

        // blink while invulnerable
        this.tweens.killTweensOf(this.player);
        this.player.setAlpha(1);
        this.tweens.add({
            targets: this.player,
            alpha: 0.3,
            duration: 150,
            yoyo: true,
            repeat: 3,
            onComplete: () => this.player.setAlpha(1)
        });

        if (this.health <= 0) {
            this.playerDeath();
            return true;
        }
        return false;
    }

    // blow up the player's ship, then show the Game Over screen
    playerDeath() {
        this.gameOver = true;
        this.registry.set('finalScore', this.score);

        this.tweens.killTweensOf(this.player);
        this.player.setVisible(false);
        this.shieldRing.setVisible(false);
        this.reticle.setVisible(false);

        const explosion = this.add.image(this.player.x, this.player.y, 'explosion')
            .setScale(1)
            .setDepth(9);
        this.tweens.add({
            targets: explosion,
            scale: 3,
            alpha: 0,
            duration: 700,
            onComplete: () => explosion.destroy()
        });
        this.fx.sparks.explode(40, this.player.x, this.player.y);
        this.sound.play('explosion-sound', { volume: 0.8 });

        this.time.delayedCall(1200, () => this.scene.start('GameOver'));
    }

    // called when the last wave of a level is cleared
    completeLevel() {
        const isLastLevel = this.stage >= LEVELS.length;

        if (isLastLevel) {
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
        this.registry.set('maxHealth', this.maxHealth);
        this.registry.set('moveSpeedMult', this.moveSpeedMult);
        this.registry.set('fireRateMult', this.fireRateMult);
        this.registry.set('perks', this.perks);
        this.scene.start('NextLvl');
    }

    // current game time in ms. Same clock as update()'s `time`; the scene's
    // own this.time.now can be out of date right after a restart
    now() {
        return this.game.loop.time;
    }

    hasPerk(id) {
        return this.perks.includes(id);
    }

    // --- Trader NPC ---

    // the Trader visit (from levels.js) that happens before this wave, if any
    getTraderVisit(wave) {
        return (this.levelConfig.traderVisits || []).find(visit => visit.beforeWave === wave);
    }

    // pause the game and show the Trader's offers on top of it
    openTrader(visit) {
        this.scene.launch('Trader', {
            offers: this.drawTraderOffers(visit),
            minScore: visit.minScore,
            score: this.score,
            onPick: offer => this.applyTraderOffer(offer)
        });
        this.scene.pause();
    }

    // one random offer from each tier this visit sells,
    // skipping offers that would be useless
    drawTraderOffers(visit) {
        return Object.keys(TRADER_TIERS)
            .filter(tier => visit.minScore[tier] !== undefined)
            .map(tier => {
                const options = TRADER_OFFERS.filter(
                    offer => offer.tier === tier && this.isTraderOfferAvailable(offer)
                );
                return Phaser.Utils.Array.GetRandom(options);
            })
            .filter(offer => offer !== undefined && offer !== null);
    }

    isTraderOfferAvailable(offer) {
        if (offer.unique && this.hasPerk(offer.id)) return false;
        if (offer.id === 'repair') return this.health < this.maxHealth;
        if (offer.id === 'hull') return this.maxHealth < MAX_HEARTS;
        return true;
    }

    // called by the Trader scene after the player picks a card,
    // or with null if they left without taking anything
    applyTraderOffer(offer) {
        if (!offer) {
            this.announceWave(this.now());
            return;
        }

        if (offer.id === 'shield') {
            this.shield = MAX_SHIELD;
        } else if (offer.id === 'repair') {
            this.health = Math.min(this.health + 1, this.maxHealth);
            this.updateHearts();
        } else if (offer.id === 'thrusters') {
            this.moveSpeedMult *= 1.2;
            this.playerSpeed = BASE_PLAYER_SPEED * this.moveSpeedMult;
        } else if (offer.id === 'rapidFire') {
            this.fireRateMult *= 1.25;
            this.shootCooldown = BASE_SHOOT_COOLDOWN / this.fireRateMult;
        } else if (offer.id === 'hull') {
            this.maxHealth++;
            this.health++;
            this.rebuildHearts();
        } else if (offer.unique) {
            // Piercing Lasers, Homing Lasers, Auto-Shield
            this.perks.push(offer.id);
            if (offer.id === 'autoShield') {
                this.nextAutoShield = this.now() + AUTO_SHIELD_INTERVAL;
            }
        }

        const tier = TRADER_TIERS[offer.tier];
        this.sound.play('level-up', { volume: 0.5 });
        this.fx.ring(this.player.x, this.player.y, tier.color, 40, 3, 500);
        this.showPowerupMessage(offer.name + ': ' + offer.description);

        // back to the action
        this.announceWave(this.now());
    }

    // darkness hazard: a black layer over the level with a soft
    // circle of light cut out around the player
    createDarkness() {
        // enemy eyes texture: two small red dots with a soft glow around each
        if (!this.textures.exists('enemy-eyes')) {
            const g = this.make.graphics({}, false);
            [7, 21].forEach(x => {
                g.fillStyle(0xff2020, 0.25);
                g.fillCircle(x, 7, 7);
                g.fillStyle(0xff4040, 0.6);
                g.fillCircle(x, 7, 4);
                g.fillStyle(0xffb0b0, 1);
                g.fillCircle(x, 7, 2);
            });
            g.generateTexture('enemy-eyes', 28, 14);
            g.destroy();
        }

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

        // how dark it is outside the light; faded to 0 when the boss arrives
        this.darknessAlpha = DARKNESS_ALPHA;

        // above the game objects (depth 5 explosions) but below the HUD (depth 10)
        // screen-sized and pinned to the screen; the light is drawn at the
        // player's position on screen
        this.darkness = this.add.renderTexture(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)
            .setOrigin(0)
            .setScrollFactor(0)
            .setDepth(8);
    }

    // how lit a point is: 1 near the player, fading to 0 at the light's edge
    // (matches the light texture, which is solid out to 50% of its radius)
    lightLevelAt(x, y) {
        const distance = Phaser.Math.Distance.Between(x, y, this.player.x, this.player.y);
        const fadeStart = LIGHT_RADIUS * 0.5;
        const light = Phaser.Math.Clamp(1 - (distance - fadeStart) / (LIGHT_RADIUS - fadeStart), 0, 1);
        // as the darkness fades away, everything becomes visible
        const ambient = 1 - this.darknessAlpha / DARKNESS_ALPHA;
        return Math.max(light, ambient);
    }

    // keep an enemy's eyes on its cockpit, facing the same way as the ship.
    // They glow in the dark and fade out as the enemy comes into the light.
    updateEnemyEyes(enemy, light, time) {
        if (!enemy.eyes) return;
        // the cockpit is toward the nose; enemy sprites point down at rotation 0
        const nose = enemy.rotation + Math.PI / 2;
        enemy.eyes.setPosition(
            enemy.x + Math.cos(nose) * 10,
            enemy.y + Math.sin(nose) * 10
        );
        enemy.eyes.setRotation(enemy.rotation);
        // slight flicker so they feel alive
        const flicker = 0.85 + 0.15 * Math.sin(time / 90 + enemy.weavePhase);
        enemy.eyes.setAlpha((1 - light) * EYES_BRIGHTNESS * flicker);
    }

    updateDarkness() {
        this.darkness.clear();
        this.darkness.fill(0x000000, this.darknessAlpha);
        const cam = this.cameras.main;
        this.darkness.erase(
            'light',
            this.player.x - cam.scrollX - LIGHT_RADIUS,
            this.player.y - cam.scrollY - LIGHT_RADIUS
        );
    }
}
