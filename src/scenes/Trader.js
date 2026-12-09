import { TRADER_TIERS } from '../trader.js';
import { addButton } from '../ui.js';

const CARD_WIDTH = 270;
const CARD_HEIGHT = 300;
const CARD_Y = 450;
const CARD_SPACING = 310;
const NUMBER_KEYS = ['ONE', 'TWO', 'THREE'];

// The Trader NPC: an overlay shown on top of the paused game scene.
// Launched by Start.openTrader() with:
//   { offers: [up to 3 offers from trader.js], minScore: { tier: score needed },
//     score, onPick(offer or null) }
export class Trader extends Phaser.Scene {
    constructor() {
        super('Trader');
    }

    init(data) {
        this.offers = data.offers;
        this.minScore = data.minScore;
        this.score = data.score;
        this.onPick = data.onPick;
        this.picked = false;
    }

    create() {
        // dim the game behind the shop
        this.add.rectangle(640, 360, 1280, 720, 0x000000, 0.65);

        // the Trader's ship flies in from the left and bobs in place
        this.ship = this.add.image(-100, 150, 'npc-ship').setRotation(Math.PI / 2);
        this.tweens.add({ targets: this.ship, x: 200, duration: 700, ease: 'Cubic.Out' });
        this.tweens.add({
            targets: this.ship, y: 162, duration: 900,
            yoyo: true, repeat: -1, ease: 'Sine.InOut'
        });

        const speech = this.add.text(290, 150,
            'TRADER: "Need supplies, pilot? Take one, on the house.\n' +
            'The good stuff is only for pilots with a high enough score."', {
            fontFamily: 'Arial, sans-serif', fontSize: '22px', color: '#99ff99', lineSpacing: 6
        }).setOrigin(0, 0.5).setAlpha(0);
        this.tweens.add({ targets: speech, alpha: 1, duration: 300, delay: 500 });

        this.add.text(640, 265, 'Your score: ' + this.score, {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: '26px', color: '#ffffff'
        }).setOrigin(0.5);

        this.cards = this.offers.map((offer, i) => this.createCard(offer, i));

        this.add.text(640, 632, 'Click a card or press ' +
            this.offers.map((_, i) => i + 1).join(', '), {
            fontFamily: 'Arial, sans-serif', fontSize: '20px', color: '#aaaaaa'
        }).setOrigin(0.5);

        // leaving is always possible, even if every card is locked
        addButton(this, 640, 680, 'LEAVE (Esc)', () => this.leave(),
            { width: 240, height: 50, fontSize: 24 });

        this.offers.forEach((_, i) => {
            this.input.keyboard.on('keydown-' + NUMBER_KEYS[i], () => this.choose(i));
        });
        this.input.keyboard.on('keydown-ESC', () => this.leave());
    }

    createCard(offer, index) {
        const tier = TRADER_TIERS[offer.tier];
        const minScore = this.minScore[offer.tier];
        const unlocked = this.score >= minScore;
        const x = 640 + (index - (this.offers.length - 1) / 2) * CARD_SPACING;

        const card = this.add.container(x, CARD_Y);
        card.unlocked = unlocked;
        card.homeX = x;

        const background = this.add.rectangle(0, 0, CARD_WIDTH, CARD_HEIGHT, 0x10122a, 0.95)
            .setStrokeStyle(3, tier.color);

        const tierLabel = this.add.text(0, -122, tier.label, {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: '20px', color: tier.textColor
        }).setOrigin(0.5);

        const name = this.add.text(0, -80, offer.name, {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: '28px', color: '#ffffff',
            align: 'center', wordWrap: { width: CARD_WIDTH - 30 }
        }).setOrigin(0.5);

        const description = this.add.text(0, 0, offer.description, {
            fontFamily: 'Arial, sans-serif', fontSize: '20px', color: '#dddddd',
            align: 'center', wordWrap: { width: CARD_WIDTH - 40 }
        }).setOrigin(0.5);

        const requirement = this.add.text(0, 88,
            minScore === 0 ? 'Free' : 'Requires ' + minScore + ' score', {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: '18px',
            color: unlocked ? '#66ff88' : '#ff6666'
        }).setOrigin(0.5);

        const keyHint = this.add.text(0, 122, '[' + (index + 1) + ']', {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: '22px', color: '#aaaaaa'
        }).setOrigin(0.5);

        card.add([background, tierLabel, name, description, requirement, keyHint]);

        // clicking a card picks it; unlocked cards grow a little on hover
        background.setInteractive({ useHandCursor: unlocked });
        background.on('pointerdown', () => this.choose(index));
        if (unlocked) {
            background.on('pointerover', () => { if (!this.picked) card.setScale(1.05); });
            background.on('pointerout', () => { if (!this.picked) card.setScale(1); });
        }

        // slide in, slightly staggered; locked cards stay faded
        card.setAlpha(0);
        card.y += 40;
        this.tweens.add({
            targets: card,
            y: CARD_Y,
            alpha: unlocked ? 1 : 0.45,
            duration: 350,
            delay: 600 + index * 120,
            ease: 'Cubic.Out'
        });

        return card;
    }

    choose(index) {
        if (this.picked) return;
        const card = this.cards[index];

        // locked: shake the card to show it can't be taken
        if (!card.unlocked) {
            this.tweens.killTweensOf(card);
            card.setPosition(card.homeX, CARD_Y).setAlpha(0.45);
            this.tweens.add({
                targets: card, x: card.homeX + 8, duration: 50,
                yoyo: true, repeat: 3
            });
            return;
        }

        // the chosen card pops and the others fade out
        this.tweens.add({ targets: card, scale: 1.15, duration: 150, yoyo: true });
        this.close(this.offers[index], card);
    }

    // leave without taking anything
    leave() {
        if (this.picked) return;
        this.close(null, null);
    }

    // fade out the unchosen cards, fly the Trader away, then return to the game
    close(offer, keptCard) {
        this.picked = true;

        this.cards.forEach(card => {
            if (card !== keptCard) this.tweens.add({ targets: card, alpha: 0, duration: 300 });
        });
        this.tweens.killTweensOf(this.ship);
        this.tweens.add({ targets: this.ship, x: 1450, duration: 800, delay: 200, ease: 'Cubic.In' });

        this.time.delayedCall(900, () => {
            this.scene.resume('Start');
            this.onPick(offer);
            this.scene.stop();
        });
    }
}
