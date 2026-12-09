import { GAME_WIDTH } from '../main.js';
import { LEVELS } from '../levels.js';
import { addButton } from '../ui.js';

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
        addButton(this, GAME_WIDTH/2, 430, 'NEXT', () => {
            this.registry.set('showMainMenu', false);
            this.scene.start('Start');
        });
        addButton(this, GAME_WIDTH/2, 590, 'MAIN MENU', () => {
            this.registry.set('showMainMenu', true);
            this.scene.start('Start');
        });
    }
}
