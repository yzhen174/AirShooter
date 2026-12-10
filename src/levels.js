// Level and enemy definitions.
// Start.js reads these instead of hard-coding numbers, so each level can be
// tuned (or a new one added) without touching the game logic.

// Stats for each enemy type.
//   path:  how the enemy moves toward the player (see Start.moveEnemy)
//   shot:  'single' or 'spread', aimed at the player (see Start.enemyShoot)
//   armor: hits it can absorb before taking damage (see Start.hitArmor)
//   scale: sprite size (most enemies are 0.7)
export const ENEMY_TYPES = {
    // flies straight at the player
    base: {
        name: 'Base', texture: 'enemy', scale: 0.7,
        health: 5, speed: 100, points: 10, path: 'chase', shot: 'single'
    },
    // fast, weaves side to side on its way in, so it's hard to hit
    sprinter: {
        name: 'Sprinter', texture: 'enemy-fast', scale: 0.7,
        health: 7, speed: 180, points: 20, path: 'weave', shot: 'single'
    },
    // keeps its distance and circles the player, firing 3 lasers at once
    tanker: {
        name: 'Tanker', texture: 'enemy-tanker', scale: 0.8,
        health: 20, speed: 70, points: 40, path: 'orbit', shot: 'spread'
    },
    // creeps closer, then charges up and dashes at the player; armor must be
    // broken before it takes damage, and it speeds up once the armor is gone
    armorer: {
        name: 'Armorer', texture: 'enemy-armorer', scale: 0.7,
        health: 8, armor: 3, speed: 90, points: 30, path: 'lunge', shot: 'single'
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
            { beforeWave: 3, minScore: { common: 0, rare: 280 } },
        ],
        enemyHealthMult: 1,
        enemySpeedMult: 1,
        enemyFireDelay: [1200, 2200], // ms between an enemy's shots (min, max)
        hazard: null,
        description: 'Survive the fleet closing in from every side.',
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
            { beforeWave: 1, minScore: { common: 600, rare: 1000, epic: 1400 } },
        ],
        enemyHealthMult: 1,
        enemySpeedMult: 1,
        enemyFireDelay: [900, 1800],
        hazard: 'darkness',
        description: 'Darkness: you can only see the area around your ship.\n' +
            'Survive 5 waves, then destroy the Mothership.',
        // boss fight after the last wave (see boss.js)
        boss: {
            name: 'MOTHERSHIP',
            texture: 'enemy-tanker', // placeholder: swap for a boss sprite if you add one
            scale: 2.4,
            // max health = healthPerFirepower x player damage x bullet count,
            // but never below minHealth
            healthPerFirepower: 100,
            minHealth: 400,
            points: 500,
        },
    },
];
