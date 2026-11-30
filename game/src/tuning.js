// Emberwild — every tuning number in one place.
// The world is a fixed 1280x720 logical field; the renderer scales it to the
// window, so no rule here depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

export const STEP = 1 / 60; // fixed simulation step, seconds

// One full day: dawn, day, dusk, then night. Night is when the wolves come.
export const DAY = {
  seconds: 150,
  dawnEnd: 0.08,
  duskStart: 0.55,
  nightStart: 0.66,
  nightsToWin: 3,
};

export const WALKER = {
  radius: 16,
  speed: 205,
  swingSeconds: 0.42,
  swingReach: 74,
  axeDamage: 1,
  gatherSeconds: 0.9,
};

export const VITALS = {
  healthMax: 100,
  hungerMax: 100,
  hungerDrainPerSecond: 0.55,
  starveDamagePerSecond: 2.2,
  campfireHealPerSecond: 1.6,
  shelterHealPerSecond: 1.1,
  berryFood: 26,
  meatFood: 34,
  wolfBite: 13,
  biteCooldownSeconds: 1.1,
};

export const WOLF = {
  radius: 15,
  speed: 148,
  nightSpeed: 168,
  health: 2,
  spawnPerNight: 3,
  repelRadius: 170, // a lit campfire keeps wolves outside this ring
  wanderSeconds: 2.4,
};

// What a node yields, and how many hits it takes.
export const NODE = {
  tree: { hits: 3, yield: 'wood', amount: 3, respawnDays: 1 },
  rock: { hits: 3, yield: 'stone', amount: 2, respawnDays: 2 },
  bush: { hits: 1, yield: 'berry', amount: 3, respawnDays: 1 },
  grass: { hits: 1, yield: 'fiber', amount: 2, respawnDays: 0 },
};

// Crafting recipes: [resource, count] pairs.
export const RECIPES = {
  campfire: { label: 'Campfire', key: '1', cost: [['wood', 5], ['stone', 3]], needs: 'a lit fire: warmth, healing, keeps wolves back' },
  shelter: { label: 'Shelter', key: '2', cost: [['wood', 10], ['fiber', 5]], needs: 'a roof: heals you through the night' },
  torch: { label: 'Torch', key: '3', cost: [['wood', 2], ['fiber', 1]], needs: 'light that follows you at night' },
};

export const WORLD_SEED = 20261130;

export const COLOURS = {
  daySky: ['#8ec9ee', '#bfe3f7'],
  duskSky: ['#e8975a', '#7d5a8e'],
  nightSky: ['#0b1026', '#1a2340'],
  dawnSky: ['#f7c873', '#a8c8e8'],
  grassDay: '#69a84f',
  grassNight: '#2c4630',
  ground: '#5d7a45',
  pond: '#4d8fb8',
  pine: '#2e6b34',
  pineSnow: '#3a7d44',
  trunk: '#6b4a2f',
  rock: '#8d9299',
  berry: '#c94f6d',
  player: '#f2b544',
  playerCoat: '#3f6fb5',
  wolf: '#5a5f6e',
  wolfEye: '#ff5340',
  fire: '#ff9a2e',
  ember: '#ff5a1f',
  panel: 'rgba(12, 18, 28, 0.78)',
  panelEdge: 'rgba(255, 255, 255, 0.16)',
  ink: '#f4f1e6',
  dim: '#b9c0c9',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

export const SAVE_KEY = 'emberwild.best';
