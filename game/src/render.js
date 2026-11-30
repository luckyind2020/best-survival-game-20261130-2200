// Emberwild — everything drawn, nothing simulated.
// The canvas is the 1280x720 logical field scaled to the window. The sky,
// light and HUD all read the world's clock, vitals and pack.
import { COLOURS, DAY, FIELD, FONT, RECIPES, VITALS } from './tuning.js';
import { daylight, isDusk, isNight } from './rules.js';

function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return `rgb(${r},${g},${bl})`;
}

function skyTop(world) {
  const c = world.clock;
  if (c < DAY.dawnEnd) return mix(COLOURS.dawnSky[0], COLOURS.daySky[0], c / DAY.dawnEnd);
  if (c < DAY.duskStart) return COLOURS.daySky[0];
  if (c < DAY.nightStart) return mix(COLOURS.daySky[0], COLOURS.duskSky[0], (c - DAY.duskStart) / (DAY.nightStart - DAY.duskStart));
  return COLOURS.nightSky[0];
}

function skyBottom(world) {
  const c = world.clock;
  if (c < DAY.dawnEnd) return mix(COLOURS.dawnSky[1], COLOURS.daySky[1], c / DAY.dawnEnd);
  if (c < DAY.duskStart) return COLOURS.daySky[1];
  if (c < DAY.nightStart) return mix(COLOURS.daySky[1], COLOURS.duskSky[1], (c - DAY.duskStart) / (DAY.nightStart - DAY.duskStart));
  return COLOURS.nightSky[1];
}

function drawSky(ctx, world) {
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  grad.addColorStop(0, skyTop(world));
  grad.addColorStop(1, skyBottom(world));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const night = isNight(world);
  const dusk = isDusk(world);
  // Stars prick out after dusk.
  if (night || dusk) {
    const alpha = night ? 0.9 : 0.35;
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    for (let i = 0; i < 90; i += 1) {
      const x = (i * 137.5) % FIELD.width;
      const y = ((i * 89.3) % 300) + 8;
      const tw = 0.5 + 0.5 * Math.sin(world.elapsed * 2 + i);
      ctx.globalAlpha = alpha * tw;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  // The sun arcs across the day sky; the moon takes the night.
  const c = world.clock;
  if (!night) {
    const t = Math.min(1, c / DAY.nightStart);
    const sx = 90 + t * (FIELD.width - 180);
    const sy = 120 - Math.sin(t * Math.PI) * 70;
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath(); ctx.arc(sx, sy, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255, 217, 74, 0.25)';
    ctx.beginPath(); ctx.arc(sx, sy, 44, 0, Math.PI * 2); ctx.fill();
  } else {
    const t = (c - DAY.nightStart) / (1 - DAY.nightStart);
    const mx = 90 + t * (FIELD.width - 180);
    const my = 110 - Math.sin(t * Math.PI) * 55;
    ctx.fillStyle = '#e8ecf4';
    ctx.beginPath(); ctx.arc(mx, my, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = skyBottom(world);
    ctx.beginPath(); ctx.arc(mx + 9, my - 5, 19, 0, Math.PI * 2); ctx.fill();
  }
}

function drawGround(ctx, world) {
  const light = daylight(world);
  ctx.fillStyle = mix(COLOURS.grassNight, COLOURS.grassDay, light);
  ctx.fillRect(0, 300, FIELD.width, FIELD.height - 300);
  ctx.fillStyle = mix('#3c5a34', COLOURS.ground, light);
  ctx.fillRect(0, 300, FIELD.width, 26);
  // Pond.
  ctx.fillStyle = COLOURS.pond;
  ctx.beginPath(); ctx.ellipse(world.pond.x, world.pond.y, world.pond.rx, world.pond.ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(world.pond.x, world.pond.y, world.pond.rx - 12, world.pond.ry - 9, 0, 0.4, Math.PI * 1.1); ctx.stroke();
  // Flowers and tufts.
  for (const d of world.decor) {
    if (d.petal) {
      ctx.fillStyle = (Math.floor(d.phase) % 2 === 0) ? '#e8a0b4' : '#f2e394';
      ctx.beginPath(); ctx.arc(d.x, d.y, 3, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = mix('#243d22', '#4d7a3a', light);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(d.x - 3, d.y); ctx.lineTo(d.x - 4, d.y - 7);
      ctx.moveTo(d.x, d.y); ctx.lineTo(d.x, d.y - 9);
      ctx.moveTo(d.x + 3, d.y); ctx.lineTo(d.x + 4, d.y - 7);
      ctx.stroke();
    }
  }
  // The old stone circle where the run begins.
  ctx.strokeStyle = 'rgba(220, 220, 220, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(world.circle.x, world.circle.y, world.circle.r, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    const sx = world.circle.x + Math.cos(a) * world.circle.r;
    const sy = world.circle.y + Math.sin(a) * world.circle.r;
    ctx.fillStyle = '#9aa0a8';
    ctx.beginPath(); ctx.arc(sx, sy, 6, 0, Math.PI * 2); ctx.fill();
  }
}

function drawNode(ctx, world, node) {
  if (node.goneUntilDay > world.day) {
    // A stump or bare patch where it will regrow.
    ctx.fillStyle = node.kind === 'tree' ? '#6b4a2f' : 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.arc(node.x, node.y, node.kind === 'tree' ? 7 : 10, 0, Math.PI * 2); ctx.fill();
    return;
  }
  const sway = Math.sin(world.elapsed * 1.3 + node.wob * 6) * 1.5;
  if (node.kind === 'tree') {
    ctx.fillStyle = COLOURS.trunk;
    ctx.fillRect(node.x - 4, node.y - 6, 8, 22);
    ctx.fillStyle = COLOURS.pine;
    ctx.beginPath();
    ctx.moveTo(node.x + sway - node.size, node.y - 2);
    ctx.lineTo(node.x + sway, node.y - node.size * 2.1);
    ctx.lineTo(node.x + sway + node.size, node.y - 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = COLOURS.pineSnow;
    ctx.beginPath();
    ctx.moveTo(node.x + sway - node.size * 0.62, node.y - node.size * 0.9);
    ctx.lineTo(node.x + sway, node.y - node.size * 1.7);
    ctx.lineTo(node.x + sway + node.size * 0.62, node.y - node.size * 0.9);
    ctx.closePath(); ctx.fill();
  } else if (node.kind === 'rock') {
    ctx.fillStyle = COLOURS.rock;
    ctx.beginPath();
    ctx.moveTo(node.x - node.size, node.y + 8);
    ctx.lineTo(node.x - node.size * 0.5, node.y - node.size * 0.8);
    ctx.lineTo(node.x + node.size * 0.6, node.y - node.size * 0.6);
    ctx.lineTo(node.x + node.size, node.y + 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(node.x - node.size * 0.5, node.y - node.size * 0.8);
    ctx.lineTo(node.x, node.y - node.size * 0.9);
    ctx.lineTo(node.x + node.size * 0.2, node.y - node.size * 0.4);
    ctx.closePath(); ctx.fill();
  } else if (node.kind === 'bush') {
    ctx.fillStyle = '#3f7a37';
    ctx.beginPath(); ctx.arc(node.x - 10, node.y, 13, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(node.x + 10, node.y, 13, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(node.x, node.y - 8, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COLOURS.berry;
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 + node.wob;
      ctx.beginPath(); ctx.arc(node.x + Math.cos(a) * 10, node.y - 4 + Math.sin(a) * 7, 3.4, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    ctx.strokeStyle = '#7fae56';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(node.x - 6, node.y + 4); ctx.lineTo(node.x - 8, node.y - 10);
    ctx.moveTo(node.x, node.y + 4); ctx.lineTo(node.x, node.y - 13);
    ctx.moveTo(node.x + 6, node.y + 4); ctx.lineTo(node.x + 8, node.y - 10);
    ctx.stroke();
  }
  if (node.hits > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('×'.repeat(node.hits), node.x, node.y - node.size - 12);
  }
}

function drawFire(ctx, world, fire) {
  const flick = Math.sin(world.elapsed * 9 + fire.x) * 2 + Math.sin(world.elapsed * 13) * 1.5;
  ctx.fillStyle = '#7a7d84';
  ctx.beginPath(); ctx.arc(fire.x - 12, fire.y, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(fire.x + 12, fire.y, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5d4a33';
  ctx.fillRect(fire.x - 16, fire.y - 4, 32, 5);
  const h = 26 + flick;
  ctx.fillStyle = COLOURS.fire;
  ctx.beginPath();
  ctx.moveTo(fire.x - 11, fire.y - 2);
  ctx.quadraticCurveTo(fire.x - 6, fire.y - h, fire.x, fire.y - h - 8);
  ctx.quadraticCurveTo(fire.x + 6, fire.y - h, fire.x + 11, fire.y - 2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = COLOURS.ember;
  ctx.beginPath();
  ctx.moveTo(fire.x - 5, fire.y - 2);
  ctx.quadraticCurveTo(fire.x - 2, fire.y - h * 0.6, fire.x, fire.y - h * 0.75);
  ctx.quadraticCurveTo(fire.x + 2, fire.y - h * 0.6, fire.x + 5, fire.y - 2);
  ctx.closePath(); ctx.fill();
}

function drawShelter(ctx, shelter) {
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(shelter.x - 34, shelter.y - 26, 68, 8);
  ctx.fillStyle = '#a87f4e';
  ctx.beginPath();
  ctx.moveTo(shelter.x - 40, shelter.y - 24);
  ctx.lineTo(shelter.x, shelter.y - 52);
  ctx.lineTo(shelter.x + 40, shelter.y - 24);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(shelter.x - 30, shelter.y - 20, 10, 22);
  ctx.fillRect(shelter.x + 20, shelter.y - 20, 10, 22);
  ctx.fillStyle = '#3f6fb5';
  ctx.fillRect(shelter.x - 20, shelter.y - 20, 40, 20);
}

function drawWolf(ctx, world, wolf) {
  const bob = Math.sin(world.elapsed * 8 + wolf.x * 0.1) * 2;
  ctx.fillStyle = COLOURS.wolf;
  ctx.beginPath(); ctx.ellipse(wolf.x, wolf.y + bob, 22, 11, 0, 0, Math.PI * 2); ctx.fill();
  const hx = wolf.x + (world.player.x > wolf.x ? 16 : -16);
  ctx.beginPath(); ctx.arc(hx, wolf.y - 8 + bob, 10, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx - 7, wolf.y - 14 + bob); ctx.lineTo(hx - 4, wolf.y - 24 + bob); ctx.lineTo(hx - 1, wolf.y - 15 + bob);
  ctx.moveTo(hx + 1, wolf.y - 15 + bob); ctx.lineTo(hx + 4, wolf.y - 24 + bob); ctx.lineTo(hx + 7, wolf.y - 14 + bob);
  ctx.fill();
  ctx.fillStyle = COLOURS.wolfEye;
  ctx.beginPath(); ctx.arc(hx + (world.player.x > wolf.x ? 4 : -4), wolf.y - 9 + bob, 2.4, 0, Math.PI * 2); ctx.fill();
  // Tail.
  ctx.strokeStyle = COLOURS.wolf;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(wolf.x - (world.player.x > wolf.x ? 20 : -20), wolf.y + bob);
  ctx.lineTo(wolf.x - (world.player.x > wolf.x ? 30 : -30), wolf.y - 8 + bob);
  ctx.stroke();
  if (wolf.hp < 2) {
    ctx.fillStyle = '#e5534b';
    ctx.fillRect(wolf.x - 14, wolf.y - 34, 28 * (wolf.hp / 2), 4);
  }
}

function drawPlayer(ctx, world) {
  const p = world.player;
  const bob = Math.sin(world.elapsed * 10) * 1.5;
  const swingArc = p.swing > 0 ? Math.sin((1 - p.swing / 0.42) * Math.PI) : 0;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 14 - bob, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Legs, coat, head.
  ctx.fillStyle = '#2c2c34';
  ctx.fillRect(-8, 2, 6, 12);
  ctx.fillRect(2, 2, 6, 12);
  ctx.fillStyle = COLOURS.playerCoat;
  ctx.beginPath(); ctx.arc(0, -6, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath(); ctx.arc(0, -22, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a4a21';
  ctx.beginPath(); ctx.arc(0, -25, 10, Math.PI, Math.PI * 2); ctx.fill();
  // Axe, sweeping when the player swings.
  ctx.save();
  ctx.rotate(p.facing * (0.5 + swingArc * 1.6));
  ctx.strokeStyle = '#8a6a42';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(p.facing * 12, -8); ctx.lineTo(p.facing * 26, -22); ctx.stroke();
  ctx.fillStyle = '#c8ccd4';
  ctx.beginPath(); ctx.arc(p.facing * 28, -24, 7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (p.torch) {
    ctx.fillStyle = COLOURS.fire;
    ctx.beginPath(); ctx.arc(-p.facing * 20, -30, 5 + Math.sin(world.elapsed * 11) * 1.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Gathering progress ring.
  if (p.gathering) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 40, 12, -Math.PI / 2, -Math.PI / 2 + (p.gather / 0.9) * Math.PI * 2);
    ctx.stroke();
  }
}

const darkCanvas = document.createElement('canvas');
darkCanvas.width = FIELD.width;
darkCanvas.height = FIELD.height;

function drawNightDarkness(ctx, world) {
  const light = daylight(world);
  if (light > 0.6) return;
  const dark = 1 - light / 0.6;
  // Paint the dark on a spare canvas, punch light-holes out of it, then lay
  // it over the scene: punching holes in the main canvas would erase the
  // game underneath instead of revealing it.
  const dctx = darkCanvas.getContext('2d');
  dctx.clearRect(0, 0, FIELD.width, FIELD.height);
  dctx.globalCompositeOperation = 'source-over';
  dctx.fillStyle = `rgba(4, 8, 24, ${0.62 * dark})`;
  dctx.fillRect(0, 0, FIELD.width, FIELD.height);
  dctx.globalCompositeOperation = 'destination-out';
  const holes = [{ x: world.player.x, y: world.player.y, r: world.player.torch ? 150 : 105 }];
  for (const fire of world.fires) if (fire.lit) holes.push({ x: fire.x, y: fire.y - 10, r: 190 });
  for (const hole of holes) {
    const g = dctx.createRadialGradient(hole.x, hole.y, 10, hole.x, hole.y, hole.r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    dctx.fillStyle = g;
    dctx.beginPath(); dctx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2); dctx.fill();
  }
  ctx.drawImage(darkCanvas, 0, 0);
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.max(0, Math.min(1, frac))), h - 4);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = '#fff';
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 5);
}

function drawHud(ctx, world) {
  const v = world.vitals;
  // Top-left panel: day, clock, vitals.
  ctx.fillStyle = COLOURS.panel;
  roundRect(ctx, 12, 10, 330, 96, 10);
  ctx.fill();
  ctx.strokeStyle = COLOURS.panelEdge;
  ctx.stroke();
  ctx.fillStyle = COLOURS.ink;
  ctx.font = `bold 20px ${FONT}`;
  ctx.textAlign = 'left';
  const phase = isNight(world) ? 'Night' : isDusk(world) ? 'Dusk' : 'Day';
  ctx.fillText(`Day ${world.day} — ${phase}`, 26, 36);
  // Clock dial.
  const cx = 312;
  const cy = 38;
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 16, 0, Math.PI * 2); ctx.stroke();
  const hand = -Math.PI / 2 + world.clock * Math.PI * 2;
  ctx.strokeStyle = isNight(world) ? '#e8ecf4' : '#ffd94a';
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(hand) * 13, cy + Math.sin(hand) * 13); ctx.stroke();
  ctx.fillStyle = isNight(world) ? '#e8ecf4' : '#ffd94a';
  ctx.beginPath(); ctx.arc(cx + Math.cos(hand) * 13, cy + Math.sin(hand) * 13, 3, 0, Math.PI * 2); ctx.fill();
  bar(ctx, 26, 48, 240, 16, v.health / VITALS.healthMax, v.health > 30 ? '#57b25e' : '#e5534b', `Health ${Math.ceil(v.health)}`);
  bar(ctx, 26, 70, 240, 16, v.hunger / VITALS.hungerMax, v.hunger > 30 ? '#e8a13c' : '#e5534b', `Hunger ${Math.ceil(v.hunger)}`);

  // Objective line, top centre.
  const goal = world.built.shelter > 0 && world.built.campfire > 0
    ? `Survive to the dawn of day ${DAY.nightsToWin + 1} — shelter and fire ready`
    : world.built.campfire > 0
      ? 'Build a shelter (2) — then survive the nights'
      : 'Gather wood + stone, build a campfire (1) before dark';
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'center';
  const gw = ctx.measureText(goal).width + 28;
  ctx.fillStyle = COLOURS.panel;
  roundRect(ctx, (FIELD.width - gw) / 2, 10, gw, 30, 8);
  ctx.fill();
  ctx.fillStyle = COLOURS.ink;
  ctx.fillText(goal, FIELD.width / 2, 30);

  // Inventory bar, bottom.
  const items = [
    ['#c98a4b', 'Wood', world.pack.wood],
    ['#9aa0a8', 'Stone', world.pack.stone],
    ['#c94f6d', 'Berries', world.pack.berry],
    ['#7fae56', 'Fiber', world.pack.fiber],
    ['#b5673c', 'Meat', world.pack.meat],
  ];
  const bw = 118;
  const total = items.length * bw + 18;
  const bx = (FIELD.width - total) / 2;
  ctx.fillStyle = COLOURS.panel;
  roundRect(ctx, bx, FIELD.height - 58, total, 46, 10);
  ctx.fill();
  ctx.strokeStyle = COLOURS.panelEdge;
  ctx.stroke();
  items.forEach(([dot, name, count], i) => {
    const x = bx + 12 + i * bw;
    ctx.fillStyle = dot;
    ctx.beginPath(); ctx.arc(x + 8, FIELD.height - 33, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COLOURS.ink;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`${name} ${count}`, x + 22, FIELD.height - 28);
  });

  // Crafting hints, bottom-right.
  ctx.fillStyle = COLOURS.panel;
  roundRect(ctx, FIELD.width - 268, FIELD.height - 138, 256, 72, 10);
  ctx.fill();
  ctx.fillStyle = COLOURS.dim;
  ctx.font = `13px ${FONT}`;
  ctx.textAlign = 'left';
  const craftLines = Object.values(RECIPES).map((r) => `[${r.key}] ${r.label}: ${r.cost.map(([res, n]) => `${n} ${res}`).join(' + ')}`);
  craftLines.forEach((line, i) => ctx.fillText(line, FIELD.width - 256, FIELD.height - 116 + i * 18));

  // Toast message.
  if (world.message && world.elapsed - world.messageAt < 4) {
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'center';
    const w = ctx.measureText(world.message).width + 30;
    ctx.fillStyle = COLOURS.panel;
    roundRect(ctx, (FIELD.width - w) / 2, 116, w, 32, 8);
    ctx.fill();
    ctx.fillStyle = COLOURS.ink;
    ctx.fillText(world.message, FIELD.width / 2, 138);
  }

  // Controls footnote.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = `12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('WASD move · E gather · Space swing axe · F eat berry · G eat meat · 1/2/3 craft · P pause · M mute', 14, FIELD.height - 66);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function overlay(ctx, title, lines, foot, accent) {
  ctx.fillStyle = 'rgba(6, 10, 18, 0.66)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = COLOURS.panel;
  roundRect(ctx, FIELD.width / 2 - 330, 150, 660, 400, 16);
  ctx.fill();
  ctx.strokeStyle = COLOURS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = accent || '#ffb347';
  ctx.font = `bold 46px ${FONT}`;
  ctx.fillText(title, FIELD.width / 2, 218);
  ctx.fillStyle = COLOURS.ink;
  ctx.font = `17px ${FONT}`;
  lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 268 + i * 30));
  ctx.fillStyle = COLOURS.dim;
  ctx.font = `15px ${FONT}`;
  ctx.fillText(foot, FIELD.width / 2, 500);
}

function drawTitle(ctx, world) {
  overlay(ctx, 'EMBERWILD', [
    'A survival game in the pinewoods.',
    'Gather by day. Build a fire and a shelter.',
    'When night falls, the wolves come out.',
    '',
    `Survive ${DAY.nightsToWin} nights to win. Hunger drains — eat berries.`,
    'A lit campfire keeps wolves at bay and mends your wounds.',
  ], 'Press Enter or click to begin  ·  WASD move · E gather · Space swing · 1/2/3 craft');
}

function drawPause(ctx) {
  overlay(ctx, 'PAUSED', ['The woods wait for no one — except now.', '', 'Your fire still burns. Your hunger still gnaws.'], 'Press P or Escape to keep playing');
}

function drawOver(ctx, world) {
  const stats = `Days lived: ${world.day} · Wolves slain: ${world.wolvesSlain} · Wood ${world.gathered.wood} · Stone ${world.gathered.stone} · Berries ${world.gathered.berry}`;
  overlay(ctx, 'YOU DID NOT SURVIVE', [world.overCause, '', stats, '', 'The pinewoods keep what they take.'], 'Press Enter or click to try again', '#e5534b');
}

function drawWin(ctx, world) {
  const stats = `Nights survived: ${world.nightsSurvived} · Wolves slain: ${world.wolvesSlain} · Campfires ${world.built.campfire} · Shelters ${world.built.shelter}`;
  overlay(ctx, 'YOU SURVIVED', ['Three nights in Emberwild, and dawn is yours.', '', stats, '', 'The pinewoods let you go — this time.'], 'Press Enter or click to play again', '#7fd07f');
}

// Draw one frame. `screen` overrides the world phase for screenshots.
export function drawFrame(ctx, world, screen) {
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  drawSky(ctx, world);
  drawGround(ctx, world);
  const sorted = [...world.nodes].sort((a, b) => a.y - b.y);
  for (const node of sorted) drawNode(ctx, world, node);
  for (const shelter of world.shelters) drawShelter(ctx, shelter);
  for (const fire of world.fires) drawFire(ctx, world, fire);
  for (const wolf of world.wolves) drawWolf(ctx, world, wolf);
  drawPlayer(ctx, world);
  drawNightDarkness(ctx, world);
  drawHud(ctx, world);
  const phase = screen || world.phase;
  if (phase === 'title') drawTitle(ctx, world);
  else if (phase === 'pause') drawPause(ctx);
  else if (phase === 'over') drawOver(ctx, world);
  else if (phase === 'win') drawWin(ctx, world);
}
