import { GAME_WIDTH } from '../main.js';

// shown after the final level is cleared
export class Win extends Phaser.Scene {
    constructor() {
        super('Win');
    }

    create() {
        const finalScore = this.registry.get('finalScore') || 0;
        this.add.image(640, 360, 'space-bg').setDisplaySize(1280, 720);
        this.add.text(GAME_WIDTH / 2, 150, 'YOU WIN!', {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold',
            fontSize: '90px', color: '#ffff66'
        }).setOrigin(0.5);
        this.add.text(GAME_WIDTH / 2, 258, 'Final Score: ' + finalScore, {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold',
            fontSize: '54px', color: '#ffffff'
        }).setOrigin(0.5);

        this.addButton(414, 'PLAY AGAIN', () => {
            this.registry.set('showMainMenu', false);
            this.scene.start('Start');
        });
        this.addButton(582, 'MAIN MENU', () => {
            this.registry.set('showMainMenu', true);
            this.scene.start('Start');
        });
    }

    addButton(y, label, callback) {
        const button = this.add.rectangle(GAME_WIDTH / 2, y, 768, 120, 0xffffff, 0)
            .setStrokeStyle(2, 0xffffff)
            .setInteractive({ useHandCursor: true });
        this.add.text(GAME_WIDTH / 2, y, label, {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold',
            fontSize: '60px', color: '#ffffff'
        }).setOrigin(0.5);
        button.on('pointerdown', callback);
        button.on('pointerover', () => button.setFillStyle(0xffffff, 0.15));
        button.on('pointerout', () => button.setFillStyle(0xffffff, 0));
    }
}
