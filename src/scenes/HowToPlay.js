import { GAME_WIDTH } from '../main.js';
import { addButton } from '../ui.js';

const HEADER_STYLE = { fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: '30px', color: '#00ffff' };
const BODY_STYLE = { fontFamily: 'Arial, sans-serif', fontSize: '22px', color: '#ffffff', lineSpacing: 8 };

// Instructions screen, opened from the main menu.
// Uses textures loaded by the Start scene.
export class HowToPlay extends Phaser.Scene {
    constructor() {
        super('HowToPlay');
    }

    create() {
        this.add.image(640, 360, 'space-bg').setDisplaySize(1280, 720);
        // dark panel so the text is readable over the background
        this.add.rectangle(640, 360, 1220, 680, 0x000000, 0.6);

        this.add.text(GAME_WIDTH / 2, 60, 'HOW TO PLAY', {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: '52px', color: '#ffffff'
        }).setOrigin(0.5);

        // left column: controls, goal, leveling
        const left = 70;
        this.add.text(left, 115, 'CONTROLS', HEADER_STYLE);
        this.add.text(left, 155,
            'Move:  W A S D  or  Arrow keys\n' +
            'Shoot:  automatic, at the closest enemy', BODY_STYLE);

        this.add.text(left, 245, 'GOAL', HEADER_STYLE);
        this.add.text(left, 285,
            'Clear both levels and destroy the boss.\n' +
            'Enemy lasers and crashing into enemies\n' +
            'cost a heart. Lose all 3 and it\'s game over.\n' +
            'Level 2 is dark: you only see near your ship.', BODY_STYLE);

        this.add.text(left, 420, 'UPGRADES', HEADER_STYLE);
        this.add.text(left, 460,
            'Points earn XP. Each level-up alternates\n' +
            'between +1 Damage and +1 Bullet.\n' +
            'A Trader visits twice: pick 1 free upgrade.\n' +
            'His upgrades need a high enough score.', BODY_STYLE);

        // right column: enemies (with their sprites) and power-ups
        const right = 680;
        this.add.text(right, 115, 'ENEMIES', HEADER_STYLE);
        const enemies = [
            ['enemy', 'Base: flies straight at you'],
            ['enemy-fast', 'Sprinter: fast, swerves as it closes in'],
            ['enemy-tanker', 'Tanker: circles you, fires 3 lasers'],
            ['enemy-armorer', 'Armorer: armored, dashes along a red line'],
        ];
        enemies.forEach(([texture, description], i) => {
            const y = 180 + i * 52;
            const icon = this.add.image(right + 22, y, texture);
            icon.setScale(40 / icon.height);
            this.add.text(right + 60, y, description, BODY_STYLE).setOrigin(0, 0.5);
        });

        this.add.text(right, 400, 'POWER-UPS', HEADER_STYLE);
        this.add.text(right, 440,
            'Enemies sometimes drop yellow power-ups.\n' +
            'Fly into one before it vanishes:\n' +
            '  Shield: blocks 3 hits\n' +
            '  Speed up: shoot faster for 4s\n' +
            '  2x Damage: double damage for 4s\n' +
            '  Immune: can\'t be hurt for 2s', BODY_STYLE);

        addButton(this, GAME_WIDTH / 2, 665, 'BACK', () => this.backToMenu(),
            { width: 320, height: 66, fontSize: 40 });
        this.input.keyboard.once('keydown-ESC', () => this.backToMenu());
    }

    backToMenu() {
        this.registry.set('showMainMenu', true);
        this.scene.start('Start');
    }
}
