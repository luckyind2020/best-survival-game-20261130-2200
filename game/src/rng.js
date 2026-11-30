// Emberwild — deterministic randomness.
// A splitmix32 generator: one 32-bit state, a fixed stream of uniform
// numbers per seed, so a screenshot scene replays exactly the same world.
export function makeRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return function next() {
    state = (state + 0x9e3779b9) >>> 0;
    let z = state;
    z = Math.imul(z ^ (z >>> 16), 0x21f0aaad);
    z = Math.imul(z ^ (z >>> 15), 0x735a2d97);
    z = (z ^ (z >>> 15)) >>> 0;
    return z / 4294967296;
  };
}

// Integer in [low, high] from a stream.
export function pickInt(rng, low, high) {
  return low + Math.floor(rng() * (high - low + 1));
}

// One element of an array, uniformly.
export function pickOne(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// A gaussian-ish nudge in [-1, 1] for natural placement jitter.
export function wobble(rng) {
  return (rng() + rng() + rng()) / 1.5 - 1;
}
