// Emberwild — tiny synthesized sounds, no audio files.
// Everything is an oscillator + gain envelope through one AudioContext that
// only starts after the first user gesture, so the page stays silent until
// the player presses a key or clicks.
export function makeAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        ctx = new AudioContext();
      } catch {
        ctx = false;
      }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx || null;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    amp.gain.setValueAtTime(gain, ac.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(amp).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    chop() { tone(150, 0.09, 'square', 0.10, 70); },
    pickup() { tone(660, 0.10, 'sine', 0.10, 990); },
    craft() { tone(392, 0.12, 'triangle', 0.12, 523); tone(523, 0.16, 'triangle', 0.10, 784); },
    eat() { tone(520, 0.08, 'sine', 0.09, 700); tone(760, 0.10, 'sine', 0.08, 900); },
    hurt() { tone(190, 0.22, 'sawtooth', 0.14, 60); },
    wolfDie() { tone(320, 0.25, 'sawtooth', 0.10, 50); },
    wolfHowl() { tone(520, 0.9, 'sine', 0.045, 780); },
    dawn() { tone(262, 0.35, 'triangle', 0.09, 392); tone(392, 0.4, 'triangle', 0.09, 523); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.11), i * 140)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.10), i * 160)); },
  };
}
