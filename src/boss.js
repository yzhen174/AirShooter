// The Mothership boss fight at the end of the Dark Nebula.
//
// The boss has 3 phases based on its remaining health. Each phase changes how
// it moves, how it attacks, and its color:
//   Phase 1: strafes along the top, fires an aimed fan of 5 lasers
//   Phase 2: faster, fires rotating rings of lasers, calls in reinforcements
//   Phase 3: enraged, flies a figure-8, fires rings plus aimed 3-shot bursts
//
// Start.js creates it with `new Boss(scene, config, maxHealth)`, calls
// update() every frame and takeDamage() when a laser hits it, and gets
// scene.onBossDefeated() called back when it dies.

const PHASES = [
    {   // health from 100% down to 66%
        endsBelow: 0.66, tint: undefined, strafeSpeed: 120, attackDelay: 1600,
        minionDelay: 0, banner: null
    },
    {   // 66% to 33%
        endsBelow: 0.33, tint: 0xffb366, strafeSpeed: 180, attackDelay: 1300,
        minionDelay: 6000, banner: 'PHASE 2\nREINFORCEMENTS INCOMING'
    },
    {   // below 33%
        endsBelow: 0, tint: 0xff6b6b, strafeSpeed: 0, attackDelay: 1100,
        minionDelay: 8000, banner: 'PHASE 3\nTHE MOTHERSHIP IS ENRAGED'
    },
];

const BAR_WIDTH = 500;
const BAR_Y = 120;
const HOME_Y = 150;          // height the boss flies at
const MAX_MINIONS = 6;       // reinforcements stop if this many enemies are alive

export class Boss {
    constructor(scene, config, maxHealth) {
        this.scene = scene;
        this.config = config;
        this.maxHealth = maxHealth;
        this.health = maxHealth;

        this.phaseIndex = 0;
        // 'entering' -> 'fighting' <-> 'transition' -> 'dying'
        this.state = 'entering';
        this.strafeDir = 1;
        this.attackCount = 0;
        this.nextAttack = Infinity;
        this.nextMinion = Infinity;
        this.figureEightTime = 0;

        // top-left corner of the locked boss arena; the boss's positions
        // below are measured from here (the arena is one screen big)
        this.ox = scene.playArea.x;
        this.oy = scene.playArea.y;

        this.sprite = scene.add.image(this.ox + 640, this.oy - 160, config.texture)
            .setScale(config.scale)
            .setDepth(4);

        this.createHealthBar();

        // fly in slowly from the top, then start fighting
        scene.tweens.add({
            targets: this.sprite,
            y: this.oy + HOME_Y,
            duration: 2800,
            ease: 'Sine.Out',
            onComplete: () => this.startPhase(0)
        });
    }

    get phase() {
        return PHASES[this.phaseIndex];
    }

    createHealthBar() {
        const scene = this.scene;
        const left = 640 - BAR_WIDTH / 2;

        this.nameText = scene.add.text(640, BAR_Y - 24, this.config.name, {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: '22px',
            color: '#ff8080', stroke: '#000000', strokeThickness: 4
        }).setOrigin(0.5).setScrollFactor(0).setDepth(10);

        this.barBack = scene.add.rectangle(640, BAR_Y, BAR_WIDTH, 16, 0x000000, 0.7)
            .setStrokeStyle(2, 0xffffff)
            .setScrollFactor(0)
            .setDepth(10);

        this.barFill = scene.add.rectangle(left, BAR_Y, BAR_WIDTH, 16, 0xff4444)
            .setOrigin(0, 0.5)
            .setScrollFactor(0)
            .setDepth(10);

        // tick marks showing where each new phase begins
        this.barTicks = PHASES.slice(0, -1).map(phase =>
            scene.add.rectangle(left + BAR_WIDTH * phase.endsBelow, BAR_Y, 3, 22, 0xffffff)
                .setScrollFactor(0)
                .setDepth(10)
        );
    }

    // lasers can hit the boss once it's on screen and until it starts exploding
    canBeHit() {
        return this.state !== 'dying' && this.sprite.y > this.oy;
    }

    getBounds() {
        return this.sprite.getBounds();
    }

    update(time, dt) {
        if (this.state !== 'fighting') return;

        this.move(time, dt);

        if (time >= this.nextAttack) {
            this.attack();
            this.nextAttack = time + this.phase.attackDelay;
        }

        if (this.phase.minionDelay && time >= this.nextMinion) {
            if (this.scene.enemies.length < MAX_MINIONS) {
                this.scene.spawnEnemy();
                this.scene.spawnEnemy();
            }
            this.nextMinion = time + this.phase.minionDelay;
        }
    }

    move(time, dt) {
        const sprite = this.sprite;

        if (this.phaseIndex < 2) {
            // strafe left and right, bobbing slightly
            sprite.x += this.strafeDir * this.phase.strafeSpeed * dt;
            if (sprite.x < this.ox + 220 || sprite.x > this.ox + 1060) {
                this.strafeDir *= -1;
                sprite.x = Phaser.Math.Clamp(sprite.x, this.ox + 220, this.ox + 1060);
            }
            sprite.y = this.oy + HOME_Y + Math.sin(time / 600) * 15;
        } else {
            // figure-8: glide toward a point moving along a figure-8 path
            this.figureEightTime += dt;
            const t = this.figureEightTime;
            const targetX = this.ox + 640 + Math.sin(t * 0.9) * 420;
            const targetY = this.oy + HOME_Y + 20 + Math.sin(t * 1.8) * 50;
            const maxStep = 450 * dt;
            sprite.x += Phaser.Math.Clamp(targetX - sprite.x, -maxStep, maxStep);
            sprite.y += Phaser.Math.Clamp(targetY - sprite.y, -maxStep, maxStep);
        }
    }

    // fire this phase's attack pattern
    attack() {
        const scene = this.scene;
        const x = this.sprite.x;
        const y = this.sprite.y + this.sprite.displayHeight * 0.3;
        const towardPlayer = Math.atan2(scene.player.y - y, scene.player.x - x);

        if (this.phaseIndex === 0) {
            // aimed fan of 5
            [-0.4, -0.2, 0, 0.2, 0.4].forEach(offset =>
                scene.fireEnemyBullet(x, y, towardPlayer + offset));

        } else if (this.phaseIndex === 1) {
            // ring of 14 that rotates a little each time, so the gaps move
            this.fireRing(x, y, 14, this.attackCount * 0.22, 200);
            // every other attack, also an aimed fan of 3
            if (this.attackCount % 2 === 1) {
                [-0.15, 0, 0.15].forEach(offset =>
                    scene.fireEnemyBullet(x, y, towardPlayer + offset));
            }

        } else {
            // ring of 16 plus three quick shots aimed at the player
            this.fireRing(x, y, 16, this.attackCount * 0.3, 210);
            for (let i = 0; i < 3; i++) {
                scene.time.delayedCall(150 + i * 130, () => {
                    if (this.state !== 'fighting') return;
                    const sx = this.sprite.x;
                    const sy = this.sprite.y + this.sprite.displayHeight * 0.3;
                    const aim = Math.atan2(scene.player.y - sy, scene.player.x - sx);
                    scene.fireEnemyBullet(sx, sy, aim, 360);
                });
            }
        }

        this.attackCount++;
    }

    // lasers in every direction, evenly spaced
    fireRing(x, y, count, angleOffset, speed) {
        for (let i = 0; i < count; i++) {
            const angle = angleOffset + (i / count) * Math.PI * 2;
            this.scene.fireEnemyBullet(x, y, angle, speed);
        }
    }

    takeDamage(amount) {
        const fx = this.scene.fx;

        // shielded while flying in or changing phase
        if (this.state !== 'fighting') {
            fx.sparks.explode(3, this.sprite.x, this.sprite.y + this.sprite.displayHeight / 2);
            return;
        }

        this.health = Math.max(0, this.health - amount);
        this.barFill.width = BAR_WIDTH * (this.health / this.maxHealth);
        fx.flashWhite(this.sprite);
        fx.sparks.explode(3, this.sprite.x, this.sprite.y + this.sprite.displayHeight / 2);

        if (this.health <= 0) {
            this.die();
        } else if (this.health / this.maxHealth < this.phase.endsBelow) {
            this.startPhase(this.phaseIndex + 1);
        }
    }

    // switch to a phase: new color, a short shielded pause with a banner,
    // then attacks resume
    startPhase(index) {
        const scene = this.scene;
        this.phaseIndex = index;
        this.sprite.baseTint = this.phase.tint;
        if (this.phase.tint === undefined) this.sprite.clearTint();
        else this.sprite.setTint(this.phase.tint);

        if (!this.phase.banner) {
            // phase 1 starts as soon as the boss arrives
            this.state = 'fighting';
            this.nextAttack = scene.now() + 800;
            return;
        }

        this.state = 'transition';
        scene.clearEnemyBullets();
        scene.cameras.main.shake(400, 0.008);
        scene.fx.ring(this.sprite.x, this.sprite.y, this.phase.tint, 60, 4, 600);
        scene.showAnnouncement(this.phase.banner, '#ff8080');

        scene.time.delayedCall(1400, () => {
            if (this.state !== 'transition') return;
            this.state = 'fighting';
            this.nextAttack = scene.now() + 600;
            this.nextMinion = scene.now() + 1500;
        });
    }

    // chain of explosions, then remove the boss and tell the scene
    die() {
        const scene = this.scene;
        this.state = 'dying';
        scene.clearEnemyBullets();
        scene.cameras.main.shake(1600, 0.01);

        scene.time.addEvent({
            delay: 180,
            repeat: 8,
            callback: () => {
                const x = this.sprite.x + Phaser.Math.Between(-80, 80);
                const y = this.sprite.y + Phaser.Math.Between(-70, 70);
                const explosion = scene.add.image(x, y, 'explosion').setScale(1).setDepth(9);
                scene.tweens.add({
                    targets: explosion, scale: 2.5, alpha: 0, duration: 450,
                    onComplete: () => explosion.destroy()
                });
                scene.fx.sparks.explode(10, x, y);
                scene.sound.play('explosion-sound', { volume: 0.6 });
            }
        });

        scene.time.delayedCall(1700, () => {
            scene.fx.sparks.explode(60, this.sprite.x, this.sprite.y);
            this.destroy();
            scene.onBossDefeated();
        });
    }

    destroy() {
        this.sprite.destroy();
        this.nameText.destroy();
        this.barBack.destroy();
        this.barFill.destroy();
        this.barTicks.forEach(tick => tick.destroy());
    }
}
