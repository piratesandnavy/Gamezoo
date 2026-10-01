/**
 * Shared Game Sound Engine — Web Audio API synthesized sounds
 * 
 * Reusable sound palette for all games. Zero external assets.
 * Lazy AudioContext creation, auto-cleanup.
 */

let _ctx: AudioContext | null = null;
let _masterGain: GainNode | null = null;
let _muted = false;

function vibrate(pattern: number | number[]) {
  navigator?.vibrate?.(pattern);
}

function ctx(): AudioContext {
  if (!_ctx || _ctx.state === "closed") {
    _ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    _masterGain = _ctx.createGain();
    _masterGain.connect(_ctx.destination);
  }
  if (_ctx.state === "suspended") _ctx.resume();
  return _ctx;
}

function master(): GainNode {
  ctx(); // ensure init
  return _masterGain!;
}

export function setMuted(m: boolean) { _muted = m; }
export function isMuted() { return _muted; }

/** Create oscillator → gain → master chain, auto-stop */
function osc(
  type: OscillatorType,
  freq: number,
  vol: number,
  duration: number,
  startTime: number,
  freqEnd?: number,
  freqRampTime?: number,
): OscillatorNode {
  if (_muted) return {} as OscillatorNode;
  const c = ctx();
  const o = c.createOscillator();
  const g = c.createGain();
  o.connect(g);
  g.connect(master());
  o.type = type;
  o.frequency.setValueAtTime(freq, startTime);
  if (freqEnd !== undefined) {
    o.frequency.exponentialRampToValueAtTime(freqEnd, startTime + (freqRampTime ?? duration));
  }
  g.gain.setValueAtTime(vol, startTime);
  g.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
  o.start(startTime);
  o.stop(startTime + duration);
  return o;
}

// ═══════════════════════════════════════════════════════════════
//  UNIVERSAL SOUNDS
// ═══════════════════════════════════════════════════════════════

/** Soft tactile click — piece placed, tile moved */
export function playMove() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("sine", 600, 0.12, 0.08, t, 420, 0.06);
}

/** Piece selected / picked up — light ascending tap */
export function playSelect() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("sine", 440, 0.08, 0.06, t, 660, 0.05);
}

/** Satisfying capture / clear — ascending two-note chime */
export function playCapture() {
  vibrate(40);
  if (_muted) return;
  const t = ctx().currentTime;
  osc("sine", 523, 0.15, 0.15, t);
  osc("sine", 784, 0.15, 0.18, t + 0.08);
}

/** Score earned — bright ding */
export function playScore(shake = true) {
  vibrate(30);
  if (shake) window.dispatchEvent(new CustomEvent("game-shake", { detail: "light" }));
  if (_muted) return;
  const t = ctx().currentTime;
  osc("sine", 988, 0.12, 0.12, t, 1319, 0.06);
}

/** Wrong move / invalid — gentle low buzz */
export function playInvalid() {
  vibrate([30, 20, 30]);
  if (_muted) return;
  const t = ctx().currentTime;
  osc("square", 200, 0.06, 0.12, t, 150, 0.1);
}

/** Level up / milestone — triumphant ascending arpeggio */
export function playLevelUp() {
  vibrate([30, 30, 30, 30, 60]);
  if (_muted) return;
  const t = ctx().currentTime;
  [523, 659, 784, 1047].forEach((f, i) => {
    osc("sine", f, 0.14, 0.2, t + i * 0.1);
  });
}

/** Game over (loss) — descending minor melody */
export function playGameOver() {
  vibrate([100, 50, 200]);
  window.dispatchEvent(new CustomEvent("game-shake", { detail: "heavy" }));
  if (_muted) return;
  const t = ctx().currentTime;
  [440, 392, 349, 262].forEach((f, i) => {
    osc("triangle", f, 0.12, 0.25, t + i * 0.18);
  });
}

/** Victory — full major chord bloom with shimmer */
export function playVictory() {
  vibrate([50, 50, 50, 50, 100]);
  if (_muted) return;
  const t = ctx().currentTime;
  // Rising arpeggio
  [523, 659, 784, 1047].forEach((f, i) => {
    osc("sine", f, 0.16, 0.35, t + i * 0.12);
  });
  // Shimmer chord at the top
  [1047, 1319, 1568].forEach((f, i) => {
    osc("triangle", f, 0.08, 0.5, t + 0.48 + i * 0.02);
  });
}

/** Card flip — quick bright flick */
export function playFlip() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("triangle", 800, 0.08, 0.05, t, 1200, 0.04);
}

/** Shuffle / deal — rapid flutter */
export function playShuffle() {
  if (_muted) return;
  const t = ctx().currentTime;
  for (let i = 0; i < 6; i++) {
    osc("triangle", 300 + Math.random() * 400, 0.05, 0.04, t + i * 0.035);
  }
}

/** Foundation / stack complete — warm double chime */
export function playFoundation() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("sine", 523, 0.14, 0.12, t);
  osc("sine", 784, 0.14, 0.15, t + 0.1);
}

/** Dice roll — rattle then settle */
export function playDiceRoll() {
  if (_muted) return;
  const t = ctx().currentTime;
  for (let i = 0; i < 8; i++) {
    osc("square", 200 + Math.random() * 600, 0.04, 0.03, t + i * 0.04);
  }
  // Settle tone
  osc("sine", 440, 0.1, 0.12, t + 0.35);
}

/** Match found — sparkle pair */
export function playMatch() {
  vibrate([20, 30, 20]);
  if (_muted) return;
  const t = ctx().currentTime;
  osc("sine", 659, 0.12, 0.1, t);
  osc("sine", 988, 0.12, 0.15, t + 0.06);
  osc("triangle", 1319, 0.06, 0.2, t + 0.12);
}

/** Mismatch — soft descending pair */
export function playMismatch() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("sine", 440, 0.06, 0.15, t, 330, 0.12);
}

/** Whoosh — movement sweep */
export function playWhoosh() {
  if (_muted) return;
  const c = ctx();
  const t = c.currentTime;
  // White noise burst shaped as a whoosh
  const len = c.sampleRate * 0.15;
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const env = Math.sin((i / len) * Math.PI);
    d[i] = (Math.random() * 2 - 1) * env;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const g = c.createGain();
  g.gain.setValueAtTime(0.06, t);
  src.connect(g);
  g.connect(master());
  src.start(t);
  src.stop(t + 0.15);
}

/** Tick — countdown pressure */
export function playTick() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("sine", 880, 0.06, 0.03, t);
}

/** Drop / land — low thud */
export function playDrop() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("sine", 180, 0.15, 0.12, t, 60, 0.1);
}

/** Promotion / upgrade — majestic rising tone */
export function playPromotion() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("sine", 440, 0.12, 0.15, t, 880, 0.12);
  osc("triangle", 660, 0.08, 0.2, t + 0.08, 1320, 0.15);
}

/** Check / warning — alert double tap */
export function playCheck() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("square", 600, 0.08, 0.06, t);
  osc("square", 600, 0.08, 0.06, t + 0.1);
}

/** Button / UI click — barely-there tap */
export function playUIClick() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("sine", 1000, 0.04, 0.03, t, 800, 0.02);
}

// ═══════════════════════════════════════════════════════════════
//  ARCADE-SPECIFIC SOUNDS
// ═══════════════════════════════════════════════════════════════

/** Laser / shoot — 8-bit pew */
export function playShoot() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("square", 900, 0.1, 0.1, t, 300, 0.08);
}

/** Eat / chomp — quick ascending gulp */
export function playEat() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("sine", 500, 0.12, 0.07, t, 800, 0.05);
}

/** Hop / jump — bouncy sine rise */
export function playJump() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("sine", 280, 0.1, 0.14, t, 560, 0.1);
}

/** Hit / damage taken — distorted low buzz */
export function playHit() {
  vibrate(60);
  window.dispatchEvent(new CustomEvent("game-shake", { detail: "medium" }));
  if (_muted) return;
  const t = ctx().currentTime;
  osc("sawtooth", 300, 0.14, 0.2, t, 80, 0.18);
}

/** Stomp / squash enemy — punch down */
export function playStomp() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("square", 250, 0.15, 0.1, t, 100, 0.08);
}

/** Coin / pickup — bright two-tone ding */
export function playCoin() {
  vibrate(20);
  if (_muted) return;
  const t = ctx().currentTime;
  osc("sine", 988, 0.14, 0.08, t);
  osc("sine", 1319, 0.14, 0.12, t + 0.06);
}

/** Paddle bounce — short bright tap */
export function playBounce() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("triangle", 700, 0.1, 0.06, t, 900, 0.04);
}

/** Brick break — crunchy pop */
export function playBreak() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("square", 400, 0.1, 0.05, t, 200, 0.04);
  osc("triangle", 800, 0.06, 0.08, t + 0.02);
}

/** Ball lost / life lost — descending wah */
export function playLoseLife() {
  vibrate(80);
  window.dispatchEvent(new CustomEvent("game-shake", { detail: "medium" }));
  if (_muted) return;
  const t = ctx().currentTime;
  osc("sine", 500, 0.12, 0.35, t, 100, 0.3);
}

/** Bumper hit (pinball) — springy boing */
export function playBumper() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("sine", 600, 0.14, 0.1, t, 1200, 0.06);
  osc("triangle", 1200, 0.06, 0.08, t + 0.04);
}

/** Flipper — mechanical snap */
export function playFlipper() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("square", 500, 0.08, 0.04, t, 800, 0.03);
}

/** Dig — earthy crunch */
export function playDig() {
  if (_muted) return;
  const c = ctx();
  const t = c.currentTime;
  const len = c.sampleRate * 0.06;
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
  const src = c.createBufferSource();
  src.buffer = buf;
  const g = c.createGain();
  g.gain.setValueAtTime(0.08, t);
  src.connect(g);
  g.connect(master());
  src.start(t);
  src.stop(t + 0.06);
  osc("sine", 250, 0.06, 0.08, t, 150, 0.06);
}

/** Splash — water death */
export function playSplash() {
  if (_muted) return;
  const c = ctx();
  const t = c.currentTime;
  const len = c.sampleRate * 0.2;
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) * 0.8;
  const src = c.createBufferSource();
  src.buffer = buf;
  const g = c.createGain();
  g.gain.setValueAtTime(0.1, t);
  src.connect(g);
  g.connect(master());
  src.start(t);
  src.stop(t + 0.2);
}

/** Explosion — reuse the explosion sound pattern */
export { playExplosionSound as playExplosion } from "./explosionSound";

// ═══════════════════════════════════════════════════════════════
//  SNAKE-SPECIFIC SOUNDS
// ═══════════════════════════════════════════════════════════════

/** Pitched eat — pentatonic scale ascending with snake length */
export function playSnakeEat(length: number) {
  vibrate(25);
  window.dispatchEvent(new CustomEvent("game-shake", { detail: "light" }));
  if (_muted) return;
  // Pentatonic scale: C4, D4, E4, G4, A4, C5, D5, E5...
  const scale = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880, 1047];
  const idx = Math.min(length - 1, scale.length - 1);
  const freq = scale[idx];
  const t = ctx().currentTime;
  osc("sine", freq, 0.14, 0.1, t, freq * 1.5, 0.08);
  osc("triangle", freq * 2, 0.06, 0.12, t + 0.04);
}

/** Subtle directional tick on turn */
export function playSnakeTurn() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("sine", 700, 0.04, 0.03, t, 500, 0.025);
}

/** Low danger heartbeat pulse — plays when board is filling up */
export function playDangerPulse() {
  vibrate([40, 80, 40]);
  if (_muted) return;
  const t = ctx().currentTime;
  osc("sine", 60, 0.12, 0.15, t, 40, 0.12);
  osc("sine", 60, 0.08, 0.12, t + 0.25);
}

/** Power-up collect — bright ascending sparkle */
export function playPowerUp() {
  vibrate([15, 15, 30]);
  if (_muted) return;
  const t = ctx().currentTime;
  [880, 1109, 1319, 1760].forEach((f, i) => {
    osc("sine", f, 0.1, 0.12, t + i * 0.06);
  });
}

/** Combo ding — escalating pitch based on combo count */
export function playCombo(combo: number) {
  vibrate(15);
  if (_muted) return;
  const t = ctx().currentTime;
  const base = 600 + combo * 80;
  osc("sine", base, 0.1, 0.08, t);
  osc("triangle", base * 1.5, 0.06, 0.1, t + 0.03);
}

/** Reveal drumroll — suspenseful rising rumble for collectible reveals */
export function playRevealDrumroll() {
  if (_muted) return;
  const t = ctx().currentTime;
  // Low rumbling rolls building in pitch and intensity
  for (let i = 0; i < 12; i++) {
    const progress = i / 11;
    const freq = 80 + progress * 200;
    const vol = 0.04 + progress * 0.08;
    const dur = 0.1 - progress * 0.03;
    osc("triangle", freq, vol, dur, t + i * 0.09);
    osc("square", freq * 0.5, vol * 0.3, dur, t + i * 0.09 + 0.02);
  }
  // Final rising sweep
  osc("sine", 200, 0.1, 0.3, t + 1.0, 800, 0.25);
}

// ═══════════════════════════════════════════════════════════════
//  HOME PET — HEALING COMPANION SOUNDS
// ═══════════════════════════════════════════════════════════════

/** Soft ascending chime — three warm notes, pet arrival / naming */
export function playPetChime() {
  if (_muted) return;
  const t = ctx().currentTime;
  // Three ascending warm sine notes
  osc("sine", 392, 0.08, 0.6, t);        // G4
  osc("sine", 494, 0.07, 0.5, t + 0.25); // B4
  osc("sine", 587, 0.06, 0.7, t + 0.5);  // D5
  // Subtle triangle undertone
  osc("triangle", 196, 0.03, 1.2, t);
}

/** Soft bloop — feeding sound, warm resonance */
export function playPetFeed() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("sine", 330, 0.1, 0.25, t, 220, 0.2);
  osc("triangle", 440, 0.04, 0.3, t + 0.05);
}

/** Bubble pop sequence — bathing */
export function playPetBathe() {
  if (_muted) return;
  const t = ctx().currentTime;
  for (let i = 0; i < 3; i++) {
    osc("sine", 800 + i * 100, 0.05, 0.12, t + i * 0.2, 400, 0.1);
  }
}

/** Light wooden xylophone — play interaction */
export function playPetPlay() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("triangle", 523, 0.08, 0.15, t);
  osc("triangle", 659, 0.06, 0.12, t + 0.1);
}

/** Sustained singing bowl — rest interaction */
export function playPetRest() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("sine", 262, 0.06, 2.5, t);
  osc("sine", 524, 0.02, 2.0, t + 0.1);
}

// ═══════════════════════════════════════════════════════════════
//  PET SOUNDS
// ═══════════════════════════════════════════════════════════════

/** Cute two-blip chirp — pet poked */
export function playPetChirp() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("triangle", 900, 0.09, 0.07, t, 1500, 0.06);
  osc("triangle", 1100, 0.08, 0.08, t + 0.09, 1800, 0.07);
}

/** Low rumbling purr — pet petted */
export function playPetPurr() {
  if (_muted) return;
  const t = ctx().currentTime;
  for (let i = 0; i < 6; i++) osc("sawtooth", 70 + (i % 2) * 8, 0.05, 0.09, t + i * 0.08);
}

/** Crunchy munch ×3 — pet fed */
export function playPetMunch() {
  if (_muted) return;
  const t = ctx().currentTime;
  for (let i = 0; i < 3; i++) osc("square", 220 - i * 20, 0.06, 0.05, t + i * 0.13, 120, 0.04);
}

/** Soft splash — pet washed */
export function playPetSplash() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("sine", 1200, 0.07, 0.25, t, 300, 0.22);
}

/** Descending sleepy yawn — pet rests */
export function playPetYawn() {
  if (_muted) return;
  const t = ctx().currentTime;
  osc("sine", 500, 0.08, 0.5, t, 200, 0.45);
}
