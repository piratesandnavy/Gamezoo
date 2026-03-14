import { useRef, useEffect } from "react";

export type AnimalState = "idle" | "eating" | "sleeping" | "washing" | "playing" | "dying";

export type AccessoryType = "top_hat" | "party_hat" | "crown" | "bow" | "sunglasses" | "wizard_hat" | "flower_crown" | "pirate_hat" | "halo" | "monocle" | null;

export type AnimalMood = "happy" | "sad" | "neutral";

export type EvolutionStage = 0 | 1 | 2;

interface Props {
  animalId: string;
  state: AnimalState;
  danger: boolean;
  accessory?: AccessoryType;
  mood?: AnimalMood;
  evolutionStage?: EvolutionStage;
  className?: string;
}

/* ── Per-animal visual definition ── */
interface AnimalVisual {
  bodyColor: string;
  bodyColor2?: string;    // belly / accent
  earColor?: string;
  eyeColor?: string;
  drawBody: (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, t: number) => void;
  drawFace: (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, t: number, state: AnimalState) => void;
  drawExtras: (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, t: number, state: AnimalState) => void;
}

/* ── Module-level mood for drawEyes/drawMouth without changing all VISUALS signatures ── */
let currentMood: AnimalMood = "neutral";

/* ── Helpers ── */
function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawEyes(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, t: number, state: AnimalState, color = "#222", mood: AnimalMood = currentMood) {
  const eyeSpacing = r * 0.28;
  const eyeY = cy - r * 0.1;
  const eyeR = r * 0.08;
  const blinkCycle = Math.sin(t * 0.8);
  const blink = state === "sleeping" || blinkCycle > 0.95;

  ctx.fillStyle = color;
  if (blink) {
    // Closed eyes - cute arcs
    ctx.lineWidth = r * 0.04;
    ctx.strokeStyle = color;
    for (const dx of [-eyeSpacing, eyeSpacing]) {
      ctx.beginPath();
      if (mood === "happy") {
        // Happy closed eyes curve upward (upside-down U)
        ctx.arc(cx + dx, eyeY + eyeR * 0.3, eyeR, Math.PI + 0.2, -0.2);
      } else {
        ctx.arc(cx + dx, eyeY, eyeR, 0.2, Math.PI - 0.2);
      }
      ctx.stroke();
    }
  } else if (mood === "sad") {
    // Sad eyes: slightly droopy with eyebrow lines
    for (const dx of [-eyeSpacing, eyeSpacing]) {
      circle(ctx, cx + dx, eyeY + eyeR * 0.2, eyeR * 0.9);
      ctx.fillStyle = "#fff";
      circle(ctx, cx + dx + eyeR * 0.2, eyeY, eyeR * 0.3);
      ctx.fillStyle = color;
      // Sad eyebrow
      ctx.strokeStyle = color;
      ctx.lineWidth = r * 0.03;
      ctx.beginPath();
      const browDir = dx < 0 ? 1 : -1;
      ctx.moveTo(cx + dx - eyeR * 1.2, eyeY - eyeR * 1.2 + browDir * eyeR * 0.4);
      ctx.lineTo(cx + dx + eyeR * 1.2, eyeY - eyeR * 1.2 - browDir * eyeR * 0.4);
      ctx.stroke();
    }
  } else if (mood === "happy") {
    // Happy eyes: slightly larger, sparkly
    for (const dx of [-eyeSpacing, eyeSpacing]) {
      circle(ctx, cx + dx, eyeY, eyeR * 1.1);
      ctx.fillStyle = "#fff";
      circle(ctx, cx + dx + eyeR * 0.3, eyeY - eyeR * 0.3, eyeR * 0.4);
      // Extra sparkle
      circle(ctx, cx + dx - eyeR * 0.2, eyeY + eyeR * 0.15, eyeR * 0.15);
      ctx.fillStyle = color;
    }
  } else {
    // Neutral open eyes
    for (const dx of [-eyeSpacing, eyeSpacing]) {
      circle(ctx, cx + dx, eyeY, eyeR);
      ctx.fillStyle = "#fff";
      circle(ctx, cx + dx + eyeR * 0.3, eyeY - eyeR * 0.3, eyeR * 0.35);
      ctx.fillStyle = color;
    }
  }
}

function drawMouth(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, state: AnimalState, t: number, mood: AnimalMood = currentMood) {
  const mouthY = cy + r * 0.2;
  ctx.strokeStyle = "#333";
  ctx.lineWidth = r * 0.03;
  ctx.lineCap = "round";

  if (state === "eating") {
    // Open mouth animation
    const open = Math.abs(Math.sin(t * 6)) * r * 0.12;
    ctx.fillStyle = "#c44";
    ctx.beginPath();
    ctx.ellipse(cx, mouthY + open * 0.3, r * 0.1, open + r * 0.02, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (mood === "happy") {
    // Big smile with open mouth
    ctx.fillStyle = "#c44";
    ctx.beginPath();
    ctx.arc(cx, mouthY - r * 0.03, r * 0.12, 0.1, Math.PI - 0.1);
    ctx.fill();
    // Smile outline
    ctx.beginPath();
    ctx.arc(cx, mouthY - r * 0.03, r * 0.12, 0.1, Math.PI - 0.1);
    ctx.stroke();
  } else if (mood === "sad") {
    // Frown - inverted smile
    ctx.beginPath();
    ctx.arc(cx, mouthY + r * 0.1, r * 0.1, Math.PI + 0.3, -0.3);
    ctx.stroke();
  } else {
    // Neutral smile
    ctx.beginPath();
    ctx.arc(cx, mouthY - r * 0.05, r * 0.1, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
}

function drawCheeks(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.fillStyle = "rgba(255, 150, 150, 0.35)";
  ellipse(ctx, cx - r * 0.38, cy + r * 0.08, r * 0.1, r * 0.07);
  ellipse(ctx, cx + r * 0.38, cy + r * 0.08, r * 0.1, r * 0.07);
}

/* ── Helpers for upgraded visuals ── */
function gradientFill(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, inner: string, outer: string) {
  const g = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.2, r * 0.1, cx, cy, r);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
}

function drawLeg(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, pawR: number, color: string, pawColor: string, t: number, phase: number) {
  const sway = Math.sin(t * 2 + phase) * len * 0.06;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x - pawR * 0.8 + sway, y, pawR * 1.6, len, pawR * 0.5);
  ctx.fill();
  // Paw
  ctx.fillStyle = pawColor;
  ellipse(ctx, x + sway, y + len, pawR, pawR * 0.6);
}

function drawSnout(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, color: string, noseColor: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(cx, cy, w, h, 0, 0, Math.PI * 2);
  ctx.fill();
  // Nose on top
  ctx.fillStyle = noseColor;
  ellipse(ctx, cx, cy - h * 0.3, w * 0.45, h * 0.35);
}

function highlight(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.beginPath();
  ctx.arc(cx - r * 0.2, cy - r * 0.3, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
}

/* ── Idle animation timing helper ──
 * Returns 0→1 progress through a time window, or -1 if outside the window.
 * cycleSec = total cycle length, windowSec = active animation duration,
 * offset = phase offset so different animals don't sync up.
 */
function idlePhase(t: number, cycleSec: number, windowSec: number, offset = 0): number {
  const cycle = ((t + offset) % cycleSec);
  return cycle < windowSec ? cycle / windowSec : -1;
}

/* Which of N idle animations is active? Returns {index, progress} or null */
function activeIdle(t: number, count: number, cycleSec: number, windowSec: number, offset = 0): { index: number; progress: number } | null {
  const totalCycle = cycleSec * count;
  const cycle = ((t + offset) % totalCycle);
  const index = Math.floor(cycle / cycleSec);
  const within = cycle - index * cycleSec;
  if (within < windowSec) return { index, progress: within / windowSec };
  return null;
}

/* ── Animal definitions ── */
const VISUALS: Record<string, AnimalVisual> = {
  dog: {
    bodyColor: "#c4884d", bodyColor2: "#e8c88a",
    drawBody(ctx, cx, cy, r, t) {
      // Back legs (behind body)
      drawLeg(ctx, cx - r * 0.35, cy + r * 0.3, r * 0.5, r * 0.14, "#a06830", "#8a5828", t, Math.PI);
      drawLeg(ctx, cx + r * 0.35, cy + r * 0.3, r * 0.5, r * 0.14, "#a06830", "#8a5828", t, 0);
      // Torso
      gradientFill(ctx, cx, cy, r, "#d4984d", "#a06830");
      ellipse(ctx, cx, cy, r * 0.85, r * 0.7);
      // Haunches
      ctx.fillStyle = "#c4884d";
      ellipse(ctx, cx - r * 0.45, cy + r * 0.15, r * 0.35, r * 0.4);
      ellipse(ctx, cx + r * 0.45, cy + r * 0.15, r * 0.35, r * 0.4);
      // Belly
      gradientFill(ctx, cx, cy + r * 0.15, r * 0.5, "#f0d8a0", "#e8c88a");
      ellipse(ctx, cx, cy + r * 0.2, r * 0.5, r * 0.4);
      // Front legs
      drawLeg(ctx, cx - r * 0.28, cy + r * 0.35, r * 0.45, r * 0.12, "#c4884d", "#a06830", t, 0);
      drawLeg(ctx, cx + r * 0.28, cy + r * 0.35, r * 0.45, r * 0.12, "#c4884d", "#a06830", t, Math.PI);
      // Head
      gradientFill(ctx, cx, cy - r * 0.35, r * 0.45, "#d4984d", "#b07838");
      ellipse(ctx, cx, cy - r * 0.3, r * 0.48, r * 0.42);
      highlight(ctx, cx, cy - r * 0.35, r * 0.35);
    },
    drawFace(ctx, cx, cy, r, t, state) {
      const headCy = cy - r * 0.3;
      // Snout
      drawSnout(ctx, cx, headCy + r * 0.15, r * 0.2, r * 0.15, "#e8c88a", "#333");
      drawEyes(ctx, cx, headCy, r * 0.8, t, state);
      drawMouth(ctx, cx, headCy + r * 0.05, r * 0.7, state, t);
      drawCheeks(ctx, cx, headCy, r * 0.8);
      // Tongue when happy/eating
      if (state === "eating" || currentMood === "happy") {
        const tongueWag = Math.sin(t * 4) * r * 0.02;
        ctx.fillStyle = "#e55";
        ctx.beginPath();
        ctx.ellipse(cx + r * 0.05 + tongueWag, headCy + r * 0.25, r * 0.05, r * 0.1, 0.15, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    drawExtras(ctx, cx, cy, r, t, state) {
      const headCy = cy - r * 0.3;
      // Floppy ears with gradient
      const idle = activeIdle(t, 3, 7, 2, 0);
      let earWag = Math.sin(t * 2) * 0.12;
      // Idle 0: Head tilt + ear perk
      let headTilt = 0;
      if (idle && idle.index === 0) {
        headTilt = Math.sin(idle.progress * Math.PI) * 0.2;
        earWag = -0.3 + Math.sin(idle.progress * Math.PI * 2) * 0.15;
      }
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(cx + side * r * 0.4, headCy - r * 0.25);
        const earExtra = (idle && idle.index === 0 && side === 1) ? -0.35 * Math.sin(idle.progress * Math.PI) : 0;
        ctx.rotate(side * (0.5 + earWag) + earExtra);
        gradientFill(ctx, 0, 0, r * 0.3, "#b07838", "#8a5828");
        ellipse(ctx, 0, r * 0.1, r * 0.15, r * 0.32);
        ctx.fillStyle = "#d4a870";
        ellipse(ctx, 0, r * 0.12, r * 0.08, r * 0.2);
        ctx.restore();
      }
      // Idle 1: Scratches ear with hind leg
      if (idle && idle.index === 1) {
        const p = idle.progress;
        const scratchX = cx + r * 0.45;
        const scratchY = headCy + Math.sin(p * Math.PI * 6) * r * 0.06;
        ctx.fillStyle = "#a06830";
        ctx.beginPath();
        ctx.roundRect(scratchX - r * 0.06, scratchY - r * 0.1, r * 0.12, r * 0.35, r * 0.04);
        ctx.fill();
        ctx.fillStyle = "#8a5828";
        ellipse(ctx, scratchX, scratchY - r * 0.1, r * 0.08, r * 0.05);
      }
      // Wagging tail with fur detail
      ctx.strokeStyle = "#b07838";
      ctx.lineWidth = r * 0.1;
      ctx.lineCap = "round";
      // Idle 2: Panting — faster tail wag
      const wagSpeed = (idle && idle.index === 2) ? 12 : 6;
      const tailWag = Math.sin(t * wagSpeed) * 0.5;
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.6, cy + r * 0.05);
      ctx.quadraticCurveTo(cx + r * 1.0 + tailWag * r * 0.2, cy - r * 0.3, cx + r * 0.85, cy - r * 0.55);
      ctx.stroke();
      ctx.fillStyle = "#e8c88a";
      circle(ctx, cx + r * 0.85, cy - r * 0.55, r * 0.06);
      // Idle 2: Panting tongue bounce
      if (idle && idle.index === 2) {
        const bounce = Math.abs(Math.sin(idle.progress * Math.PI * 8));
        ctx.fillStyle = "#e55";
        ctx.beginPath();
        ctx.ellipse(cx + r * 0.05, headCy + r * 0.28 + bounce * r * 0.06, r * 0.06, r * 0.12 + bounce * r * 0.04, 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  },
  cat: {
    bodyColor: "#777", bodyColor2: "#bbb",
    drawBody(ctx, cx, cy, r, t) {
      // Back legs
      drawLeg(ctx, cx - r * 0.32, cy + r * 0.3, r * 0.45, r * 0.1, "#666", "#555", t, Math.PI);
      drawLeg(ctx, cx + r * 0.32, cy + r * 0.3, r * 0.45, r * 0.1, "#666", "#555", t, 0);
      // Sleek elongated body
      gradientFill(ctx, cx, cy, r, "#999", "#666");
      ellipse(ctx, cx, cy, r * 0.75, r * 0.65);
      // Belly
      gradientFill(ctx, cx, cy + r * 0.1, r * 0.4, "#ddd", "#bbb");
      ellipse(ctx, cx, cy + r * 0.15, r * 0.45, r * 0.35);
      // Front legs (slender)
      drawLeg(ctx, cx - r * 0.22, cy + r * 0.3, r * 0.42, r * 0.09, "#888", "#666", t, 0);
      drawLeg(ctx, cx + r * 0.22, cy + r * 0.3, r * 0.42, r * 0.09, "#888", "#666", t, Math.PI);
      // Head (slightly smaller, rounder)
      gradientFill(ctx, cx, cy - r * 0.35, r * 0.4, "#999", "#777");
      ellipse(ctx, cx, cy - r * 0.32, r * 0.42, r * 0.38);
      highlight(ctx, cx, cy - r * 0.38, r * 0.28);
    },
    drawFace(ctx, cx, cy, r, t, state) {
      const headCy = cy - r * 0.32;
      // Cat eyes (vertical slits) - almond shaped
      const blinkCycle = Math.sin(t * 0.8);
      const blink = state === "sleeping" || blinkCycle > 0.95;
      const eyeSpacing = r * 0.2;
      const eyeY = headCy - r * 0.05;
      if (blink) {
        ctx.strokeStyle = "#2a2";
        ctx.lineWidth = r * 0.035;
        for (const dx of [-eyeSpacing, eyeSpacing]) {
          ctx.beginPath();
          ctx.arc(cx + dx, eyeY, r * 0.07, 0.2, Math.PI - 0.2);
          ctx.stroke();
        }
      } else {
        for (const dx of [-eyeSpacing, eyeSpacing]) {
          // Almond eye shape
          ctx.fillStyle = "#4a4";
          ctx.beginPath();
          ctx.ellipse(cx + dx, eyeY, r * 0.09, r * 0.08, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#111";
          ctx.beginPath();
          ctx.ellipse(cx + dx, eyeY, r * 0.025, r * 0.07, 0, 0, Math.PI * 2);
          ctx.fill();
          // Shine
          ctx.fillStyle = "#fff";
          circle(ctx, cx + dx + r * 0.03, eyeY - r * 0.03, r * 0.02);
        }
      }
      // Small pink nose
      ctx.fillStyle = "#d8a";
      ellipse(ctx, cx, headCy + r * 0.05, r * 0.04, r * 0.03);
      drawMouth(ctx, cx, headCy + r * 0.02, r * 0.65, state, t);
      // Whisker pads
      ctx.fillStyle = "rgba(200,200,200,0.4)";
      ellipse(ctx, cx - r * 0.1, headCy + r * 0.08, r * 0.08, r * 0.05);
      ellipse(ctx, cx + r * 0.1, headCy + r * 0.08, r * 0.08, r * 0.05);
      // Whiskers
      ctx.strokeStyle = "#aaa";
      ctx.lineWidth = r * 0.012;
      for (const side of [-1, 1]) {
        for (const angle of [-0.12, 0, 0.12]) {
          ctx.beginPath();
          ctx.moveTo(cx + side * r * 0.12, headCy + r * 0.08);
          ctx.lineTo(cx + side * r * 0.48, headCy + r * 0.08 + angle * r);
          ctx.stroke();
        }
      }
    },
    drawExtras(ctx, cx, cy, r, t) {
      const headCy = cy - r * 0.32;
      const idle = activeIdle(t, 3, 8, 2.2, 1.5);
      // Pointed ears with tufts
      for (const side of [-1, 1]) {
        ctx.fillStyle = "#777";
        ctx.beginPath();
        ctx.moveTo(cx + side * r * 0.2, headCy - r * 0.25);
        ctx.lineTo(cx + side * r * 0.38, headCy - r * 0.65);
        ctx.lineTo(cx + side * r * 0.45, headCy - r * 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#d8a";
        ctx.beginPath();
        ctx.moveTo(cx + side * r * 0.25, headCy - r * 0.28);
        ctx.lineTo(cx + side * r * 0.36, headCy - r * 0.55);
        ctx.lineTo(cx + side * r * 0.4, headCy - r * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#999";
        ctx.lineWidth = r * 0.02;
        ctx.beginPath();
        ctx.moveTo(cx + side * r * 0.38, headCy - r * 0.65);
        ctx.lineTo(cx + side * r * 0.42, headCy - r * 0.72);
        ctx.stroke();
      }
      // Idle 0: Licks paw then wipes face
      if (idle && idle.index === 0) {
        const p = idle.progress;
        const pawX = cx - r * 0.35;
        const pawY = headCy + r * 0.1 - Math.sin(p * Math.PI) * r * 0.35;
        ctx.fillStyle = "#888";
        ellipse(ctx, pawX, pawY, r * 0.08, r * 0.06);
        if (p < 0.4) {
          // Tongue lick on paw
          ctx.fillStyle = "#e88";
          const tongueLen = Math.sin(p / 0.4 * Math.PI) * r * 0.06;
          ellipse(ctx, pawX, pawY - r * 0.05, r * 0.03, tongueLen);
        } else {
          // Wipe face
          const wipeX = cx - r * 0.15 + Math.sin((p - 0.4) / 0.6 * Math.PI * 2) * r * 0.1;
          ctx.fillStyle = "#888";
          ellipse(ctx, wipeX, headCy - r * 0.05, r * 0.08, r * 0.06);
        }
      }
      // Idle 1: Stretch (arches back)
      // Rendered as a subtle body elongation hint via tail position
      // Idle 2: Yawn
      if (idle && idle.index === 2) {
        const p = idle.progress;
        const yawnOpen = Math.sin(p * Math.PI) * r * 0.12;
        ctx.fillStyle = "#c44";
        ellipse(ctx, cx, headCy + r * 0.08, r * 0.1, yawnOpen);
        // Tiny fangs
        if (yawnOpen > r * 0.04) {
          ctx.fillStyle = "#fff";
          circle(ctx, cx - r * 0.04, headCy + r * 0.03, r * 0.015);
          circle(ctx, cx + r * 0.04, headCy + r * 0.03, r * 0.015);
        }
      }
      // Curled S-tail
      ctx.strokeStyle = "#777";
      ctx.lineWidth = r * 0.07;
      ctx.lineCap = "round";
      const tw = Math.sin(t * 1.5) * 0.15;
      // Idle 1: tail curls tighter (stretch)
      const tailCurl = (idle && idle.index === 1) ? 0.3 * Math.sin(idle.progress * Math.PI) : 0;
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.55, cy + r * 0.15);
      ctx.bezierCurveTo(cx + r * 1.0, cy - r * 0.1 + tw * r, cx + r * (0.85 - tailCurl * 0.3), cy - r * (0.5 + tailCurl * 0.2), cx + r * (0.6 - tailCurl * 0.4), cy - r * 0.55);
      ctx.stroke();
      ctx.fillStyle = "#888";
      circle(ctx, cx + r * (0.6 - tailCurl * 0.4), cy - r * 0.55, r * 0.05);
    }
  },
  hamster: {
    bodyColor: "#e8b060", bodyColor2: "#f5deb3",
    drawBody(ctx, cx, cy, r, t) {
      // Stubby body - wider than tall
      gradientFill(ctx, cx, cy, r * 1.1, "#f0c878", "#d49840");
      ellipse(ctx, cx, cy + r * 0.05, r * 1.0, r * 0.78);
      // Belly
      gradientFill(ctx, cx, cy + r * 0.15, r * 0.6, "#fff5e0", "#f5deb3");
      ellipse(ctx, cx, cy + r * 0.18, r * 0.6, r * 0.5);
      // Tiny paws at sides
      ctx.fillStyle = "#e0a848";
      ellipse(ctx, cx - r * 0.65, cy + r * 0.45, r * 0.12, r * 0.1);
      ellipse(ctx, cx + r * 0.65, cy + r * 0.45, r * 0.12, r * 0.1);
      // Tiny feet
      const footSway = Math.sin(t * 2) * r * 0.02;
      ctx.fillStyle = "#d49840";
      ellipse(ctx, cx - r * 0.3 + footSway, cy + r * 0.75, r * 0.12, r * 0.06);
      ellipse(ctx, cx + r * 0.3 - footSway, cy + r * 0.75, r * 0.12, r * 0.06);
      // Head (sits on top of round body)
      gradientFill(ctx, cx, cy - r * 0.35, r * 0.5, "#f0c878", "#d49840");
      ellipse(ctx, cx, cy - r * 0.3, r * 0.5, r * 0.42);
      highlight(ctx, cx, cy - r * 0.38, r * 0.3);
    },
    drawFace(ctx, cx, cy, r, t, state) {
      const headCy = cy - r * 0.3;
      drawEyes(ctx, cx, headCy, r * 0.75, t, state);
      // Tiny pink nose
      ctx.fillStyle = "#e8a";
      ellipse(ctx, cx, headCy + r * 0.05, r * 0.04, r * 0.03);
      drawMouth(ctx, cx, headCy + r * 0.02, r * 0.6, state, t);
      // Puffy cheeks with gradient
      const puff = state === "eating" ? 1.3 : 1.0;
      gradientFill(ctx, cx - r * 0.32, headCy + r * 0.08, r * 0.15, "rgba(255,200,160,0.7)", "rgba(255,170,130,0.5)");
      ellipse(ctx, cx - r * 0.32, headCy + r * 0.08, r * 0.16 * puff, r * 0.13 * puff);
      gradientFill(ctx, cx + r * 0.32, headCy + r * 0.08, r * 0.15, "rgba(255,200,160,0.7)", "rgba(255,170,130,0.5)");
      ellipse(ctx, cx + r * 0.32, headCy + r * 0.08, r * 0.16 * puff, r * 0.13 * puff);
    },
    drawExtras(ctx, cx, cy, r, t) {
      const headCy = cy - r * 0.3;
      const idle = activeIdle(t, 3, 6.5, 1.8, 3.0);
      // Round ears
      for (const side of [-1, 1]) {
        ctx.fillStyle = "#d49840";
        circle(ctx, cx + side * r * 0.42, headCy - r * 0.32, r * 0.16);
        ctx.fillStyle = "#f0c0a0";
        circle(ctx, cx + side * r * 0.42, headCy - r * 0.32, r * 0.09);
      }
      // Nub tail
      ctx.fillStyle = "#d49840";
      circle(ctx, cx + r * 0.7, cy + r * 0.2, r * 0.06);
      // Idle 0: Stuffs cheeks (puff out)
      if (idle && idle.index === 0) {
        const puff = 1.0 + Math.sin(idle.progress * Math.PI) * 0.5;
        gradientFill(ctx, cx - r * 0.35, headCy + r * 0.08, r * 0.2, "rgba(255,200,160,0.8)", "rgba(255,170,130,0.6)");
        ellipse(ctx, cx - r * 0.35, headCy + r * 0.08, r * 0.18 * puff, r * 0.15 * puff);
        gradientFill(ctx, cx + r * 0.35, headCy + r * 0.08, r * 0.2, "rgba(255,200,160,0.8)", "rgba(255,170,130,0.6)");
        ellipse(ctx, cx + r * 0.35, headCy + r * 0.08, r * 0.18 * puff, r * 0.15 * puff);
      }
      // Idle 1: Spin in place (running wheel motion)
      if (idle && idle.index === 1) {
        const spin = idle.progress * Math.PI * 4;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(spin);
        // Motion blur lines
        ctx.strokeStyle = "rgba(200,160,80,0.3)";
        ctx.lineWidth = r * 0.03;
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5);
          ctx.lineTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7);
          ctx.stroke();
        }
        ctx.restore();
      }
      // Idle 2: Face wash with both paws
      if (idle && idle.index === 2) {
        const p = idle.progress;
        const washY = headCy - r * 0.05 + Math.sin(p * Math.PI * 4) * r * 0.04;
        ctx.fillStyle = "#e0a848";
        ellipse(ctx, cx - r * 0.15, washY, r * 0.07, r * 0.05);
        ellipse(ctx, cx + r * 0.15, washY, r * 0.07, r * 0.05);
      }
    }
  },
  rabbit: {
    bodyColor: "#e8e0d8", bodyColor2: "#fff",
    drawBody(ctx, cx, cy, r, t) {
      // Big hind legs
      gradientFill(ctx, cx - r * 0.35, cy + r * 0.15, r * 0.35, "#e0d8d0", "#c8c0b8");
      ellipse(ctx, cx - r * 0.35, cy + r * 0.2, r * 0.3, r * 0.4);
      gradientFill(ctx, cx + r * 0.35, cy + r * 0.15, r * 0.35, "#e0d8d0", "#c8c0b8");
      ellipse(ctx, cx + r * 0.35, cy + r * 0.2, r * 0.3, r * 0.4);
      // Hind feet
      const footBounce = Math.sin(t * 2.5) * r * 0.02;
      ctx.fillStyle = "#d8d0c8";
      ellipse(ctx, cx - r * 0.4, cy + r * 0.65 + footBounce, r * 0.18, r * 0.08);
      ellipse(ctx, cx + r * 0.4, cy + r * 0.65 - footBounce, r * 0.18, r * 0.08);
      // Body
      gradientFill(ctx, cx, cy, r, "#f0e8e0", "#d8d0c8");
      ellipse(ctx, cx, cy, r * 0.65, r * 0.6);
      // White belly
      ctx.fillStyle = "#fff";
      ellipse(ctx, cx, cy + r * 0.12, r * 0.4, r * 0.38);
      // Front paws
      drawLeg(ctx, cx - r * 0.18, cy + r * 0.25, r * 0.3, r * 0.08, "#e0d8d0", "#d0c8c0", t, 0);
      drawLeg(ctx, cx + r * 0.18, cy + r * 0.25, r * 0.3, r * 0.08, "#e0d8d0", "#d0c8c0", t, Math.PI);
      // Head
      gradientFill(ctx, cx, cy - r * 0.35, r * 0.42, "#f0e8e0", "#d8d0c8");
      ellipse(ctx, cx, cy - r * 0.32, r * 0.42, r * 0.38);
      highlight(ctx, cx, cy - r * 0.38, r * 0.28);
    },
    drawFace(ctx, cx, cy, r, t, state) {
      const headCy = cy - r * 0.32;
      drawEyes(ctx, cx, headCy, r * 0.7, t, state, "#633");
      // Y-shaped snout area
      ctx.fillStyle = "#f5ede5";
      ellipse(ctx, cx, headCy + r * 0.08, r * 0.15, r * 0.1);
      // Pink nose
      ctx.fillStyle = "#e8a";
      ellipse(ctx, cx, headCy + r * 0.04, r * 0.05, r * 0.035);
      drawMouth(ctx, cx, headCy + r * 0.03, r * 0.6, state, t);
      drawCheeks(ctx, cx, headCy, r * 0.7);
    },
    drawExtras(ctx, cx, cy, r, t) {
      const headCy = cy - r * 0.32;
      const idle = activeIdle(t, 3, 7, 1.5, 4.5);
      // Long upright ears with pink inner
      let earTwitch = Math.sin(t * 3) * 0.08;
      // Idle 0: Rapid nose twitch burst (ears twitch fast too)
      if (idle && idle.index === 0) {
        earTwitch = Math.sin(idle.progress * Math.PI * 12) * 0.2;
      }
      // Idle 2: Alert ears-up freeze
      if (idle && idle.index === 2) {
        earTwitch = -0.15; // ears straight up
      }
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(cx + side * r * 0.18, headCy - r * 0.3);
        ctx.rotate(side * (0.1 + earTwitch));
        gradientFill(ctx, 0, -r * 0.4, r * 0.12, "#f0e8e0", "#d8d0c8");
        ellipse(ctx, 0, -r * 0.35, r * 0.12, r * 0.42);
        ctx.fillStyle = "#f0b0b0";
        ellipse(ctx, 0, -r * 0.35, r * 0.07, r * 0.32);
        ctx.restore();
      }
      // Idle 0: Nose twitch visual
      if (idle && idle.index === 0) {
        const noseWiggle = Math.sin(idle.progress * Math.PI * 14) * r * 0.015;
        ctx.fillStyle = "#e8a";
        ellipse(ctx, cx + noseWiggle, headCy + r * 0.04, r * 0.06, r * 0.04);
      }
      // Idle 1: Thumps hind foot
      if (idle && idle.index === 1) {
        const thump = Math.abs(Math.sin(idle.progress * Math.PI * 5));
        const footY = cy + r * 0.65 - thump * r * 0.08;
        ctx.fillStyle = "#d8d0c8";
        ellipse(ctx, cx + r * 0.4, footY, r * 0.2, r * 0.1);
        // Impact lines
        if (thump < 0.3) {
          ctx.strokeStyle = "rgba(150,140,130,0.5)";
          ctx.lineWidth = r * 0.015;
          for (let i = -1; i <= 1; i++) {
            ctx.beginPath();
            ctx.moveTo(cx + r * 0.4 + i * r * 0.08, cy + r * 0.72);
            ctx.lineTo(cx + r * 0.4 + i * r * 0.12, cy + r * 0.78);
            ctx.stroke();
          }
        }
      }
      // Cotton ball tail
      ctx.fillStyle = "#fff";
      circle(ctx, cx + r * 0.55, cy + r * 0.25, r * 0.12);
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      circle(ctx, cx + r * 0.58, cy + r * 0.22, r * 0.06);
      circle(ctx, cx + r * 0.52, cy + r * 0.3, r * 0.05);
    }
  },
  frog: {
    bodyColor: "#4a4", bodyColor2: "#8c8",
    drawBody(ctx, cx, cy, r, t) {
      // Wide flat body
      gradientFill(ctx, cx, cy + r * 0.05, r, "#5ca050", "#3a7030");
      ellipse(ctx, cx, cy + r * 0.05, r * 1.05, r * 0.6);
      // Light belly
      gradientFill(ctx, cx, cy + r * 0.15, r * 0.65, "#c0e8a0", "#a0d080");
      ellipse(ctx, cx, cy + r * 0.18, r * 0.65, r * 0.38);
      // Back legs (splayed out)
      const legBounce = Math.sin(t * 2) * r * 0.03;
      for (const side of [-1, 1]) {
        ctx.fillStyle = "#4a8838";
        // Thigh
        ctx.save();
        ctx.translate(cx + side * r * 0.6, cy + r * 0.2);
        ctx.rotate(side * 0.6);
        ellipse(ctx, 0, r * 0.1, r * 0.18, r * 0.3);
        ctx.restore();
        // Webbed foot
        ctx.fillStyle = "#5ca050";
        const footX = cx + side * r * 0.85;
        const footY = cy + r * 0.55 + legBounce * side;
        ellipse(ctx, footX, footY, r * 0.18, r * 0.08);
        // Toe lines
        ctx.strokeStyle = "#3a7030";
        ctx.lineWidth = r * 0.015;
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.moveTo(footX + i * r * 0.06, footY);
          ctx.lineTo(footX + i * r * 0.1, footY + r * 0.06);
          ctx.stroke();
        }
      }
      // Front legs
      for (const side of [-1, 1]) {
        ctx.fillStyle = "#4a8838";
        const armX = cx + side * r * 0.55;
        ellipse(ctx, armX, cy + r * 0.35, r * 0.1, r * 0.2);
        ctx.fillStyle = "#5ca050";
        ellipse(ctx, armX + side * r * 0.05, cy + r * 0.52, r * 0.1, r * 0.06);
      }
      // Head (wide, flat)
      gradientFill(ctx, cx, cy - r * 0.25, r * 0.55, "#5ca050", "#3a7030");
      ellipse(ctx, cx, cy - r * 0.2, r * 0.55, r * 0.35);
    },
    drawFace(ctx, cx, cy, r, t, state) {
      const headCy = cy - r * 0.2;
      // Bulging eye stalks
      const blink = state === "sleeping" || Math.sin(t * 0.8) > 0.95;
      for (const side of [-1, 1]) {
        const ex = cx + side * r * 0.35;
        const ey = headCy - r * 0.3;
        // Eye stalk bump
        gradientFill(ctx, ex, ey, r * 0.18, "#5ca050", "#3a7030");
        circle(ctx, ex, ey, r * 0.18);
        if (blink) {
          ctx.strokeStyle = "#222";
          ctx.lineWidth = r * 0.03;
          ctx.beginPath();
          ctx.arc(ex, ey, r * 0.1, 0.2, Math.PI - 0.2);
          ctx.stroke();
        } else {
          ctx.fillStyle = "#fff";
          circle(ctx, ex, ey, r * 0.13);
          ctx.fillStyle = "#111";
          circle(ctx, ex, ey, r * 0.06);
          ctx.fillStyle = "#fff";
          circle(ctx, ex + r * 0.03, ey - r * 0.03, r * 0.025);
        }
      }
      // Wide grinning mouth
      if (state === "eating") {
        ctx.fillStyle = "#c44";
        ellipse(ctx, cx, headCy + r * 0.12, r * 0.3, Math.abs(Math.sin(t * 6)) * r * 0.12 + r * 0.03);
      } else {
        ctx.strokeStyle = "#2a5020";
        ctx.lineWidth = r * 0.03;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(cx, headCy + r * 0.02, r * 0.35, 0.1, Math.PI - 0.1);
        ctx.stroke();
      }
    },
    drawExtras(ctx, cx, cy, r, t) {
      const headCy = cy - r * 0.2;
      const idle = activeIdle(t, 3, 8, 2.5, 6.0);
      // Idle 0: Tongue shoots out to catch a fly
      if (idle && idle.index === 0) {
        const p = idle.progress;
        // Animated fly (figure-8 path)
        const flyX = cx + Math.sin(p * Math.PI * 3) * r * 0.6;
        const flyY = headCy - r * 0.5 + Math.sin(p * Math.PI * 6) * r * 0.15;
        if (p < 0.7) {
          // Draw fly
          ctx.fillStyle = "#111";
          circle(ctx, flyX, flyY, r * 0.03);
          // Wings
          ctx.fillStyle = "rgba(180,180,200,0.6)";
          ellipse(ctx, flyX - r * 0.03, flyY - r * 0.02, r * 0.03, r * 0.015);
          ellipse(ctx, flyX + r * 0.03, flyY - r * 0.02, r * 0.03, r * 0.015);
        }
        if (p > 0.5 && p < 0.85) {
          // Tongue snaps out
          const tongueP = (p - 0.5) / 0.35;
          const tongueEndX = cx + (flyX - cx) * Math.sin(tongueP * Math.PI);
          const tongueEndY = headCy + r * 0.08 + (flyY - headCy - r * 0.08) * Math.sin(tongueP * Math.PI);
          ctx.strokeStyle = "#e55";
          ctx.lineWidth = r * 0.04;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(cx, headCy + r * 0.08);
          ctx.quadraticCurveTo((cx + tongueEndX) / 2, (headCy + tongueEndY) / 2 - r * 0.1, tongueEndX, tongueEndY);
          ctx.stroke();
          // Tongue tip
          ctx.fillStyle = "#e55";
          circle(ctx, tongueEndX, tongueEndY, r * 0.035);
        }
      }
      // Idle 1: Throat pouch inflates (ribbit)
      if (idle && idle.index === 1) {
        const inflate = Math.sin(idle.progress * Math.PI * 3) * 0.5 + 0.5;
        ctx.fillStyle = "rgba(160,220,140,0.6)";
        ellipse(ctx, cx, headCy + r * 0.22, r * 0.2 * inflate + r * 0.05, r * 0.15 * inflate + r * 0.03);
      }
      // Idle 2: Quick hop in place (handled by extra vertical offset effect via body bounce)
      // We add small dust puffs at the feet
      if (idle && idle.index === 2) {
        const p = idle.progress;
        const dustAlpha = p < 0.3 ? p / 0.3 : Math.max(0, 1 - (p - 0.3) / 0.7);
        ctx.fillStyle = `rgba(180,170,140,${dustAlpha * 0.4})`;
        circle(ctx, cx - r * 0.4, cy + r * 0.6, r * 0.08 + p * r * 0.05);
        circle(ctx, cx + r * 0.4, cy + r * 0.6, r * 0.08 + p * r * 0.05);
      }
    }
  },
  lion: {
    bodyColor: "#d4a030", bodyColor2: "#f0d070",
    drawBody(ctx, cx, cy, r, t) {
      // 1. Back legs (behind everything)
      drawLeg(ctx, cx - r * 0.45, cy + r * 0.45, r * 0.6, r * 0.16, "#c49028", "#a07020", t, Math.PI);
      drawLeg(ctx, cx + r * 0.45, cy + r * 0.45, r * 0.6, r * 0.16, "#c49028", "#a07020", t, 0);
      // 2. Body/torso — big and mighty, lowered below mane
      gradientFill(ctx, cx, cy + r * 0.35, r, "#e0b040", "#c49028");
      ellipse(ctx, cx, cy + r * 0.35, r * 0.8, r * 0.55);
      // 3. Belly on lower torso
      gradientFill(ctx, cx, cy + r * 0.42, r * 0.5, "#f8e080", "#f0d070");
      ellipse(ctx, cx, cy + r * 0.42, r * 0.5, r * 0.35);
      // 4. Front legs from torso
      drawLeg(ctx, cx - r * 0.35, cy + r * 0.5, r * 0.55, r * 0.15, "#d4a030", "#b08020", t, 0);
      drawLeg(ctx, cx + r * 0.35, cy + r * 0.5, r * 0.55, r * 0.15, "#d4a030", "#b08020", t, Math.PI);
      // 5. Mane circles (ring around head area)
      const maneColors = ["#8a5018", "#a06020", "#b87028"];
      for (let layer = 0; layer < 3; layer++) {
        ctx.fillStyle = maneColors[layer];
        const spikes = 16 - layer * 2;
        const maneR = r * (1.05 - layer * 0.1);
        for (let i = 0; i < spikes; i++) {
          const angle = (i / spikes) * Math.PI * 2 + Math.sin(t * 1.5 + layer) * 0.05;
          const sx = cx + Math.cos(angle) * maneR;
          const sy = cy - r * 0.1 + Math.sin(angle) * maneR * 0.95;
          circle(ctx, sx, sy, r * (0.2 - layer * 0.025));
        }
      }
      // 6. Head/face circle — large, fills mane hole
      gradientFill(ctx, cx, cy - r * 0.12, r * 0.62, "#e0b040", "#c49028");
      ellipse(ctx, cx, cy - r * 0.12, r * 0.62, r * 0.55);
      highlight(ctx, cx, cy - r * 0.2, r * 0.42);
    },
    drawFace(ctx, cx, cy, r, t, state) {
      const headCy = cy - r * 0.12;
      drawEyes(ctx, cx, headCy - r * 0.06, r * 0.95, t, state);
      // Snout/muzzle
      ctx.fillStyle = "#f0d070";
      ellipse(ctx, cx, headCy + r * 0.12, r * 0.28, r * 0.19);
      // Nose triangle
      ctx.fillStyle = "#333";
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.08, headCy + r * 0.07);
      ctx.lineTo(cx + r * 0.08, headCy + r * 0.07);
      ctx.lineTo(cx, headCy + r * 0.16);
      ctx.closePath();
      ctx.fill();
      drawMouth(ctx, cx, headCy + r * 0.06, r * 0.85, state, t);
    },
    drawExtras(ctx, cx, cy, r, t) {
      const idle = activeIdle(t, 3, 9, 2.5, 7.5);
      // Idle 0: Yawn showing fangs
      if (idle && idle.index === 0) {
        const headCy = cy - r * 0.12;
        const yawnOpen = Math.sin(idle.progress * Math.PI) * r * 0.18;
        ctx.fillStyle = "#8a2020";
        ellipse(ctx, cx, headCy + r * 0.12, r * 0.18, yawnOpen);
        if (yawnOpen > r * 0.06) {
          // Fangs
          ctx.fillStyle = "#fff";
          ctx.beginPath();
          ctx.moveTo(cx - r * 0.08, headCy + r * 0.06);
          ctx.lineTo(cx - r * 0.06, headCy + r * 0.06 + yawnOpen * 0.6);
          ctx.lineTo(cx - r * 0.04, headCy + r * 0.06);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(cx + r * 0.08, headCy + r * 0.06);
          ctx.lineTo(cx + r * 0.06, headCy + r * 0.06 + yawnOpen * 0.6);
          ctx.lineTo(cx + r * 0.04, headCy + r * 0.06);
          ctx.closePath();
          ctx.fill();
        }
      }
      // Idle 1: Mane shake (particles scatter)
      if (idle && idle.index === 1) {
        const p = idle.progress;
        const shakeX = Math.sin(p * Math.PI * 8) * r * 0.04;
        ctx.save();
        ctx.translate(shakeX, 0);
        // Scatter fur particles
        for (let i = 0; i < 6; i++) {
          const angle = (i / 6) * Math.PI * 2 + p * 3;
          const dist = r * (0.9 + p * 0.5);
          const px = cx + Math.cos(angle) * dist;
          const py = cy - r * 0.1 + Math.sin(angle) * dist * 0.8;
          const alpha = Math.max(0, 1 - p * 1.5);
          ctx.fillStyle = `rgba(160, 100, 30, ${alpha * 0.6})`;
          circle(ctx, px, py, r * 0.04);
        }
        ctx.restore();
      }
      // Idle 2: Slow regal head turn (subtle eye shift)
      // Handled as a slight horizontal offset to eyes in drawFace timing
      // Tail with tuft
      ctx.strokeStyle = "#c49028";
      ctx.lineWidth = r * 0.06;
      ctx.lineCap = "round";
      const tw = Math.sin(t * 3) * 0.3;
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.6, cy + r * 0.3);
      ctx.quadraticCurveTo(cx + r * 1.1, cy - r * 0.1 + tw * r * 0.2, cx + r * 0.95, cy - r * 0.45);
      ctx.stroke();
      ctx.fillStyle = "#8a5018";
      circle(ctx, cx + r * 0.95, cy - r * 0.45, r * 0.1);
      ctx.fillStyle = "#a06020";
      circle(ctx, cx + r * 0.93, cy - r * 0.48, r * 0.07);
    }
  },
  panda: {
    bodyColor: "#f5f5f5", bodyColor2: "#fff",
    drawBody(ctx, cx, cy, r, t) {
      // Black arm patches / legs behind
      ctx.fillStyle = "#222";
      ellipse(ctx, cx - r * 0.55, cy + r * 0.1, r * 0.25, r * 0.45);
      ellipse(ctx, cx + r * 0.55, cy + r * 0.1, r * 0.25, r * 0.45);
      // Stubby black legs
      const legSway = Math.sin(t * 2) * r * 0.02;
      ctx.fillStyle = "#1a1a1a";
      ellipse(ctx, cx - r * 0.3 + legSway, cy + r * 0.7, r * 0.16, r * 0.1);
      ellipse(ctx, cx + r * 0.3 - legSway, cy + r * 0.7, r * 0.16, r * 0.1);
      // Round white body
      gradientFill(ctx, cx, cy, r, "#fff", "#e8e8e8");
      ellipse(ctx, cx, cy, r * 0.75, r * 0.72);
      // Belly
      ctx.fillStyle = "#fff";
      ellipse(ctx, cx, cy + r * 0.1, r * 0.5, r * 0.45);
      // Black arm patches visible at sides
      ctx.fillStyle = "#222";
      ellipse(ctx, cx - r * 0.6, cy - r * 0.05, r * 0.2, r * 0.35);
      ellipse(ctx, cx + r * 0.6, cy - r * 0.05, r * 0.2, r * 0.35);
      // Paw tips
      ctx.fillStyle = "#333";
      circle(ctx, cx - r * 0.65, cy + r * 0.25, r * 0.08);
      circle(ctx, cx + r * 0.65, cy + r * 0.25, r * 0.08);
      // Head
      gradientFill(ctx, cx, cy - r * 0.38, r * 0.48, "#fff", "#e8e8e8");
      ellipse(ctx, cx, cy - r * 0.35, r * 0.48, r * 0.42);
      highlight(ctx, cx, cy - r * 0.42, r * 0.3);
    },
    drawFace(ctx, cx, cy, r, t, state) {
      const headCy = cy - r * 0.35;
      // Dark eye patches
      ctx.fillStyle = "#1a1a1a";
      ctx.save();
      ctx.translate(cx - r * 0.2, headCy - r * 0.05);
      ctx.rotate(-0.15);
      ellipse(ctx, 0, 0, r * 0.16, r * 0.13);
      ctx.restore();
      ctx.save();
      ctx.translate(cx + r * 0.2, headCy - r * 0.05);
      ctx.rotate(0.15);
      ellipse(ctx, 0, 0, r * 0.16, r * 0.13);
      ctx.restore();
      // Eyes inside patches
      const blink = state === "sleeping" || Math.sin(t * 0.8) > 0.95;
      if (blink) {
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = r * 0.025;
        for (const dx of [-r * 0.2, r * 0.2]) {
          ctx.beginPath();
          ctx.arc(cx + dx, headCy - r * 0.05, r * 0.055, 0.2, Math.PI - 0.2);
          ctx.stroke();
        }
      } else {
        for (const dx of [-r * 0.2, r * 0.2]) {
          ctx.fillStyle = "#fff";
          circle(ctx, cx + dx, headCy - r * 0.05, r * 0.07);
          ctx.fillStyle = "#111";
          circle(ctx, cx + dx, headCy - r * 0.05, r * 0.035);
          ctx.fillStyle = "#fff";
          circle(ctx, cx + dx + r * 0.02, headCy - r * 0.07, r * 0.015);
        }
      }
      // Nose
      ctx.fillStyle = "#222";
      ellipse(ctx, cx, headCy + r * 0.08, r * 0.06, r * 0.04);
      drawMouth(ctx, cx, headCy + r * 0.05, r * 0.65, state, t);
    },
    drawExtras(ctx, cx, cy, r, t) {
      const headCy = cy - r * 0.35;
      const idle = activeIdle(t, 3, 8.5, 2.2, 9.0);
      // Round dark ears
      ctx.fillStyle = "#1a1a1a";
      circle(ctx, cx - r * 0.42, headCy - r * 0.32, r * 0.17);
      circle(ctx, cx + r * 0.42, headCy - r * 0.32, r * 0.17);
      ctx.fillStyle = "#333";
      circle(ctx, cx - r * 0.42, headCy - r * 0.32, r * 0.08);
      circle(ctx, cx + r * 0.42, headCy - r * 0.32, r * 0.08);
      // Idle 0: Holds & chews bamboo stalk
      if (idle && idle.index === 0) {
        const chew = Math.sin(idle.progress * Math.PI * 6) * r * 0.02;
        // Bamboo stalk
        ctx.strokeStyle = "#5a5";
        ctx.lineWidth = r * 0.05;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.5, headCy + r * 0.15 + chew);
        ctx.lineTo(cx - r * 0.2, headCy - r * 0.3);
        ctx.stroke();
        // Bamboo nodes
        ctx.strokeStyle = "#4a4";
        ctx.lineWidth = r * 0.07;
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.38, headCy - r * 0.05);
        ctx.lineTo(cx - r * 0.35, headCy - r * 0.05);
        ctx.stroke();
        // Leaves
        ctx.fillStyle = "#6b6";
        ctx.save();
        ctx.translate(cx - r * 0.22, headCy - r * 0.28);
        ctx.rotate(0.4 + Math.sin(t * 3) * 0.1);
        ellipse(ctx, r * 0.08, 0, r * 0.1, r * 0.03);
        ctx.restore();
        // Paw holding bamboo
        ctx.fillStyle = "#222";
        ellipse(ctx, cx - r * 0.45, headCy + r * 0.12, r * 0.09, r * 0.07);
      }
      // Idle 1: Scratches belly lazily
      if (idle && idle.index === 1) {
        const scratchY = cy + r * 0.1 + Math.sin(idle.progress * Math.PI * 5) * r * 0.06;
        ctx.fillStyle = "#222";
        ellipse(ctx, cx + r * 0.45, scratchY, r * 0.09, r * 0.07);
      }
      // Idle 2: Slow topple-and-sit (comedic)
      if (idle && idle.index === 2) {
        const p = idle.progress;
        // Sway wobble
        const wobble = Math.sin(p * Math.PI * 2) * r * 0.05;
        // Draw impact stars at bottom when "sitting"
        if (p > 0.6) {
          const alpha = (p - 0.6) / 0.4;
          ctx.fillStyle = `rgba(255,220,100,${(1 - alpha) * 0.5})`;
          for (let i = 0; i < 3; i++) {
            const sx = cx + (i - 1) * r * 0.2 + wobble;
            circle(ctx, sx, cy + r * 0.75, r * 0.03);
          }
        }
      }
    }
  },
  penguin: {
    bodyColor: "#2a2a3a", bodyColor2: "#f5f5f5",
    drawBody(ctx, cx, cy, r, t) {
      // Orange feet
      const footWaddle = Math.sin(t * 3) * r * 0.03;
      ctx.fillStyle = "#f90";
      ellipse(ctx, cx - r * 0.2 + footWaddle, cy + r * 0.82, r * 0.16, r * 0.06);
      ellipse(ctx, cx + r * 0.2 - footWaddle, cy + r * 0.82, r * 0.16, r * 0.06);
      // Toe lines
      ctx.strokeStyle = "#d80";
      ctx.lineWidth = r * 0.015;
      for (const side of [-1, 1]) {
        const fx = cx + side * r * 0.2 + (side === -1 ? footWaddle : -footWaddle);
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.moveTo(fx + i * r * 0.05, cy + r * 0.82);
          ctx.lineTo(fx + i * r * 0.07, cy + r * 0.87);
          ctx.stroke();
        }
      }
      // Oval upright body
      gradientFill(ctx, cx, cy, r, "#3a3a4a", "#1a1a2a");
      ellipse(ctx, cx, cy, r * 0.7, r * 0.85);
      // White belly patch with clean boundary
      ctx.fillStyle = "#f8f8ff";
      ctx.beginPath();
      ctx.ellipse(cx, cy + r * 0.12, r * 0.48, r * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
      // Belly gradient overlay
      gradientFill(ctx, cx, cy + r * 0.1, r * 0.4, "#fff", "#e8e8f0");
      ellipse(ctx, cx, cy + r * 0.15, r * 0.4, r * 0.55);
      // Head
      gradientFill(ctx, cx, cy - r * 0.45, r * 0.38, "#3a3a4a", "#1a1a2a");
      ellipse(ctx, cx, cy - r * 0.42, r * 0.4, r * 0.35);
      highlight(ctx, cx, cy - r * 0.48, r * 0.25);
    },
    drawFace(ctx, cx, cy, r, t, state) {
      const headCy = cy - r * 0.42;
      drawEyes(ctx, cx, headCy, r * 0.7, t, state);
      // Orange beak
      ctx.fillStyle = "#f90";
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.08, headCy + r * 0.06);
      ctx.lineTo(cx + r * 0.08, headCy + r * 0.06);
      ctx.lineTo(cx, headCy + r * 0.18);
      ctx.closePath();
      ctx.fill();
      // Beak highlight
      ctx.fillStyle = "#fb0";
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.04, headCy + r * 0.07);
      ctx.lineTo(cx + r * 0.04, headCy + r * 0.07);
      ctx.lineTo(cx, headCy + r * 0.13);
      ctx.closePath();
      ctx.fill();
      drawCheeks(ctx, cx, headCy, r * 0.7);
    },
    drawExtras(ctx, cx, cy, r, t) {
      const idle = activeIdle(t, 3, 7.5, 2, 10.5);
      // Wing flippers at sides
      let flapAngle = Math.sin(t * 3) * 0.15;
      // Idle 1: Happy wing flap burst
      if (idle && idle.index === 1) {
        flapAngle = Math.sin(idle.progress * Math.PI * 8) * 0.6;
      }
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(cx + side * r * 0.58, cy - r * 0.15);
        ctx.rotate(side * (0.25 + flapAngle));
        gradientFill(ctx, 0, r * 0.15, r * 0.12, "#3a3a4a", "#1a1a2a");
        ellipse(ctx, 0, r * 0.2, r * 0.11, r * 0.32);
        ctx.fillStyle = "#2a2a3a";
        ellipse(ctx, side * r * 0.02, r * 0.45, r * 0.08, r * 0.06);
        ctx.restore();
      }
      // Idle 0: Waddle-walk in place
      if (idle && idle.index === 0) {
        const waddle = Math.sin(idle.progress * Math.PI * 6) * r * 0.04;
        // Extra foot movement
        ctx.fillStyle = "#f90";
        ellipse(ctx, cx - r * 0.2 + waddle, cy + r * 0.84, r * 0.17, r * 0.065);
        ellipse(ctx, cx + r * 0.2 - waddle, cy + r * 0.84, r * 0.17, r * 0.065);
      }
      // Idle 2: Belly slide pose
      if (idle && idle.index === 2) {
        const p = idle.progress;
        // Slide lines behind
        const slideAlpha = Math.sin(p * Math.PI);
        ctx.strokeStyle = `rgba(200,200,220,${slideAlpha * 0.4})`;
        ctx.lineWidth = r * 0.02;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(cx + r * 0.5, cy + r * 0.3 + i * r * 0.1);
          ctx.lineTo(cx + r * 0.9, cy + r * 0.3 + i * r * 0.1);
          ctx.stroke();
        }
      }
    }
  },
  fox: {
    bodyColor: "#e06020", bodyColor2: "#f8e8d0",
    drawBody(ctx, cx, cy, r, t) {
      // Slender back legs
      drawLeg(ctx, cx - r * 0.32, cy + r * 0.28, r * 0.48, r * 0.1, "#c05018", "#1a1a1a", t, Math.PI);
      drawLeg(ctx, cx + r * 0.32, cy + r * 0.28, r * 0.48, r * 0.1, "#c05018", "#1a1a1a", t, 0);
      // Sleek body
      gradientFill(ctx, cx, cy, r, "#e87030", "#c05018");
      ellipse(ctx, cx, cy, r * 0.75, r * 0.65);
      // White belly/chest
      gradientFill(ctx, cx, cy + r * 0.1, r * 0.4, "#fff", "#f8e8d0");
      ellipse(ctx, cx, cy + r * 0.15, r * 0.42, r * 0.38);
      // White chest bib
      ctx.fillStyle = "#f8e8d0";
      ellipse(ctx, cx, cy - r * 0.15, r * 0.28, r * 0.22);
      // Front legs (slender, dark paws)
      drawLeg(ctx, cx - r * 0.2, cy + r * 0.3, r * 0.42, r * 0.09, "#e06020", "#1a1a1a", t, 0);
      drawLeg(ctx, cx + r * 0.2, cy + r * 0.3, r * 0.42, r * 0.09, "#e06020", "#1a1a1a", t, Math.PI);
      // Pointed head
      gradientFill(ctx, cx, cy - r * 0.35, r * 0.42, "#e87030", "#c05018");
      ellipse(ctx, cx, cy - r * 0.32, r * 0.42, r * 0.38);
      // White face markings
      ctx.fillStyle = "#f8e8d0";
      ellipse(ctx, cx, cy - r * 0.25, r * 0.2, r * 0.18);
      highlight(ctx, cx, cy - r * 0.4, r * 0.28);
    },
    drawFace(ctx, cx, cy, r, t, state) {
      const headCy = cy - r * 0.32;
      drawEyes(ctx, cx, headCy - r * 0.02, r * 0.7, t, state);
      // Pointed snout
      ctx.fillStyle = "#f8e8d0";
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.12, headCy + r * 0.05);
      ctx.quadraticCurveTo(cx, headCy + r * 0.22, cx + r * 0.12, headCy + r * 0.05);
      ctx.closePath();
      ctx.fill();
      // Black nose
      ctx.fillStyle = "#222";
      ellipse(ctx, cx, headCy + r * 0.08, r * 0.05, r * 0.035);
      drawMouth(ctx, cx, headCy + r * 0.05, r * 0.6, state, t);
      drawCheeks(ctx, cx, headCy, r * 0.7);
    },
    drawExtras(ctx, cx, cy, r, t) {
      const headCy = cy - r * 0.32;
      const idle = activeIdle(t, 3, 7, 2, 12.0);
      // Large triangular ears
      for (const side of [-1, 1]) {
        // Idle 2: Alert head snap — ears perk forward
        const earTilt = (idle && idle.index === 2) ? -0.1 * Math.sin(idle.progress * Math.PI) : 0;
        ctx.fillStyle = "#e06020";
        ctx.beginPath();
        ctx.moveTo(cx + side * r * 0.18, headCy - r * 0.25);
        ctx.lineTo(cx + side * r * 0.4, headCy - r * (0.7 + earTilt));
        ctx.lineTo(cx + side * r * 0.48, headCy - r * 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#f8e8d0";
        ctx.beginPath();
        ctx.moveTo(cx + side * r * 0.23, headCy - r * 0.28);
        ctx.lineTo(cx + side * r * 0.38, headCy - r * (0.6 + earTilt));
        ctx.lineTo(cx + side * r * 0.43, headCy - r * 0.25);
        ctx.closePath();
        ctx.fill();
      }
      // Idle 0: Pounce crouch → spring up
      if (idle && idle.index === 0) {
        const p = idle.progress;
        // Crouch dust puffs on spring
        if (p > 0.4 && p < 0.7) {
          const dustP = (p - 0.4) / 0.3;
          ctx.fillStyle = `rgba(180,160,130,${(1 - dustP) * 0.4})`;
          circle(ctx, cx - r * 0.3, cy + r * 0.75, r * 0.06 + dustP * r * 0.04);
          circle(ctx, cx + r * 0.3, cy + r * 0.75, r * 0.06 + dustP * r * 0.04);
        }
      }
      // Bushy multi-tone tail
      const tw = Math.sin(t * 2) * 0.2;
      // Idle 1: Tail curls around body (cozy)
      const tailCurl = (idle && idle.index === 1) ? Math.sin(idle.progress * Math.PI) * 0.8 : 0;
      ctx.save();
      ctx.translate(cx + r * 0.55, cy + r * 0.2);
      ctx.rotate(tw - tailCurl);
      gradientFill(ctx, r * 0.15, -r * 0.1, r * 0.3, "#e87030", "#c05018");
      ellipse(ctx, r * 0.15, -r * 0.05, r * 0.2, r * 0.42);
      ctx.fillStyle = "#f0a060";
      ellipse(ctx, r * 0.18, r * 0.05, r * 0.12, r * 0.2);
      ctx.fillStyle = "#fff";
      ellipse(ctx, r * 0.2, r * 0.25, r * 0.1, r * 0.15);
      ctx.restore();
    }
  },
  dragon: {
    bodyColor: "#6a3", bodyColor2: "#8d5",
    drawBody(ctx, cx, cy, r, t) {
      // Muscular build
      gradientFill(ctx, cx, cy, r, "#6a9848", "#486830");
      ellipse(ctx, cx, cy, r * 0.82, r * 0.75);
      // Armored belly scales
      gradientFill(ctx, cx, cy + r * 0.1, r * 0.45, "#c8d890", "#a0c060");
      ellipse(ctx, cx, cy + r * 0.15, r * 0.48, r * 0.42);
      // Scale texture on belly
      ctx.strokeStyle = "rgba(80,100,40,0.3)";
      ctx.lineWidth = r * 0.015;
      for (let i = 0; i < 5; i++) {
        const sy = cy + r * 0.0 + i * r * 0.1;
        const sw = r * (0.35 - i * 0.04);
        ctx.beginPath();
        ctx.arc(cx, sy + r * 0.02, sw, 0.1, Math.PI - 0.1);
        ctx.stroke();
      }
      // Muscular legs
      drawLeg(ctx, cx - r * 0.35, cy + r * 0.28, r * 0.5, r * 0.14, "#4a7030", "#385828", t, Math.PI);
      drawLeg(ctx, cx + r * 0.35, cy + r * 0.28, r * 0.5, r * 0.14, "#4a7030", "#385828", t, 0);
      drawLeg(ctx, cx - r * 0.2, cy + r * 0.32, r * 0.45, r * 0.12, "#5a8040", "#486830", t, 0);
      drawLeg(ctx, cx + r * 0.2, cy + r * 0.32, r * 0.45, r * 0.12, "#5a8040", "#486830", t, Math.PI);
      // Thick tail
      ctx.strokeStyle = "#4a7030";
      ctx.lineWidth = r * 0.12;
      ctx.lineCap = "round";
      const tailSway = Math.sin(t * 1.5) * 0.2;
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.6, cy + r * 0.2);
      ctx.quadraticCurveTo(cx + r * 1.0, cy + r * 0.3 + tailSway * r, cx + r * 1.1, cy + r * 0.1);
      ctx.stroke();
      // Tail spikes
      ctx.fillStyle = "#385828";
      for (let i = 0; i < 3; i++) {
        const tx = cx + r * 0.7 + i * r * 0.15;
        const ty = cy + r * 0.22 + tailSway * r * (i * 0.3);
        ctx.beginPath();
        ctx.moveTo(tx - r * 0.03, ty + r * 0.05);
        ctx.lineTo(tx, ty - r * 0.06);
        ctx.lineTo(tx + r * 0.03, ty + r * 0.05);
        ctx.closePath();
        ctx.fill();
      }
      // Head
      gradientFill(ctx, cx, cy - r * 0.35, r * 0.45, "#6a9848", "#486830");
      ellipse(ctx, cx, cy - r * 0.3, r * 0.45, r * 0.4);
      highlight(ctx, cx, cy - r * 0.38, r * 0.28);
    },
    drawFace(ctx, cx, cy, r, t, state) {
      const headCy = cy - r * 0.3;
      // Reptilian eyes
      const blink = state === "sleeping" || Math.sin(t * 0.8) > 0.95;
      for (const side of [-1, 1]) {
        const ex = cx + side * r * 0.2;
        const ey = headCy - r * 0.06;
        if (blink) {
          ctx.strokeStyle = "#fa0";
          ctx.lineWidth = r * 0.035;
          ctx.beginPath();
          ctx.arc(ex, ey, r * 0.07, 0.2, Math.PI - 0.2);
          ctx.stroke();
        } else {
          ctx.fillStyle = "#fa0";
          ctx.beginPath();
          ctx.ellipse(ex, ey, r * 0.09, r * 0.09, 0, 0, Math.PI * 2);
          ctx.fill();
          // Vertical slit pupil
          ctx.fillStyle = "#111";
          ctx.beginPath();
          ctx.ellipse(ex, ey, r * 0.025, r * 0.07, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "rgba(255,200,0,0.3)";
          circle(ctx, ex + r * 0.03, ey - r * 0.03, r * 0.02);
        }
      }
      // Snout
      ctx.fillStyle = "#5a8040";
      ellipse(ctx, cx, headCy + r * 0.12, r * 0.2, r * 0.12);
      // Nostrils with smoke
      ctx.fillStyle = "#333";
      circle(ctx, cx - r * 0.06, headCy + r * 0.1, r * 0.025);
      circle(ctx, cx + r * 0.06, headCy + r * 0.1, r * 0.025);
      drawMouth(ctx, cx, headCy + r * 0.08, r * 0.7, state, t);
      // Fire breath when eating
      if (state === "eating") {
        const flicker = Math.sin(t * 12) * 0.5 + 0.5;
        const fireGrad = ctx.createRadialGradient(cx, headCy + r * 0.35, 0, cx, headCy + r * 0.35, r * 0.3);
        fireGrad.addColorStop(0, `rgba(255, 220, 50, ${0.6 + flicker * 0.3})`);
        fireGrad.addColorStop(0.5, `rgba(255, ${80 + flicker * 80}, 0, 0.5)`);
        fireGrad.addColorStop(1, `rgba(255, 50, 0, 0)`);
        ctx.fillStyle = fireGrad;
        ellipse(ctx, cx, headCy + r * 0.4, r * 0.2 + flicker * r * 0.1, r * 0.2);
      }
    },
    drawExtras(ctx, cx, cy, r, t) {
      const headCy = cy - r * 0.3;
      const idle = activeIdle(t, 3, 8, 2.5, 13.5);
      // Horns
      for (const side of [-1, 1]) {
        gradientFill(ctx, cx + side * r * 0.25, headCy - r * 0.55, r * 0.08, "#887766", "#665544");
        ctx.beginPath();
        ctx.moveTo(cx + side * r * 0.15, headCy - r * 0.28);
        ctx.quadraticCurveTo(cx + side * r * 0.3, headCy - r * 0.6, cx + side * r * 0.35, headCy - r * 0.75);
        ctx.lineTo(cx + side * r * 0.32, headCy - r * 0.28);
        ctx.closePath();
        ctx.fill();
      }
      // Idle 0: Smoke puffs from nostrils
      if (idle && idle.index === 0) {
        const p = idle.progress;
        for (let i = 0; i < 4; i++) {
          const puffT = p - i * 0.15;
          if (puffT < 0 || puffT > 0.7) continue;
          const puffP = puffT / 0.7;
          const puffX = cx + (i % 2 === 0 ? -1 : 1) * r * 0.06 + Math.sin(puffP * Math.PI * 2 + i) * r * 0.05;
          const puffY = headCy + r * 0.05 - puffP * r * 0.5;
          const puffR = r * 0.04 + puffP * r * 0.06;
          const alpha = (1 - puffP) * 0.4;
          ctx.fillStyle = `rgba(160,160,170,${alpha})`;
          circle(ctx, puffX, puffY, puffR);
        }
      }
      // Idle 1: Small flame burp (surprise!)
      if (idle && idle.index === 1) {
        const p = idle.progress;
        if (p > 0.3 && p < 0.7) {
          const fireP = (p - 0.3) / 0.4;
          const fireSize = Math.sin(fireP * Math.PI) * r * 0.25;
          const fireGrad = ctx.createRadialGradient(cx, headCy + r * 0.2, 0, cx, headCy + r * 0.2, fireSize);
          fireGrad.addColorStop(0, `rgba(255, 240, 80, ${0.8 * Math.sin(fireP * Math.PI)})`);
          fireGrad.addColorStop(0.5, `rgba(255, 120, 20, ${0.6 * Math.sin(fireP * Math.PI)})`);
          fireGrad.addColorStop(1, `rgba(255, 50, 0, 0)`);
          ctx.fillStyle = fireGrad;
          ellipse(ctx, cx, headCy + r * 0.25, fireSize * 0.8, fireSize);
        }
      }
      // Idle 2: Wing stretch + fold
      const wingFlap = Math.sin(t * 2.5) * 0.25;
      const wingStretch = (idle && idle.index === 2) ? Math.sin(idle.progress * Math.PI) * 0.6 : 0;
      // Bat-like wings with membrane detail
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(cx + side * r * 0.65, cy - r * 0.2);
        ctx.rotate(side * (0.5 + wingFlap + wingStretch));
        ctx.fillStyle = "rgba(80, 120, 50, 0.5)";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(side * r * 0.2, -r * 0.6, side * r * (0.6 + wingStretch * 0.3), -r * 0.4);
        ctx.lineTo(side * r * 0.5, -r * 0.15);
        ctx.lineTo(side * r * 0.35, -r * 0.3);
        ctx.lineTo(side * r * 0.2, -r * 0.05);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#486830";
        ctx.lineWidth = r * 0.025;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(side * r * (0.6 + wingStretch * 0.3), -r * 0.4);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(side * r * 0.35, -r * 0.3);
        ctx.stroke();
        ctx.restore();
      }
      // Spiky back ridge
      ctx.fillStyle = "#385828";
      for (let i = 0; i < 6; i++) {
        const sx = cx + (i - 2.5) * r * 0.14;
        const sy = headCy - r * 0.25 + Math.abs(i - 2.5) * r * 0.08;
        const spikeH = r * 0.12 - Math.abs(i - 2.5) * r * 0.015;
        ctx.beginPath();
        ctx.moveTo(sx - r * 0.04, sy + r * 0.04);
        ctx.lineTo(sx, sy - spikeH);
        ctx.lineTo(sx + r * 0.04, sy + r * 0.04);
        ctx.closePath();
        ctx.fill();
      }
    }
  },
};

/* ── Evolution extras per animal ── */
function drawEvolutionPatterns(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, animalId: string) {
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = r * 0.02;
  // Spots / stripes depending on animal
  if (["dog", "hamster", "frog", "fox"].includes(animalId)) {
    // Spots
    for (let i = 0; i < 5; i++) {
      const sx = cx + ((i * 37 + 13) % 7 - 3) * r * 0.12;
      const sy = cy + ((i * 23 + 7) % 5 - 2) * r * 0.1;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 0.05 + (i % 3) * r * 0.02, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    // Stripes
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * r * 0.18 - r * 0.05, cy - r * 0.3);
      ctx.lineTo(cx + i * r * 0.18 + r * 0.05, cy + r * 0.3);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawEvolutionExtras(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, t: number, animalId: string) {
  switch (animalId) {
    case "dog": {
      // Bandana
      ctx.fillStyle = "#e22";
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.35, cy + r * 0.35);
      ctx.lineTo(cx, cy + r * 0.55);
      ctx.lineTo(cx + r * 0.35, cy + r * 0.35);
      ctx.quadraticCurveTo(cx, cy + r * 0.3, cx - r * 0.35, cy + r * 0.35);
      ctx.fill();
      // Knot dots
      ctx.fillStyle = "#fff";
      circle(ctx, cx - r * 0.1, cy + r * 0.4, r * 0.025);
      circle(ctx, cx + r * 0.1, cy + r * 0.4, r * 0.025);
      break;
    }
    case "cat": {
      // Tiger stripes on body
      ctx.strokeStyle = "#555";
      ctx.lineWidth = r * 0.04;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * r * 0.25 - r * 0.05, cy - r * 0.2);
        ctx.quadraticCurveTo(cx + i * r * 0.25, cy, cx + i * r * 0.25 + r * 0.05, cy + r * 0.2);
        ctx.stroke();
      }
      break;
    }
    case "lion": {
      // Full majestic mane (extra layer)
      ctx.fillStyle = "rgba(160, 100, 30, 0.5)";
      const spikes = 20;
      for (let i = 0; i < spikes; i++) {
        const angle = (i / spikes) * Math.PI * 2;
        const sx = cx + Math.cos(angle) * r * 1.3;
        const sy = cy - r * 0.1 + Math.sin(angle) * r * 1.25;
        circle(ctx, sx, sy, r * 0.2);
      }
      break;
    }
    case "dragon": {
      // Fire aura
      const flicker = Math.sin(t * 8) * 0.3 + 0.7;
      const grad = ctx.createRadialGradient(cx, cy, r * 0.3, cx, cy, r * 1.4);
      grad.addColorStop(0, `rgba(255, 100, 0, 0)`);
      grad.addColorStop(0.6, `rgba(255, 80, 0, ${0.08 * flicker})`);
      grad.addColorStop(1, `rgba(255, 50, 0, ${0.15 * flicker})`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "panda": {
      // Bamboo stick
      ctx.strokeStyle = "#5a5";
      ctx.lineWidth = r * 0.06;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.6, cy - r * 0.5);
      ctx.lineTo(cx + r * 0.7, cy + r * 0.6);
      ctx.stroke();
      // Leaves
      ctx.fillStyle = "#6b6";
      for (let i = 0; i < 3; i++) {
        const ly = cy - r * 0.4 + i * r * 0.3;
        ctx.save();
        ctx.translate(cx + r * 0.65, ly);
        ctx.rotate(0.3 + Math.sin(t * 2 + i) * 0.1);
        ellipse(ctx, r * 0.1, 0, r * 0.12, r * 0.04);
        ctx.restore();
      }
      break;
    }
    case "penguin": {
      // Bow tie
      ctx.fillStyle = "#f44";
      const bx = cx, by = cy + r * 0.05;
      ctx.beginPath();
      ctx.ellipse(bx - r * 0.1, by, r * 0.08, r * 0.05, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(bx + r * 0.1, by, r * 0.08, r * 0.05, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#c22";
      circle(ctx, bx, by, r * 0.03);
      break;
    }
    case "fox": {
      // Scarf
      ctx.fillStyle = "#48f";
      ctx.beginPath();
      ctx.ellipse(cx, cy + r * 0.35, r * 0.5, r * 0.1, 0, 0, Math.PI);
      ctx.fill();
      // Dangling end
      ctx.fillRect(cx + r * 0.3, cy + r * 0.35, r * 0.08, r * 0.25);
      break;
    }
    case "rabbit": {
      // Flower behind ear
      ctx.fillStyle = "#f8a";
      circle(ctx, cx + r * 0.35, cy - r * 0.85, r * 0.1);
      ctx.fillStyle = "#ff0";
      circle(ctx, cx + r * 0.35, cy - r * 0.85, r * 0.04);
      break;
    }
    case "hamster": {
      // Tiny cape
      ctx.fillStyle = "rgba(150, 50, 200, 0.6)";
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.4, cy - r * 0.1);
      ctx.quadraticCurveTo(cx - r * 0.6, cy + r * 0.6, cx - r * 0.2, cy + r * 0.8);
      ctx.lineTo(cx + r * 0.2, cy + r * 0.8);
      ctx.quadraticCurveTo(cx + r * 0.6, cy + r * 0.6, cx + r * 0.4, cy - r * 0.1);
      ctx.fill();
      break;
    }
    case "frog": {
      // Crown (frog prince)
      const cw = r * 0.25, ch = r * 0.15;
      ctx.fillStyle = "#ffd700";
      ctx.beginPath();
      ctx.moveTo(cx - cw, cy - r * 0.65);
      ctx.lineTo(cx - cw, cy - r * 0.65 - ch);
      ctx.lineTo(cx - cw * 0.3, cy - r * 0.65 - ch * 0.5);
      ctx.lineTo(cx, cy - r * 0.65 - ch - r * 0.03);
      ctx.lineTo(cx + cw * 0.3, cy - r * 0.65 - ch * 0.5);
      ctx.lineTo(cx + cw, cy - r * 0.65 - ch);
      ctx.lineTo(cx + cw, cy - r * 0.65);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }
}

function drawGlowOutline(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, t: number, stage: EvolutionStage) {
  if (stage === 0) return;
  ctx.save();
  const alpha = 0.15 + Math.sin(t * 3) * 0.08;
  if (stage === 1) {
    ctx.strokeStyle = `rgba(150, 200, 255, ${alpha})`;
    ctx.lineWidth = r * 0.06;
  } else {
    ctx.strokeStyle = `rgba(255, 215, 0, ${alpha + 0.1})`;
    ctx.lineWidth = r * 0.08;
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.05, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/* ── Effect particles drawn on canvas ── */
interface EffectParticle {
  x: number; y: number; vx: number; vy: number;
  life: number; maxLife: number;
  type: "zzz" | "sparkle" | "heart" | "food" | "star";
}

export default function AnimalCanvas({ animalId, state, danger, accessory, mood = "neutral", evolutionStage = 0, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<EffectParticle[]>([]);
  const lastStateRef = useRef<AnimalState>(state);
  const prevStageRef = useRef<EvolutionStage>(evolutionStage);
  const timeRef = useRef(0);
  const rafRef = useRef(0);
  const evolveScaleRef = useRef(1);

  // Evolution burst on stage change
  useEffect(() => {
    if (evolutionStage > prevStageRef.current) {
      const ps = particlesRef.current;
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2;
        ps.push({
          x: 0.5, y: 0.45,
          vx: Math.cos(angle) * 0.06,
          vy: Math.sin(angle) * 0.06,
          life: 1.5, maxLife: 1.5, type: "star"
        });
      }
      // Scale pop
      evolveScaleRef.current = 1.3;
      const decay = () => {
        evolveScaleRef.current = 1 + (evolveScaleRef.current - 1) * 0.9;
        if (evolveScaleRef.current > 1.01) requestAnimationFrame(decay);
        else evolveScaleRef.current = 1;
      };
      requestAnimationFrame(decay);
    }
    prevStageRef.current = evolutionStage;
  }, [evolutionStage]);

  // Spawn particles on state change
  useEffect(() => {
    if (state === lastStateRef.current) return;
    lastStateRef.current = state;

    const ps = particlesRef.current;
    const cx = 0.5, cy = 0.45;
    if (state === "sleeping") {
      for (let i = 0; i < 3; i++) {
        ps.push({ x: cx + 0.2, y: cy - 0.1, vx: 0.02 + Math.random() * 0.01, vy: -0.04 - Math.random() * 0.02, life: 1 + i * 0.5, maxLife: 1 + i * 0.5, type: "zzz" });
      }
    } else if (state === "washing") {
      for (let i = 0; i < 8; i++) {
        const angle = Math.random() * Math.PI * 2;
        ps.push({ x: cx, y: cy, vx: Math.cos(angle) * 0.05, vy: Math.sin(angle) * 0.05, life: 1.2, maxLife: 1.2, type: "sparkle" });
      }
    } else if (state === "playing") {
      for (let i = 0; i < 5; i++) {
        ps.push({ x: cx + (Math.random() - 0.5) * 0.3, y: cy - 0.1, vx: (Math.random() - 0.5) * 0.03, vy: -0.04 - Math.random() * 0.02, life: 1, maxLife: 1, type: "heart" });
      }
    } else if (state === "eating") {
      for (let i = 0; i < 4; i++) {
        ps.push({ x: cx, y: cy + 0.15, vx: (Math.random() - 0.5) * 0.04, vy: 0.02 + Math.random() * 0.02, life: 0.8, maxLife: 0.8, type: "food" });
      }
    }
  }, [state]);

  // Continuously spawn ZZZs during sleep
  useEffect(() => {
    if (state !== "sleeping") return;
    const interval = setInterval(() => {
      particlesRef.current.push({
        x: 0.62, y: 0.3, vx: 0.015, vy: -0.03,
        life: 2, maxLife: 2, type: "zzz"
      });
    }, 700);
    return () => clearInterval(interval);
  }, [state]);

  // Continuously spawn hearts when happy + playing
  useEffect(() => {
    if (mood !== "happy" || state !== "playing") return;
    const interval = setInterval(() => {
      particlesRef.current.push({
        x: 0.5 + (Math.random() - 0.5) * 0.3, y: 0.35,
        vx: (Math.random() - 0.5) * 0.02, vy: -0.04 - Math.random() * 0.02,
        life: 1.5, maxLife: 1.5, type: "heart"
      });
    }, 400);
    return () => clearInterval(interval);
  }, [mood, state]);

  // Store CSS pixel dimensions for draw loop (avoids DPR coordinate mismatch)
  const cssWRef = useRef(300);
  const cssHRef = useRef(300);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx2d = canvas.getContext("2d")!;

    const draw = () => {
      const w = cssWRef.current;
      const h = cssHRef.current;
      const t = timeRef.current;
      timeRef.current += 1 / 60;

      ctx2d.clearRect(0, 0, canvas.width, canvas.height);

      // ── Day/Night cycle background ──
      // Full cycle = 120s. 0→0.25 = dawn, 0.25→0.5 = day, 0.5→0.75 = sunset, 0.75→1 = night
      const CYCLE = 120;
      const phase = (t % CYCLE) / CYCLE;
      drawDayNightBg(ctx2d, w, h, phase, t);

      // Danger red overlay (on top of background)
      if (danger) {
        const pulse = Math.sin(t * 4) * 0.5 + 0.5;
        ctx2d.fillStyle = `rgba(255, 60, 60, ${0.05 + pulse * 0.08})`;
        ctx2d.fillRect(0, 0, w, h);
      }

      const visual = VISUALS[animalId] || VISUALS.dog;
      currentMood = mood; // Set module-level mood for drawEyes/drawMouth
      const cx = w * 0.5;
      const cy = h * 0.62;
      const baseR = Math.min(w, h) * 0.28;
      const stageScale = [0.8, 0.9, 1.0][evolutionStage] * evolveScaleRef.current;
      const r = baseR * stageScale;

      // Idle bounce
      let offsetY = 0;
      if (state === "idle" || state === "washing" || state === "playing") {
        offsetY = Math.sin(t * 2.5) * r * 0.06;
      } else if (state === "sleeping") {
        offsetY = Math.sin(t * 1.2) * r * 0.03 + r * 0.05;
      } else if (state === "eating") {
        offsetY = Math.sin(t * 6) * r * 0.04;
      } else if (state === "dying") {
        offsetY = -t * r * 0.5;
        ctx2d.globalAlpha = Math.max(0, 1 - t * 0.5);
      }

      const drawCy = cy + offsetY;

      // Shadow
      ctx2d.fillStyle = "rgba(0,0,0,0.08)";
      ellipse(ctx2d, cx, cy + r * 0.85, r * 0.6, r * 0.08);

      // Evolution glow outline
      drawGlowOutline(ctx2d, cx, drawCy, r, t, evolutionStage);

      // Draw animal
      ctx2d.save();
      if (state === "playing") {
        const playBounce = Math.sin(t * 5) * r * 0.03;
        ctx2d.translate(playBounce, 0);
      }
      if (danger) {
        const shake = Math.sin(t * 20) * 2;
        ctx2d.translate(shake, 0);
      }

      visual.drawExtras(ctx2d, cx, drawCy, r, t, state);
      visual.drawBody(ctx2d, cx, drawCy, r, t);

      // Stage 1+: pattern overlay
      if (evolutionStage >= 1) {
        drawEvolutionPatterns(ctx2d, cx, drawCy, r, animalId);
      }

      visual.drawFace(ctx2d, cx, drawCy, r, t, state);

      // Stage 2: unique per-animal extras
      if (evolutionStage >= 2) {
        drawEvolutionExtras(ctx2d, cx, drawCy, r, t, animalId);
      }

      // Draw accessory on top
      if (accessory) {
        drawAccessory(ctx2d, cx, drawCy, r, t, accessory);
      }

      // Mood-based visual effects
      if (mood === "happy") {
        // Rosy cheek glow (extra bright)
        ctx2d.fillStyle = "rgba(255, 130, 160, 0.25)";
        ellipse(ctx2d, cx - r * 0.38, drawCy + r * 0.1, r * 0.14, r * 0.09);
        ellipse(ctx2d, cx + r * 0.38, drawCy + r * 0.1, r * 0.14, r * 0.09);
      } else if (mood === "sad") {
        // Tear drops
        const tearY = drawCy - r * 0.02 + Math.abs(Math.sin(t * 2)) * r * 0.15;
        ctx2d.fillStyle = "rgba(100, 180, 255, 0.7)";
        for (const dx of [-r * 0.28, r * 0.28]) {
          ctx2d.beginPath();
          ctx2d.moveTo(cx + dx, tearY);
          ctx2d.quadraticCurveTo(cx + dx - r * 0.03, tearY + r * 0.08, cx + dx, tearY + r * 0.1);
          ctx2d.quadraticCurveTo(cx + dx + r * 0.03, tearY + r * 0.08, cx + dx, tearY);
          ctx2d.fill();
        }
      }

      ctx2d.restore();

      // Draw particles
      const ps = particlesRef.current;
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        p.x += p.vx / 60;
        p.y += p.vy / 60;
        p.life -= 1 / 60;
        if (p.life <= 0) { ps.splice(i, 1); continue; }

        const alpha = Math.min(1, p.life / (p.maxLife * 0.3));
        ctx2d.globalAlpha = alpha;
        const px = p.x * w;
        const py = p.y * h;
        const sz = r * 0.2;

        ctx2d.font = `${sz}px sans-serif`;
        ctx2d.textAlign = "center";
        ctx2d.textBaseline = "middle";

        if (p.type === "zzz") {
          ctx2d.fillStyle = "#88f";
          ctx2d.font = `bold ${sz * (1.5 - p.life / p.maxLife)}px sans-serif`;
          ctx2d.fillText("Z", px, py);
        } else if (p.type === "sparkle") {
          ctx2d.fillStyle = "#ff0";
          const starSz = sz * 0.6 * (1 - p.life / p.maxLife * 0.5);
          drawStar(ctx2d, px, py, starSz);
        } else if (p.type === "heart") {
          ctx2d.fillText("❤️", px, py);
        } else if (p.type === "food") {
          ctx2d.fillText("🍗", px, py);
        } else if (p.type === "star") {
          ctx2d.fillStyle = "#ffd700";
          const starSz = sz * 0.8 * (p.life / p.maxLife);
          drawStar(ctx2d, px, py, starSz);
        }
        ctx2d.globalAlpha = 1;
      }

      rafRef.current = requestAnimationFrame(draw);
    };

    // Size canvas
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      cssWRef.current = rect.width;
      cssHRef.current = rect.height;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    rafRef.current = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafRef.current);
      ro.disconnect();
    };
  }, [animalId, state, danger, accessory, mood, evolutionStage]);

  return <canvas ref={canvasRef} className={className} style={{ width: "100%", height: "100%" }} />;
}

/* ── Accessory rendering ── */
function drawAccessory(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, t: number, accessory: AccessoryType) {
  if (!accessory) return;
  const headTop = cy - r * 0.75;

  switch (accessory) {
    case "top_hat": {
      ctx.fillStyle = "#1a1a2e";
      // Brim
      ctx.beginPath();
      ctx.ellipse(cx, headTop + r * 0.05, r * 0.4, r * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
      // Body
      ctx.fillRect(cx - r * 0.22, headTop - r * 0.45, r * 0.44, r * 0.5);
      // Top
      ctx.beginPath();
      ctx.ellipse(cx, headTop - r * 0.45, r * 0.22, r * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();
      // Band
      ctx.fillStyle = "#c44";
      ctx.fillRect(cx - r * 0.22, headTop - r * 0.05, r * 0.44, r * 0.06);
      break;
    }
    case "party_hat": {
      ctx.fillStyle = "#f06";
      ctx.beginPath();
      ctx.moveTo(cx, headTop - r * 0.5);
      ctx.lineTo(cx - r * 0.25, headTop + r * 0.05);
      ctx.lineTo(cx + r * 0.25, headTop + r * 0.05);
      ctx.closePath();
      ctx.fill();
      // Stripes
      ctx.strokeStyle = "#ff0";
      ctx.lineWidth = r * 0.03;
      for (let i = 1; i < 4; i++) {
        const y = headTop - r * 0.5 + i * r * 0.13;
        const w = r * 0.05 + i * r * 0.05;
        ctx.beginPath();
        ctx.moveTo(cx - w, y);
        ctx.lineTo(cx + w, y);
        ctx.stroke();
      }
      // Pom-pom
      ctx.fillStyle = "#ff0";
      ctx.beginPath();
      ctx.arc(cx, headTop - r * 0.5, r * 0.06, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "crown": {
      const cw = r * 0.4, ch = r * 0.25;
      ctx.fillStyle = "#ffd700";
      ctx.beginPath();
      ctx.moveTo(cx - cw, headTop + r * 0.05);
      ctx.lineTo(cx - cw, headTop - ch);
      ctx.lineTo(cx - cw * 0.5, headTop - ch * 0.4);
      ctx.lineTo(cx, headTop - ch - r * 0.05);
      ctx.lineTo(cx + cw * 0.5, headTop - ch * 0.4);
      ctx.lineTo(cx + cw, headTop - ch);
      ctx.lineTo(cx + cw, headTop + r * 0.05);
      ctx.closePath();
      ctx.fill();
      // Gems
      ctx.fillStyle = "#e00";
      ctx.beginPath();
      ctx.arc(cx, headTop - ch * 0.3, r * 0.04, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#00e";
      ctx.beginPath();
      ctx.arc(cx - cw * 0.5, headTop - ch * 0.1, r * 0.03, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + cw * 0.5, headTop - ch * 0.1, r * 0.03, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "bow": {
      const bx = cx + r * 0.35, by = headTop + r * 0.15;
      ctx.fillStyle = "#f48";
      // Left loop
      ctx.beginPath();
      ctx.ellipse(bx - r * 0.12, by, r * 0.12, r * 0.08, -0.3, 0, Math.PI * 2);
      ctx.fill();
      // Right loop
      ctx.beginPath();
      ctx.ellipse(bx + r * 0.12, by, r * 0.12, r * 0.08, 0.3, 0, Math.PI * 2);
      ctx.fill();
      // Center knot
      ctx.fillStyle = "#d36";
      ctx.beginPath();
      ctx.arc(bx, by, r * 0.04, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "sunglasses": {
      const ey = cy - r * 0.1;
      ctx.fillStyle = "#111";
      // Bridge
      ctx.fillRect(cx - r * 0.05, ey - r * 0.02, r * 0.1, r * 0.03);
      // Lenses
      for (const side of [-1, 1]) {
        const lx = cx + side * r * 0.22;
        ctx.fillStyle = "#222";
        ctx.beginPath();
        ctx.roundRect(lx - r * 0.14, ey - r * 0.08, r * 0.28, r * 0.14, r * 0.03);
        ctx.fill();
        // Reflection
        ctx.fillStyle = "rgba(255,255,255,0.15)";
        ctx.beginPath();
        ctx.ellipse(lx - r * 0.03, ey - r * 0.02, r * 0.06, r * 0.03, -0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Arms
      ctx.strokeStyle = "#111";
      ctx.lineWidth = r * 0.025;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.36, ey);
      ctx.lineTo(cx - r * 0.55, ey - r * 0.08);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.36, ey);
      ctx.lineTo(cx + r * 0.55, ey - r * 0.08);
      ctx.stroke();
      break;
    }
    case "wizard_hat": {
      ctx.fillStyle = "#339";
      ctx.beginPath();
      ctx.moveTo(cx, headTop - r * 0.7);
      ctx.lineTo(cx - r * 0.35, headTop + r * 0.08);
      ctx.lineTo(cx + r * 0.35, headTop + r * 0.08);
      ctx.closePath();
      ctx.fill();
      // Brim
      ctx.beginPath();
      ctx.ellipse(cx, headTop + r * 0.08, r * 0.45, r * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      // Stars
      ctx.fillStyle = "#ff0";
      const starPositions = [[cx - r * 0.08, headTop - r * 0.2], [cx + r * 0.12, headTop - r * 0.4]];
      for (const [sx, sy] of starPositions) {
        drawStar(ctx, sx, sy, r * 0.05);
      }
      break;
    }
    case "flower_crown": {
      const colors = ["#f48", "#fa0", "#f0f", "#4af", "#ff0"];
      for (let i = 0; i < 7; i++) {
        const angle = Math.PI + (i / 6) * Math.PI;
        const fx = cx + Math.cos(angle) * r * 0.4;
        const fy = headTop + Math.sin(angle) * r * 0.12 + r * 0.05;
        ctx.fillStyle = colors[i % colors.length];
        ctx.beginPath();
        ctx.arc(fx, fy, r * 0.06, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ff0";
        ctx.beginPath();
        ctx.arc(fx, fy, r * 0.025, 0, Math.PI * 2);
        ctx.fill();
      }
      // Vine
      ctx.strokeStyle = "#4a4";
      ctx.lineWidth = r * 0.02;
      ctx.beginPath();
      ctx.arc(cx, headTop + r * 0.05, r * 0.4, Math.PI, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case "pirate_hat": {
      ctx.fillStyle = "#1a1a1a";
      // Base
      ctx.beginPath();
      ctx.ellipse(cx, headTop, r * 0.45, r * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
      // Tri-corn shape
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.45, headTop);
      ctx.quadraticCurveTo(cx - r * 0.3, headTop - r * 0.35, cx, headTop - r * 0.25);
      ctx.quadraticCurveTo(cx + r * 0.3, headTop - r * 0.35, cx + r * 0.45, headTop);
      ctx.fill();
      // Skull
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(cx, headTop - r * 0.15, r * 0.07, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1a1a1a";
      ctx.beginPath();
      ctx.arc(cx - r * 0.025, headTop - r * 0.16, r * 0.015, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + r * 0.025, headTop - r * 0.16, r * 0.015, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "halo": {
      const haloY = headTop - r * 0.15;
      const glow = Math.sin(t * 3) * 0.2 + 0.8;
      ctx.strokeStyle = `rgba(255, 215, 0, ${glow})`;
      ctx.lineWidth = r * 0.04;
      ctx.beginPath();
      ctx.ellipse(cx, haloY, r * 0.3, r * 0.07, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Inner glow
      ctx.strokeStyle = `rgba(255, 255, 200, ${glow * 0.5})`;
      ctx.lineWidth = r * 0.08;
      ctx.beginPath();
      ctx.ellipse(cx, haloY, r * 0.3, r * 0.07, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = r * 0.04;
      ctx.strokeStyle = `rgba(255, 215, 0, ${glow})`;
      ctx.beginPath();
      ctx.ellipse(cx, haloY, r * 0.3, r * 0.07, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case "monocle": {
      const mx = cx + r * 0.25, my = cy - r * 0.1;
      // Lens
      ctx.strokeStyle = "#c90";
      ctx.lineWidth = r * 0.03;
      ctx.beginPath();
      ctx.arc(mx, my, r * 0.12, 0, Math.PI * 2);
      ctx.stroke();
      // Glass reflection
      ctx.fillStyle = "rgba(200,230,255,0.15)";
      ctx.beginPath();
      ctx.arc(mx, my, r * 0.11, 0, Math.PI * 2);
      ctx.fill();
      // Chain
      ctx.strokeStyle = "#c90";
      ctx.lineWidth = r * 0.015;
      ctx.beginPath();
      ctx.moveTo(mx, my + r * 0.12);
      ctx.quadraticCurveTo(mx + r * 0.1, my + r * 0.4, mx - r * 0.1, my + r * 0.5);
      ctx.stroke();
      break;
    }
  }
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 - Math.PI / 2;
    const ox = Math.cos(angle) * r;
    const oy = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x + ox, y + oy);
    else ctx.lineTo(x + ox, y + oy);
    const midAngle = angle + Math.PI / 4;
    ctx.lineTo(x + Math.cos(midAngle) * r * 0.35, y + Math.sin(midAngle) * r * 0.35);
  }
  ctx.closePath();
  ctx.fill();
}

/* ── Day/Night cycle background ── */
function lerpColor(a: number[], b: number[], t: number): number[] {
  return a.map((v, i) => v + (b[i] - v) * t);
}

function rgbStr(c: number[]): string {
  return `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;
}

function drawDayNightBg(ctx: CanvasRenderingContext2D, w: number, h: number, phase: number, t: number) {
  // Sky color stops for each quarter
  // Dawn (0-0.25): dark blue → warm peach
  // Day (0.25-0.5): peach → bright blue
  // Sunset (0.5-0.75): blue → orange/purple
  // Night (0.75-1): purple → dark blue
  const DAWN_START  = [25, 25, 60];
  const DAWN_END    = [255, 180, 120];
  const DAY_SKY     = [120, 180, 240];
  const SUNSET_START = [120, 180, 240];
  const SUNSET_END  = [80, 40, 100];
  const NIGHT_SKY   = [15, 15, 45];

  const GROUND_DAY    = [90, 160, 70];
  const GROUND_NIGHT  = [20, 50, 30];
  const GROUND_SUNSET = [60, 80, 50];
  const GROUND_DAWN   = [50, 100, 50];

  let skyTop: number[], skyBot: number[], groundColor: number[];
  let sunMoonY: number;   // 0=top, 1=below horizon
  let showSun = false, showMoon = false;
  let starAlpha = 0;

  if (phase < 0.25) {
    // Dawn
    const p = phase / 0.25;
    skyTop = lerpColor(NIGHT_SKY, DAWN_END, p);
    skyBot = lerpColor(DAWN_START, DAY_SKY, p);
    groundColor = lerpColor(GROUND_NIGHT, GROUND_DAWN, p);
    showSun = true;
    sunMoonY = 1.0 - p * 0.7; // rises from below
    starAlpha = Math.max(0, 1 - p * 3);
  } else if (phase < 0.5) {
    // Day
    const p = (phase - 0.25) / 0.25;
    skyTop = lerpColor(DAWN_END, DAY_SKY, p);
    skyBot = DAY_SKY;
    groundColor = lerpColor(GROUND_DAWN, GROUND_DAY, p);
    showSun = true;
    sunMoonY = 0.3 - Math.sin(p * Math.PI) * 0.15; // arc across top
    starAlpha = 0;
  } else if (phase < 0.75) {
    // Sunset
    const p = (phase - 0.5) / 0.25;
    skyTop = lerpColor(DAY_SKY, SUNSET_END, p);
    skyBot = lerpColor(SUNSET_START, SUNSET_END, p);
    groundColor = lerpColor(GROUND_DAY, GROUND_SUNSET, p);
    showSun = true;
    sunMoonY = 0.35 + p * 0.65; // sinks below
    starAlpha = Math.min(1, p * 2);
  } else {
    // Night
    const p = (phase - 0.75) / 0.25;
    skyTop = lerpColor(SUNSET_END, NIGHT_SKY, p);
    skyBot = lerpColor(SUNSET_END, DAWN_START, p);
    groundColor = lerpColor(GROUND_SUNSET, GROUND_NIGHT, p);
    showMoon = true;
    sunMoonY = 0.5 - Math.sin(p * Math.PI) * 0.25;
    starAlpha = 1;
  }

  // Draw sky gradient
  const skyH = h * 0.72;
  const grad = ctx.createLinearGradient(0, 0, 0, skyH);
  grad.addColorStop(0, rgbStr(skyTop));
  grad.addColorStop(1, rgbStr(skyBot));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, skyH);

  // Stars
  if (starAlpha > 0) {
    ctx.fillStyle = `rgba(255, 255, 230, ${starAlpha * 0.8})`;
    // Deterministic stars
    const seed = 42;
    for (let i = 0; i < 25; i++) {
      const sx = ((seed * (i + 1) * 7) % 1000) / 1000 * w;
      const sy = ((seed * (i + 1) * 13) % 1000) / 1000 * skyH * 0.7;
      const twinkle = Math.sin(t * 2 + i * 1.5) * 0.5 + 0.5;
      const sr = 1 + twinkle * 1.5;
      ctx.globalAlpha = starAlpha * (0.4 + twinkle * 0.6);
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Sun
  if (showSun && sunMoonY < 1.05) {
    const sunR = w * 0.06;
    const sunX = w * 0.75;
    const sunY = skyH * sunMoonY;
    // Glow
    const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.5, sunX, sunY, sunR * 3);
    glow.addColorStop(0, "rgba(255, 220, 80, 0.4)");
    glow.addColorStop(1, "rgba(255, 220, 80, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - sunR * 3, sunY - sunR * 3, sunR * 6, sunR * 6);
    // Sun body
    ctx.fillStyle = "#ffd840";
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Moon
  if (showMoon) {
    const moonR = w * 0.045;
    const moonX = w * 0.7;
    const moonY = skyH * sunMoonY;
    // Glow
    const glow = ctx.createRadialGradient(moonX, moonY, moonR * 0.5, moonX, moonY, moonR * 2.5);
    glow.addColorStop(0, "rgba(200, 210, 255, 0.3)");
    glow.addColorStop(1, "rgba(200, 210, 255, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(moonX - moonR * 3, moonY - moonR * 3, moonR * 6, moonR * 6);
    // Moon body
    ctx.fillStyle = "#e8e8f0";
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.fill();
    // Crescent shadow
    ctx.fillStyle = rgbStr(skyTop);
    ctx.beginPath();
    ctx.arc(moonX + moonR * 0.35, moonY - moonR * 0.1, moonR * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Clouds (subtle, drift across)
  const cloudAlpha = phase > 0.75 || phase < 0.05 ? 0.15 : 0.3;
  ctx.fillStyle = `rgba(255, 255, 255, ${cloudAlpha})`;
  for (let i = 0; i < 3; i++) {
    const cx = ((t * 8 + i * w * 0.4) % (w + 80)) - 40;
    const cy2 = skyH * (0.2 + i * 0.18);
    const cw = w * (0.1 + i * 0.03);
    ctx.beginPath();
    ctx.ellipse(cx, cy2, cw, cw * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx - cw * 0.5, cy2 + cw * 0.1, cw * 0.6, cw * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + cw * 0.4, cy2 + cw * 0.08, cw * 0.5, cw * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ground
  const groundGrad = ctx.createLinearGradient(0, skyH - 5, 0, h);
  groundGrad.addColorStop(0, rgbStr(lerpColor(groundColor, skyBot, 0.3)));
  groundGrad.addColorStop(1, rgbStr(groundColor));
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, skyH - 5, w, h - skyH + 5);

  // Ground texture (small grass tufts)
  const grassColor = lerpColor(groundColor, [50, 200, 60], 0.2);
  ctx.strokeStyle = rgbStr(grassColor);
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 20; i++) {
    const gx = ((i * 53 + 17) % 100) / 100 * w;
    const gy = skyH + ((i * 37 + 7) % 100) / 100 * (h - skyH) * 0.6;
    const gh = 3 + (i % 3) * 2;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx - 2, gy - gh);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gx + 3, gy);
    ctx.lineTo(gx + 5, gy - gh * 0.8);
    ctx.stroke();
  }
}
