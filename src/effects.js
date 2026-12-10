// Visual feedback ("juice") for gameplay events: hit flashes, sparks,
// floating numbers, screen shake. None of this changes game rules;
// it only makes what happens easier to see and feel.
//
// Usage in a scene:  this.fx = new Effects(this);  then  this.fx.enemyHit(enemy, 2);

// depth 9 is above the darkness overlay (8) so effects show up in dark levels,
// and below the HUD (10)
const FX_DEPTH = 9;

export class Effects {
    constructor(scene) {
        this.scene = scene;
        Effects.createTextures(scene);

        // one shared particle emitter for all spark bursts
        this.sparks = scene.add.particles(0, 0, 'spark', {
            speed: { min: 80, max: 280 },
            lifespan: 450,
            scale: { start: 1, end: 0 },
            tint: [0xffffff, 0xffdd66, 0xff8833],
            blendMode: 'ADD',
            emitting: false
        }).setDepth(FX_DEPTH);

        // full-screen red layer that briefly fades in when the player is hurt
        this.hurtOverlay = scene.add.rectangle(640, 360, 1280, 720, 0xff0000)
            .setAlpha(0)
            .setScrollFactor(0)
            .setDepth(FX_DEPTH);
    }

    // draws the small textures used by effects, once per game
    static createTextures(scene) {
        if (!scene.textures.exists('spark')) {
            const g = scene.make.graphics({}, false);
            g.fillStyle(0xffffff);
            g.fillCircle(4, 4, 4);
            g.generateTexture('spark', 8, 8);
            g.destroy();
        }
        if (!scene.textures.exists('heart')) {
            const g = scene.make.graphics({}, false);
            g.fillStyle(0xffffff);
            g.fillCircle(8, 9, 8);
            g.fillCircle(24, 9, 8);
            g.fillTriangle(1, 12, 31, 12, 16, 29);
            g.generateTexture('heart', 32, 30);
            g.destroy();
        }
    }

    // an enemy took damage but survived
    enemyHit(enemy, damage) {
        this.flashWhite(enemy);
        this.sparks.explode(5, enemy.x, enemy.y + enemy.displayHeight / 2);
        this.floatingText(enemy.x, enemy.y - 20, '-' + damage, '#ffffff', 22);
    }

    // an enemy was destroyed
    enemyKilled(enemy, points) {
        this.sparks.explode(18, enemy.x, enemy.y);
        this.floatingText(enemy.x, enemy.y - 20, '+' + points, '#ffff66', 26);
        this.scene.cameras.main.shake(70, 0.002);
    }

    // a hit bounced off an enemy's armor: blue "clink" sparks, no damage number
    armorHit(enemy) {
        this.flashWhite(enemy);
        this.sparks.explode(6, enemy.x, enemy.y + enemy.displayHeight / 2);
        this.floatingText(enemy.x, enemy.y - 20, 'ARMOR', '#66ccff', 18);
    }

    // an enemy's armor was destroyed
    armorBroken(enemy) {
        this.ring(enemy.x, enemy.y, 0x66ccff, 30, 2.5, 400);
        this.sparks.explode(14, enemy.x, enemy.y);
        this.floatingText(enemy.x, enemy.y - 40, 'ARMOR BROKEN!', '#ff7777', 22);
    }

    // the player lost health
    playerHurt() {
        const scene = this.scene;
        scene.cameras.main.shake(220, 0.012);
        scene.tweens.killTweensOf(this.hurtOverlay);
        this.hurtOverlay.setAlpha(0.35);
        scene.tweens.add({ targets: this.hurtOverlay, alpha: 0, duration: 350 });
    }

    // the shield absorbed a hit: a blue ring bursts outward from the player
    shieldBlock(player) {
        this.ring(player.x, player.y, 0x66ccff, 50, 2.2, 350);
    }

    // the player leveled up: gold ring, gold sparks, and a "LEVEL UP!" label
    levelUp(player) {
        this.ring(player.x, player.y, 0xffd700, 40, 3, 500);
        this.sparks.explode(24, player.x, player.y);
        this.floatingText(player.x, player.y - 70, 'LEVEL UP!', '#ffd700', 32);
    }

    // make a status message pop in instead of just appearing
    pop(text) {
        this.scene.tweens.killTweensOf(text);
        text.setScale(1.4);
        this.scene.tweens.add({ targets: text, scale: 1, duration: 200, ease: 'Back.Out' });
    }

    // --- building blocks ---

    // flash solid white for a moment, then return to the sprite's normal
    // color (sprite.baseTint if it has one, e.g. a red broken Armorer)
    flashWhite(sprite) {
        sprite.setTintFill(0xffffff);
        this.scene.time.delayedCall(60, () => {
            if (!sprite.active) return;
            if (sprite.baseTint !== undefined) {
                sprite.setTint(sprite.baseTint);
            } else {
                sprite.clearTint();
            }
        });
    }

    floatingText(x, y, message, color, size) {
        const text = this.scene.add.text(x, y, message, {
            fontSize: size + 'px',
            fontStyle: 'bold',
            color: color,
            stroke: '#000000',
            strokeThickness: 4
        }).setOrigin(0.5).setDepth(FX_DEPTH);

        this.scene.tweens.add({
            targets: text,
            y: y - 50,
            alpha: 0,
            duration: 700,
            ease: 'Cubic.Out',
            onComplete: () => text.destroy()
        });
        return text;
    }

    ring(x, y, color, radius, endScale, duration) {
        const ring = this.scene.add.circle(x, y, radius)
            .setStrokeStyle(4, color)
            .setDepth(FX_DEPTH);

        this.scene.tweens.add({
            targets: ring,
            scale: endScale,
            alpha: 0,
            duration: duration,
            ease: 'Cubic.Out',
            onComplete: () => ring.destroy()
        });
    }
}
