import { GAME_WIDTH, GAME_HEIGHT } from '../main.js';
import { LEVELS } from '../levels.js';

export class NextLvl extends Phaser.Scene {
    constructor() { super('NextLvl'); }

    create() {
        this.add.image(640, 360, 'space-bg').setDisplaySize(1280, 720);
        // 'stage' was already advanced by Start.completeLevel()
        const nextStage = this.registry.get('stage');
        const nextLevel = LEVELS[nextStage - 1];

        this.add.text(GAME_WIDTH/2, 110, `LEVEL ${nextStage - 1} COMPLETE!`, {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: '72px', color: '#ffffff'
        }).setOrigin(0.5);
        this.add.text(GAME_WIDTH/2, 200, `Score: ${this.registry.get('score') || 0}`, {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: '52px', color: '#ffffff'
        }).setOrigin(0.5);
        this.add.text(GAME_WIDTH/2, 290, `Next: Level ${nextStage} - ${nextLevel.name}\n${nextLevel.description}`, {
            fontFamily: 'Arial, sans-serif', fontSize: '28px', color: '#00ffff', align: 'center'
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
