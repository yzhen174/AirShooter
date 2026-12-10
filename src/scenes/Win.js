import { GAME_WIDTH } from '../main.js';
import { addButton } from '../ui.js';
import { showHighScoreLine } from '../highscore.js';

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
        showHighScoreLine(this, GAME_WIDTH / 2, 316, finalScore);

        addButton(this, GAME_WIDTH / 2, 414, 'PLAY AGAIN', () => {
            this.registry.set('showMainMenu', false);
            this.scene.start('Start');
        });
        addButton(this, GAME_WIDTH / 2, 582, 'MAIN MENU', () => {
            this.registry.set('showMainMenu', true);
            this.scene.start('Start');
        });
    }
}
