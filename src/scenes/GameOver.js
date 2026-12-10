import { GAME_WIDTH } from '../main.js';
import { addButton } from '../ui.js';
import { showHighScoreLine } from '../highscore.js';

export class GameOver extends Phaser.Scene {
    constructor() {
        super('GameOver');
    }

    create() {
        this.finalScore = this.registry.get('finalScore') || 0;
        this.add.image(640, 360, 'space-bg').setDisplaySize(1280, 720);
        this.add.text(GAME_WIDTH / 2, 150, 'GAME OVER', {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold',
            fontSize: '90px', color: '#ffffff'
        }).setOrigin(0.5);
        this.add.text(GAME_WIDTH / 2, 258, 'Score: ' + this.finalScore, {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold',
            fontSize: '54px', color: '#ffffff'
        }).setOrigin(0.5);
        showHighScoreLine(this, GAME_WIDTH / 2, 316, this.finalScore);

        addButton(this, GAME_WIDTH / 2, 414, 'RESTART', () => {
            this.registry.set('showMainMenu', false);
            this.scene.start('Start');
        });
        addButton(this, GAME_WIDTH / 2, 582, 'MAIN MENU', () => {
            this.registry.set('showMainMenu', true);
            this.scene.start('Start');
        });
    }
}
