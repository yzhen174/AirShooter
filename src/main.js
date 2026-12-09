import { Start } from './scenes/Start.js';
import { GameOver } from './scenes/GameOver.js';
import { NextLvl } from './scenes/nextlvl.js';
import { Win } from './scenes/Win.js';
import { HowToPlay } from './scenes/HowToPlay.js';
import { Trader } from './scenes/Trader.js';

export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

const config = {
    type: Phaser.AUTO,
    title: 'Air Shooter',
    description: '',
    parent: 'game-container',
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#000000',
    pixelArt: false,
    scene: [
        // Trader is listed last so it draws on top of the game when launched
        Start, GameOver, NextLvl, Win, HowToPlay, Trader
    ],
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH
    },
}

new Phaser.Game(config);
