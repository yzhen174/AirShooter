import { GAME_WIDTH, GAME_HEIGHT } from '../main.js';

export class NextLvl extends Phaser.Scene {
    constructor() { super('NextLvl'); }

    create() {
        this.cameras.main.setBackgroundColor('#2a2139');
        this.add.text(GAME_WIDTH/2, 230, 'LEVEL COMPLETE!', {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: '36px', color: '#ffe9bb'
        }).setOrigin(0.5);
        this.add.text(GAME_WIDTH/2, 310, `Score: ${this.registry.get('score') || 0}`, {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: '30px', color: '#ffffff'
        }).setOrigin(0.5);
        this.addButton(400, 'NEXT', () => this.scene.start('Start'));
    }

    addButton(y, name, action) {
        const box = this.add.rectangle(GAME_WIDTH/2, y, 240, 55, 0x9c6e58)
            .setStrokeStyle(1, 0xffdfbe)
            .setInteractive({useHandCursor:true});
        this.add.text(GAME_WIDTH/2, y, name, {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: '30px', color: '#ffffff'
        }).setOrigin(0.5);
        box.on('pointerdown', action);
    }
}
