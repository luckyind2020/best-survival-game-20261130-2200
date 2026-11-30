// Emberwild — boot and the fixed-step loop.
// The canvas is sized to the 1280x720 field and scaled to the window. The
// loop advances the rules at 60 fixed steps a second and draws every frame.
// A ?shot=start|play|night|end&seed=N query stages a deterministic scene
// instead of starting live play, so screenshots are repeatable renders of
// the real game; a staged frame is drawn once and the loop then idles.
import { FIELD, SAVE_KEY, STEP } from './tuning.js';
import { makeControls } from './controls.js';
import { makeAudio } from './audio.js';
import { freshWorld } from './world.js';
import { newRun, stepGame } from './rules.js';
import { drawFrame } from './render.js';
import { stageShot } from './stage.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function readBest() {
  try {
    return Number(window.localStorage.getItem(SAVE_KEY) || 0) || 0;
  } catch {
    return 0;
  }
}
function saveBest(nights) {
  try {
    if (nights > readBest()) window.localStorage.setItem(SAVE_KEY, String(nights));
  } catch {
    // Private mode: the run still counts, it just is not remembered.
  }
}

const controls = makeControls(canvas);
const audio = makeAudio();
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 1) || 1;

let world;
let frozenScreen = null;
if (shot) {
  const staged = stageShot(shot, seed);
  world = staged.world;
  frozenScreen = staged.screen;
  world.best = readBest();
} else {
  world = freshWorld();
  world.best = readBest();
}

let last = performance.now();
let debt = 0;

function announce() {
  const phase = world.phase;
  const text = phase === 'title'
    ? 'Emberwild. Press Enter to begin.'
    : phase === 'over'
      ? `Game over. ${world.overCause}`
      : phase === 'win'
        ? 'You survived Emberwild.'
        : `Day ${world.day}. Health ${Math.ceil(world.vitals.health)}, hunger ${Math.ceil(world.vitals.hunger)}.`;
  if (status.textContent !== text) status.textContent = text;
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (frozenScreen !== null) {
    drawFrame(ctx, world, frozenScreen);
    return;
  }

  if (world.phase === 'title' || world.phase === 'over' || world.phase === 'win') {
    const start = controls.tapped('Enter') || controls.tapped('Space') || controls.mouseAt().clicked;
    if (start) {
      audio.unlock();
      world = newRun(readBest());
    }
  } else if (world.phase === 'pause') {
    if (controls.tapped('KeyP') || controls.tapped('Escape')) world.phase = 'play';
  } else if (world.phase === 'play') {
    if (controls.tapped('KeyP') || controls.tapped('Escape')) {
      world.phase = 'pause';
    } else {
      debt += dt;
      let guard = 0;
      while (debt >= STEP && guard < 8) {
        stepGame(world, STEP, controls, audio, null);
        debt -= STEP;
        guard += 1;
        if (world.phase !== 'play') { debt = 0; break; }
      }
      if (guard >= 8) debt = 0;
      if (world.phase === 'over' || world.phase === 'win') {
        saveBest(world.nightsSurvived);
        if (world.phase === 'over') audio.lose();
      }
    }
  }
  controls.clearEdges();
  drawFrame(ctx, world, null);
  announce();
}

requestAnimationFrame(frame);
