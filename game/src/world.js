// Emberwild — the world and everything in it.
// A fresh world is a seeded scatter of trees, rocks, berry bushes and grass
// around a pond, with the player starting by the old stone circle at the
// centre. Nodes remember hits and regrow after their respawn delay.
import { FIELD, NODE, WOLF, WORLD_SEED } from './tuning.js';
import { makeRng, pickInt, wobble } from './rng.js';

const MARGIN = 46;

function scatter(rng, count, avoid) {
  const spots = [];
  let guard = 0;
  while (spots.length < count && guard < count * 40) {
    guard += 1;
    const x = MARGIN + rng() * (FIELD.width - MARGIN * 2);
    const y = 330 + rng() * (FIELD.height - 330 - MARGIN);
    let clear = true;
    for (const other of avoid) {
      const dx = x - other.x;
      const dy = y - other.y;
      if (dx * dx + dy * dy < other.r * other.r) { clear = false; break; }
    }
    if (!clear) continue;
    for (const spot of spots) {
      const dx = x - spot.x;
      const dy = y - spot.y;
      if (dx * dx + dy * dy < 42 * 42) { clear = false; break; }
    }
    if (clear) spots.push({ x, y, wob: wobble(rng) });
  }
  return spots;
}

export function freshWorld(seed = WORLD_SEED) {
  const rng = makeRng(seed);
  const pond = { x: 980, y: 480, rx: 130, ry: 74 };
  const circle = { x: FIELD.width / 2, y: FIELD.height / 2, r: 90 };
  const avoid = [
    { x: pond.x, y: pond.y, r: 165 },
    { x: circle.x, y: circle.y, r: 120 },
  ];
  const nodes = [];
  for (const spot of scatter(rng, 16, avoid)) {
    nodes.push({ kind: 'tree', x: spot.x, y: spot.y, wob: spot.wob, hits: 0, goneUntilDay: 0, size: pickInt(rng, 26, 38) });
  }
  for (const spot of scatter(rng, 10, avoid)) {
    nodes.push({ kind: 'rock', x: spot.x, y: spot.y, wob: spot.wob, hits: 0, goneUntilDay: 0, size: pickInt(rng, 18, 28) });
  }
  for (const spot of scatter(rng, 9, avoid)) {
    nodes.push({ kind: 'bush', x: spot.x, y: spot.y, wob: spot.wob, hits: 0, goneUntilDay: 0, size: pickInt(rng, 20, 26) });
  }
  for (const spot of scatter(rng, 14, avoid)) {
    nodes.push({ kind: 'grass', x: spot.x, y: spot.y, wob: spot.wob, hits: 0, goneUntilDay: 0, size: pickInt(rng, 12, 18) });
  }
  // A few decorative flowers and tufts that are never gathered.
  const decor = [];
  for (let i = 0; i < 46; i += 1) {
    decor.push({
      x: MARGIN + rng() * (FIELD.width - MARGIN * 2),
      y: 320 + rng() * (FIELD.height - 340),
      petal: rng() < 0.5,
      phase: rng() * Math.PI * 2,
    });
  }

  return {
    seed,
    rng,
    day: 1,
    clock: 0.02, // fraction of the day: 0 = dawn
    nodes,
    decor,
    pond,
    circle,
    fires: [], // {x, y, lit}
    shelters: [], // {x, y}
    wolves: [], // {x, y, hp, state, tx, ty, wait, biteAt}
    player: {
      x: circle.x,
      y: circle.y + 52,
      facing: 1,
      swing: 0,
      gather: 0,
      gathering: null,
      torch: false,
    },
    vitals: { health: 100, hunger: 100 },
    pack: { wood: 0, stone: 0, berry: 2, fiber: 0, meat: 0 },
    gathered: { wood: 0, stone: 0, berry: 0, fiber: 0 },
    built: { campfire: 0, shelter: 0, torch: 0 },
    wolvesSlain: 0,
    nightsSurvived: 0,
    phase: 'title', // title | play | pause | over | win
    overCause: '',
    message: '',
    messageAt: 0,
    elapsed: 0,
    howlsTonight: 0,
    best: 0,
  };
}

// Nearest live node of any kind within reach of (x, y), or null.
export function nearestNode(world, x, y, reach) {
  let best = null;
  let bestDist = reach;
  for (const node of world.nodes) {
    if (node.goneUntilDay > world.day) continue;
    const dx = node.x - x;
    const dy = node.y - y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < bestDist) { bestDist = d; best = node; }
  }
  return best;
}

// A node is spent after its hits; it regrows after respawnDays dawns.
export function spendNode(world, node) {
  const spec = NODE[node.kind];
  node.hits += 1;
  if (node.hits >= spec.hits) {
    node.hits = 0;
    node.goneUntilDay = world.day + spec.respawnDays;
    return { resource: spec.yield, amount: spec.amount };
  }
  return null;
}

// Wolves arrive at night from the field edges, more each night.
export function spawnNightWolves(world) {
  const count = WOLF.spawnPerNight + Math.min(2, world.day - 1);
  for (let i = 0; i < count; i += 1) {
    const side = Math.floor(world.rng() * 4);
    let x = 0;
    let y = 0;
    if (side === 0) { x = world.rng() * FIELD.width; y = -20; }
    if (side === 1) { x = world.rng() * FIELD.width; y = FIELD.height + 20; }
    if (side === 2) { x = -20; y = world.rng() * FIELD.height; }
    if (side === 3) { x = FIELD.width + 20; y = world.rng() * FIELD.height; }
    world.wolves.push({ x, y, hp: WOLF.health, state: 'hunt', tx: 0, ty: 0, wait: 0, biteAt: -10, dir: world.rng() < 0.5 ? 1 : -1 });
  }
}

// Is (x, y) inside the light of any lit campfire?
export function litFireNear(world, x, y, radius) {
  for (const fire of world.fires) {
    if (!fire.lit) continue;
    const dx = fire.x - x;
    const dy = fire.y - y;
    if (dx * dx + dy * dy < radius * radius) return fire;
  }
  return null;
}
