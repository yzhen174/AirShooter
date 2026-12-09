// Level and enemy definitions.
// Start.js reads these instead of hard-coding numbers, so each level can be
// tuned (or a new one added) without touching the game logic.

// Stats for each enemy type.
//   path:  how the enemy moves (see Start.moveEnemy)
//   shot:  'single' or 'spread' (see Start.enemyShoot)
//   armor: hits it can absorb before taking damage (see Start.hitArmor)
//   scale: sprite size (most enemies are 0.7)
export const ENEMY_TYPES = {
    base: {
        name: 'Base', texture: 'enemy', scale: 0.7,
        health: 1, speed: 100, points: 10, path: 'straight', shot: 'single'
    },
    sprinter: {
        name: 'Sprinter', texture: 'enemy-fast', scale: 0.7,
        health: 2, speed: 180, points: 20, path: 'zigzag', shot: 'single'
    },
    // stops near the top of the screen and strafes side to side
    // until destroyed, firing 3 lasers at once
    tanker: {
        name: 'Tanker', texture: 'enemy-tanker', scale: 0.8,
        health: 6, speed: 70, points: 40, path: 'hover', shot: 'spread'
    },
    // steers toward the player; armor must be broken before it takes damage,
    // and it speeds up once the armor is gone
    armorer: {
        name: 'Armorer', texture: 'enemy-armorer', scale: 0.7,
        health: 2, armor: 3, speed: 90, points: 30, path: 'hunter', shot: 'single'
    },
};

export const LEVELS = [
    // Level 1 (Yuhui)
    {
        name: 'Outer Orbit',
        background: { key: 'space-bg', tiled: false },
        waves: 5,
        // relative spawn chance of each enemy type
        enemies: { base: 6, sprinter: 4, tanker: 1.5, armorer: 2 },
        // the wave each enemy type first appears (types not listed appear from wave 1)
        enemyStartWave: { tanker: 3, armorer: 3 },
        // Trader NPC visits: beforeWave is the wave it appears before (here:
        // after wave 2 is cleared). minScore is the score needed for each tier's
        // card; tiers not listed aren't offered on that visit.
        traderVisits: [
            { beforeWave: 3, minScore: { common: 0, rare: 140 } },
        ],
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
        waves: 5,
        // no Tankers or Armorers here: the darkness is the challenge
        enemies: { base: 5, sprinter: 5 },
        // the Trader greets the player as the level begins
        traderVisits: [
            { beforeWave: 1, minScore: { common: 300, rare: 500, epic: 700 } },
        ],
        enemyHealthMult: 1.5,
        enemySpeedMult: 1.2,
        enemyFireDelay: [900, 1800],
        hazard: 'darkness',
        description: 'Darkness: you can only see the area around your ship.',
    },
];
