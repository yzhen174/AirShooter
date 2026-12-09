// Level and enemy definitions.
// Start.js reads these instead of hard-coding numbers, so each level can be
// tuned (or a new one added) without touching the game logic.

// Stats for each enemy type. `path` is how the enemy moves (see Start.moveEnemy).
export const ENEMY_TYPES = {
    base:     { texture: 'enemy',      health: 1, speed: 100, points: 10, path: 'straight' },
    sprinter: { texture: 'enemy-fast', health: 2, speed: 180, points: 20, path: 'zigzag' },
};

export const LEVELS = [
    // Level 1 (Yuhui)
    {
        name: 'Outer Orbit',
        background: { key: 'space-bg', tiled: false },
        waves: 3,
        // relative spawn chance of each enemy type
        enemies: { base: 6, sprinter: 4 },
        enemyHealthMult: 1,
        enemySpeedMult: 1,
        enemyFireDelay: [1200, 2200], // ms between an enemy's shots (min, max)
        hazard: null,
        description: 'Shoot down the incoming fleet.',
    },
    // Level 2 (Darrell)
    {
        name: 'Dark Nebula',
        background: { key: 'stars-tile', tiled: true, tint: 0xb48cff },
        waves: 3,
        enemies: { base: 5, sprinter: 5 },
        enemyHealthMult: 1.5,
        enemySpeedMult: 1.2,
        enemyFireDelay: [900, 1800],
        hazard: 'darkness',
        description: 'Darkness: you can only see the area around your ship.',
    },
];
