// Shared UI helpers used by every menu screen.

// An outlined button that highlights on hover and calls `callback` when clicked.
export function addButton(scene, x, y, label, callback, options = {}) {
    const width = options.width ?? 768;
    const height = options.height ?? 120;
    const fontSize = options.fontSize ?? 60;

    const button = scene.add.rectangle(x, y, width, height, 0xffffff, 0)
        .setStrokeStyle(2, 0xffffff)
        .setInteractive({ useHandCursor: true });

    scene.add.text(x, y, label, {
        fontFamily: 'Arial, sans-serif',
        fontStyle: 'bold',
        fontSize: fontSize + 'px',
        color: '#ffffff'
    }).setOrigin(0.5);

    button.on('pointerdown', callback);
    button.on('pointerover', () => button.setFillStyle(0xffffff, 0.15));
    button.on('pointerout', () => button.setFillStyle(0xffffff, 0));

    return button;
}
