// best score, saved in the browser so it survives closing the tab
const STORAGE_KEY = 'airShooterHighScore';

export function getHighScore() {
    try {
        return parseInt(localStorage.getItem(STORAGE_KEY), 10) || 0;
    } catch (e) {
        // storage can be blocked (e.g. some private browsing modes)
        return 0;
    }
}

// saves the score if it beats the record; returns true when it does
export function submitScore(score) {
    if (score <= getHighScore()) return false;
    try {
        localStorage.setItem(STORAGE_KEY, String(score));
    } catch (e) {
        // ignore: the record just won't be remembered
    }
    return true;
}

// end-of-run line under the score on Game Over / Win:
// a gold "NEW HIGH SCORE!" that pops in, or the record to beat
export function showHighScoreLine(scene, x, y, score) {
    if (submitScore(score)) {
        const text = scene.add.text(x, y, 'NEW HIGH SCORE!', {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold',
            fontSize: '36px', color: '#ffd700'
        }).setOrigin(0.5).setScale(0);
        scene.tweens.add({ targets: text, scale: 1, duration: 500, ease: 'Back.Out', delay: 300 });
        scene.tweens.add({
            targets: text, alpha: 0.6, duration: 600,
            yoyo: true, repeat: -1, delay: 800
        });
        scene.sound.play('level-up');
    } else {
        scene.add.text(x, y, 'High Score: ' + getHighScore(), {
            fontFamily: 'Arial, sans-serif',
            fontSize: '30px', color: '#aaaaaa'
        }).setOrigin(0.5);
    }
}
