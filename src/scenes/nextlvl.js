import { GAME_WIDTH, GAME_HEIGHT } from '../main.js';

export class NextLvl extends Phaser.Scene {
    constructor() { super('NextLvl'); }

    create() {
        this.add.image(640, 360, 'space-bg').setDisplaySize(1280, 720);
        this.add.text(GAME_WIDTH/2, 150, 'LEVEL COMPLETE!', {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: '72px', color: '#ffffff'
        }).setOrigin(0.5);
        this.add.text(GAME_WIDTH/2, 264, `Score: ${this.registry.get('score') || 0}`, {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: '60px', color: '#ffffff'
        }).setOrigin(0.5);
        this.addButton(414, 'NEXT', () => {
            this.registry.set('showMainMenu', false);
            this.scene.start('Start');
        });
        this.addButton(582, 'MAIN MENU', () => {
            this.registry.set('showMainMenu', true);
            this.scene.start('Start');
        });
    }

    addButton(y, name, action) {
        const box = this.add.rectangle(GAME_WIDTH/2, y, 744, 108, 0xffffff, 0).setStrokeStyle(2, 0xffffff).setInteractive({useHandCursor:true});
        this.add.text(GAME_WIDTH/2, y, name, {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: '60px', color: '#ffffff'
        }).setOrigin(0.5);
        box.on('pointerdown', action);
    }
}
