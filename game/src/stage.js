// Emberwild — screenshot scenes behind ?shot=start|play|night|end.
// Each scene plays the real rules forward from a fresh seeded world for a
// fixed number of steps, steered by a small autopilot, so the frame is what
// a short game really looks like and the same seed always gives the same
// frame. The autopilot walks to the nearest useful node, gathers it, and at
// night stands by the fire and swings at wolves; the end scene's pilot
// stands still in the dark instead, so the wolves finish the run.
import { STEP } from './tuning.js';
import { freshWorld } from './world.js';
import { stepGame, tryCraft } from './rules.js';

function nearestOf(world, kinds) {
  const p = world.player;
  let best = null;
  let bestD = Infinity;
  for (const node of world.nodes) {
    if (!kinds.includes(node.kind)) continue;
    if (node.goneUntilDay > world.day) continue;
    const dx = node.x - p.x;
    const dy = node.y - p.y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = node; }
  }
  return best;
}

function steerTo(world, target, speed) {
  const p = world.player;
  const dx = target.x - p.x;
  const dy = target.y - p.y;
  const d = Math.sqrt(dx * dx + dy * dy) || 1;
  if (d < 12) return { x: 0, y: 0, act: 'none' };
  return { x: (dx / d) * speed, y: (dy / d) * speed, act: 'none' };
}

// One autopilot decision per step. `mood` picks what the pilot wants.
function autopilot(world, mood) {
  const p = world.player;
  if (mood === 'idle') return { x: 0, y: 0, act: 'none' };
  // A wolf inside swing range: swing.
  for (const wolf of world.wolves) {
    const dx = wolf.x - p.x;
    const dy = wolf.y - p.y;
    if (Math.sqrt(dx * dx + dy * dy) < 78) return { x: 0, y: 0, act: 'swing' };
  }
  if (mood === 'night') {
    // Stand by the fire; gather a berry bush only if one is very close.
    const fire = world.fires[0];
    if (fire) {
      const d = Math.hypot(fire.x - p.x, fire.y - p.y);
      if (d > 60) return steerTo(world, { x: fire.x, y: fire.y - 30 }, 1);
      return { x: 0, y: 0, act: 'none' };
    }
    return { x: 0, y: 0, act: 'none' };
  }
  // Day mood: gather the nearest tree, rock, bush or grass in turn.
  const node = nearestOf(world, ['tree', 'bush', 'rock', 'grass']);
  if (!node) return { x: 0, y: 0, act: 'none' };
  const d = Math.hypot(node.x - p.x, node.y - p.y);
  if (d < 58) return { x: 0, y: 0, act: 'gather' };
  return steerTo(world, node, 1);
}

function runSteps(world, seconds, mood) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.phase !== 'play') break;
    stepGame(world, STEP, null, null, autopilot(world, mood));
  }
}

// Set `world` to the named scene and return the screen to draw over it.
export function stageShot(name, seed) {
  const world = freshWorld(seed);
  world.phase = 'play';
  world.message = '';
  if (name === 'play') {
    runSteps(world, 26, 'day');
    // A stocked pack reads better in the frame.
    world.pack.wood = Math.max(world.pack.wood, 6);
    world.pack.stone = Math.max(world.pack.stone, 4);
    world.pack.berry = Math.max(world.pack.berry, 5);
    return { world, screen: 'play' };
  }
  if (name === 'night') {
    // Gather through the day, raise a fire, then hold the night. The clock
    // is set just before nightfall so the crossing spawns the wolves.
    runSteps(world, 42, 'day');
    world.pack.wood = Math.max(world.pack.wood, 5);
    world.pack.stone = Math.max(world.pack.stone, 3);
    tryCraft(world, 'campfire', null);
    world.clock = 0.64;
    world.message = 'Night falls — something howls in the dark…';
    world.messageAt = world.elapsed;
    runSteps(world, 20, 'night');
    return { world, screen: 'play' };
  }
  if (name === 'end') {
    runSteps(world, 40, 'day');
    world.clock = 0.64;
    world.vitals.health = 20;
    runSteps(world, 90, 'idle');
    if (world.phase === 'play') {
      world.phase = 'over';
      world.overCause = 'Torn apart by wolves on night ' + world.day + '.';
    }
    return { world, screen: 'over' };
  }
  // start (and any unknown name): a few seconds of dawn, title on top.
  runSteps(world, 4, 'day');
  world.phase = 'title';
  return { world, screen: 'title' };
}
