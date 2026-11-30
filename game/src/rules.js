// Emberwild — the rules: one fixed step of the simulation.
// Movement, gathering, crafting, wolf hunting, hunger and health, and the
// day/night clock all live here. Rendering never changes state.
import { DAY, FIELD, NODE, RECIPES, STEP, VITALS, WALKER, WOLF } from './tuning.js';
import { freshWorld, litFireNear, nearestNode, spendNode, spawnNightWolves } from './world.js';

export function isNight(world) {
  return world.clock >= DAY.nightStart;
}

export function isDusk(world) {
  return world.clock >= DAY.duskStart && world.clock < DAY.nightStart;
}

// Daylight from 0 (midnight) to 1 (noon), for the renderer.
export function daylight(world) {
  const c = world.clock;
  if (c < DAY.dawnEnd) return 0.25 + (c / DAY.dawnEnd) * 0.75;
  if (c < DAY.duskStart) return 1;
  if (c < DAY.nightStart) return 1 - ((c - DAY.duskStart) / (DAY.nightStart - DAY.duskStart)) * 0.85;
  return 0.15;
}

function clampToField(p, radius) {
  p.x = Math.max(radius, Math.min(FIELD.width - radius, p.x));
  p.y = Math.max(radius + 26, Math.min(FIELD.height - radius, p.y));
}

function say(world, text) {
  world.message = text;
  world.messageAt = world.elapsed;
}

function canAfford(world, recipe) {
  return recipe.cost.every(([res, n]) => world.pack[res] >= n);
}

function pay(world, recipe) {
  for (const [res, n] of recipe.cost) world.pack[res] -= n;
}

// Build something at the player's feet. Returns true when it was built.
export function tryCraft(world, name, audio) {
  const recipe = RECIPES[name];
  if (!recipe) return false;
  if (name === 'torch' && world.player.torch) { say(world, 'You already carry a torch.'); return false; }
  if (!canAfford(world, recipe)) {
    const missing = recipe.cost.filter(([res, n]) => world.pack[res] < n).map(([res, n]) => `${n - world.pack[res]} more ${res}`).join(', ');
    say(world, `Need ${missing} for a ${recipe.label.toLowerCase()}.`);
    return false;
  }
  pay(world, recipe);
  if (name === 'campfire') {
    world.fires.push({ x: world.player.x, y: world.player.y + 26, lit: true });
    world.built.campfire += 1;
    say(world, 'Campfire built — its light keeps the wolves back.');
  } else if (name === 'shelter') {
    world.shelters.push({ x: world.player.x, y: world.player.y + 34 });
    world.built.shelter += 1;
    say(world, 'Shelter raised — sleep off the cold under a roof.');
  } else if (name === 'torch') {
    world.player.torch = true;
    world.built.torch += 1;
    say(world, 'Torch lit — the dark is smaller now.');
  }
  if (audio) audio.craft();
  return true;
}

function eat(world, kind, audio) {
  if (world.pack[kind] <= 0) { say(world, kind === 'berry' ? 'No berries — pick a bush first.' : 'No meat — a wolf must fall first.'); return; }
  world.pack[kind] -= 1;
  const food = kind === 'berry' ? VITALS.berryFood : VITALS.meatFood;
  world.vitals.hunger = Math.min(VITALS.hungerMax, world.vitals.hunger + food);
  say(world, kind === 'berry' ? `Ate a berry (+${food} food).` : `Ate roast meat (+${food} food).`);
  if (audio) audio.eat();
}

function swingAxe(world, audio) {
  const p = world.player;
  if (p.swing > 0) return;
  p.swing = WALKER.swingSeconds;
  if (audio) audio.chop();
  // The swing bites wolves in front of the player.
  for (const wolf of world.wolves) {
    const dx = wolf.x - p.x;
    const dy = wolf.y - p.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < WALKER.swingReach + WOLF.radius) {
      wolf.hp -= WALKER.axeDamage;
      wolf.x += (dx / (d || 1)) * 26;
      wolf.y += (dy / (d || 1)) * 26;
      if (wolf.hp <= 0) {
        wolf.state = 'dead';
        world.wolvesSlain += 1;
        world.pack.meat += 1;
        say(world, 'Wolf driven off — +1 meat.');
        if (audio) audio.wolfDie();
      }
    }
  }
}

function stepWolves(world, dt, audio) {
  const p = world.player;
  const night = isNight(world);
  for (const wolf of world.wolves) {
    if (wolf.state === 'dead') continue;
    const dx = p.x - wolf.x;
    const dy = p.y - wolf.y;
    const dist = Math.sqrt(dx * dx + dy * dy) || 1;
    const fire = litFireNear(world, wolf.x, wolf.y, WOLF.repelRadius);
    if (fire) {
      // Circle the firelight, snarling, never stepping into it.
      wolf.state = 'prowl';
      const fx = wolf.x - fire.x;
      const fy = wolf.y - fire.y;
      const fd = Math.sqrt(fx * fx + fy * fy) || 1;
      const tangent = wolf.dir || 1;
      wolf.x += (-fy / fd) * tangent * WOLF.speed * 0.55 * dt + (fx / fd) * 14 * dt;
      wolf.y += (fx / fd) * tangent * WOLF.speed * 0.55 * dt + (fy / fd) * 14 * dt;
      continue;
    }
    wolf.state = 'hunt';
    const speed = night ? WOLF.nightSpeed : WOLF.speed;
    wolf.x += (dx / dist) * speed * dt;
    wolf.y += (dy / dist) * speed * dt;
    if (dist < WOLF.radius + WALKER.radius + 6 && world.elapsed - wolf.biteAt > VITALS.biteCooldownSeconds) {
      wolf.biteAt = world.elapsed;
      world.vitals.health -= VITALS.wolfBite;
      say(world, 'A wolf bites you! (-13 health)');
      if (audio) audio.hurt();
      if (world.vitals.health <= 0) {
        world.vitals.health = 0;
        world.phase = 'over';
        world.overCause = 'Torn apart by wolves on night ' + world.day + '.';
      }
    }
  }
  world.wolves = world.wolves.filter((w) => w.state !== 'dead');
}

function stepClock(world, dt, audio) {
  const before = world.clock;
  world.clock += dt / DAY.seconds;
  if (before < DAY.nightStart && world.clock >= DAY.nightStart) {
    spawnNightWolves(world);
    world.howlsTonight = 0;
    say(world, 'Night falls — something howls in the dark…');
    if (audio) audio.wolfHowl();
  }
  if (world.clock >= 1) {
    world.clock -= 1;
    world.day += 1;
    if (world.day > DAY.nightsToWin) {
      world.phase = 'win';
      if (audio) audio.win();
      return;
    }
    world.nightsSurvived += 1;
    say(world, `Dawn of day ${world.day} — you survived the night.`);
    if (audio) audio.dawn();
    // Sleeping wolves melt back into the treeline at dawn.
    world.wolves = [];
  }
}

function stepVitals(world, dt) {
  const v = world.vitals;
  v.hunger -= VITALS.hungerDrainPerSecond * dt;
  if (v.hunger <= 0) {
    v.hunger = 0;
    v.health -= VITALS.starveDamagePerSecond * dt;
    if (v.health <= 0) {
      v.health = 0;
      world.phase = 'over';
      world.overCause = 'Starved on day ' + world.day + ' — hunger is a quiet killer.';
    }
    return;
  }
  // Warmth and rest mend the body.
  const byFire = litFireNear(world, world.player.x, world.player.y, 150);
  const inShelter = world.shelters.some((s) => {
    const dx = s.x - world.player.x;
    const dy = s.y - world.player.y;
    return dx * dx + dy * dy < 90 * 90;
  });
  if (byFire) v.health = Math.min(VITALS.healthMax, v.health + VITALS.campfireHealPerSecond * dt);
  if (inShelter && !isNight(world)) v.health = Math.min(VITALS.healthMax, v.health + VITALS.shelterHealPerSecond * dt);
}

// One fixed step while the game is being played. `input` is the controls
// object; `auto` is an optional autopilot {x, y, act} used by screenshots.
export function stepGame(world, dt, input, audio, auto) {
  if (world.phase !== 'play') return;
  world.elapsed += dt;
  const p = world.player;
  if (p.swing > 0) p.swing -= dt;

  // Movement: keys, or the autopilot's steering.
  let move = { x: 0, y: 0 };
  if (auto) move = { x: auto.x, y: auto.y };
  else if (input) move = input.moveVector();
  if (move.x !== 0 || move.y !== 0) {
    p.x += move.x * WALKER.speed * dt;
    p.y += move.y * WALKER.speed * dt;
    if (move.x !== 0) p.facing = move.x > 0 ? 1 : -1;
    p.gathering = null;
    p.gather = 0;
  }
  clampToField(p, WALKER.radius);

  const gatherKey = auto ? auto.act === 'gather' : input && input.tapped('KeyE');
  const swingKey = auto ? auto.act === 'swing' : input && input.tapped('Space');
  if (gatherKey) {
    const node = nearestNode(world, p.x, p.y, 66);
    if (node) {
      p.gathering = node;
      p.gather = 0;
    } else {
      say(world, 'Nothing to gather here — walk to a tree, rock, bush or grass.');
    }
  }
  if (p.gathering) {
    const node = p.gathering;
    if (node.goneUntilDay > world.day) { p.gathering = null; p.gather = 0; }
    else {
      p.gather += dt;
      if (p.gather >= WALKER.gatherSeconds) {
        p.gather = 0;
        const got = spendNode(world, node);
        if (got) {
          world.pack[got.resource] += got.amount;
          world.gathered[got.resource] += got.amount;
          say(world, `+${got.amount} ${got.resource}.`);
          if (audio) audio.pickup();
          p.gathering = null;
        } else if (audio) audio.chop();
      }
    }
  }
  if (swingKey) swingAxe(world, audio);

  if (input) {
    if (input.tapped('Digit1')) tryCraft(world, 'campfire', audio);
    if (input.tapped('Digit2')) tryCraft(world, 'shelter', audio);
    if (input.tapped('Digit3')) tryCraft(world, 'torch', audio);
    if (input.tapped('KeyF')) eat(world, 'berry', audio);
    if (input.tapped('KeyG')) eat(world, 'meat', audio);
    if (input.tapped('KeyM') && audio) {
      const muted = audio.toggleMute();
      say(world, muted ? 'Sound off.' : 'Sound on.');
    }
  }

  stepWolves(world, dt, audio);
  if (world.phase !== 'play') return;
  stepClock(world, dt, audio);
  if (world.phase !== 'play') return;
  stepVitals(world, dt);
}

// Start a brand-new run, keeping the saved best.
export function newRun(best) {
  const world = freshWorld();
  world.best = best;
  world.phase = 'play';
  world.message = 'Day 1 — gather wood and stone, build a fire before dark.';
  world.messageAt = 0;
  return world;
}

export { freshWorld, NODE };
