// The Trader NPC's offers.
// Each visit (set in levels.js as `traderVisits`) lists the score needed for
// each tier, and shows one card from each listed tier. A card can only be taken
// if the player's score is at least that requirement (score is NOT spent).
// The effects themselves are applied in Start.applyTraderOffer().

export const TRADER_TIERS = {
    common: { label: 'COMMON', color: 0xffffff, textColor: '#ffffff' },
    rare:   { label: 'RARE',   color: 0x4da6ff, textColor: '#4da6ff' },
    epic:   { label: 'EPIC',   color: 0xc77dff, textColor: '#c77dff' },
};

// `unique` offers can only be owned once, so they stop being offered after.
export const TRADER_OFFERS = [
    // common: dependable help
    { id: 'shield',     tier: 'common', name: 'Shield',          description: 'Blocks the next 3 hits' },
    { id: 'repair',     tier: 'common', name: 'Repair',          description: 'Restores 1 heart' },
    { id: 'thrusters',  tier: 'common', name: 'Thrusters',       description: 'Move 20% faster' },

    // rare: permanent stat boosts
    { id: 'rapidFire',  tier: 'rare',   name: 'Rapid Fire',      description: 'Shoot 25% faster' },
    { id: 'hull',       tier: 'rare',   name: 'Reinforced Hull', description: '+1 max heart (and fills it)' },

    // epic: new abilities that level-ups never give
    { id: 'piercing',   tier: 'epic',   name: 'Piercing Lasers', description: 'Lasers fly through enemies, hitting every one in their path', unique: true },
    { id: 'homing',     tier: 'epic',   name: 'Homing Lasers',   description: 'Lasers curve toward the nearest enemy', unique: true },
    { id: 'autoShield', tier: 'epic',   name: 'Auto-Shield',     description: 'Gain 1 shield charge every 10 seconds', unique: true },
];
