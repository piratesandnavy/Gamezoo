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

/* ── Animal definitions ── */
const VISUALS: Record<string, AnimalVisual> = {
  dog: {
    bodyColor: "#c4884d", bodyColor2: "#e8c88a",
    drawBody(ctx, cx, cy, r) {
      ctx.fillStyle = this.bodyColor;
      ellipse(ctx, cx, cy, r, r * 0.92);
      ctx.fillStyle = this.bodyColor2!;
      ellipse(ctx, cx, cy + r * 0.25, r * 0.65, r * 0.55);
    },
    drawFace(ctx, cx, cy, r, t, state) {
      drawEyes(ctx, cx, cy, r, t, state);
      drawMouth(ctx, cx, cy, r, state, t);
      drawCheeks(ctx, cx, cy, r);
      // Nose
      ctx.fillStyle = "#333";
      ellipse(ctx, cx, cy + r * 0.07, r * 0.07, r * 0.05);
    },
    drawExtras(ctx, cx, cy, r, t) {
      // Floppy ears
      ctx.fillStyle = "#a06830";
      const earWag = Math.sin(t * 2) * 0.1;
      ctx.save();
      ctx.translate(cx - r * 0.55, cy - r * 0.35);
      ctx.rotate(-0.4 + earWag);
      ellipse(ctx, 0, 0, r * 0.18, r * 0.35);
      ctx.restore();
      ctx.save();
      ctx.translate(cx + r * 0.55, cy - r * 0.35);
      ctx.rotate(0.4 - earWag);
      ellipse(ctx, 0, 0, r * 0.18, r * 0.35);
      ctx.restore();
      // Tail
      ctx.strokeStyle = "#a06830";
      ctx.lineWidth = r * 0.08;
      ctx.lineCap = "round";
      const tailWag = Math.sin(t * 5) * 0.4;
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.7, cy + r * 0.1);
      ctx.quadraticCurveTo(cx + r * 1.0, cy - r * 0.3 + tailWag * r * 0.3, cx + r * 0.85, cy - r * 0.5);
      ctx.stroke();
    }
  },
  cat: {
    bodyColor: "#888", bodyColor2: "#bbb",
    drawBody(ctx, cx, cy, r) {
      ctx.fillStyle = this.bodyColor;
      ellipse(ctx, cx, cy, r * 0.95, r * 0.9);
      ctx.fillStyle = this.bodyColor2!;
      ellipse(ctx, cx, cy + r * 0.2, r * 0.6, r * 0.55);
    },
    drawFace(ctx, cx, cy, r, t, state) {
      // Cat eyes (vertical slits)
      const blinkCycle = Math.sin(t * 0.8);
      const blink = state === "sleeping" || blinkCycle > 0.95;
      const eyeSpacing = r * 0.25;
      const eyeY = cy - r * 0.08;
      if (blink) {
        ctx.strokeStyle = "#2a2";
        ctx.lineWidth = r * 0.04;
        for (const dx of [-eyeSpacing, eyeSpacing]) {
          ctx.beginPath();
          ctx.arc(cx + dx, eyeY, r * 0.08, 0.2, Math.PI - 0.2);
          ctx.stroke();
        }
      } else {
        for (const dx of [-eyeSpacing, eyeSpacing]) {
          ctx.fillStyle = "#4a4";
          ellipse(ctx, cx + dx, eyeY, r * 0.09, r * 0.1);
          ctx.fillStyle = "#111";
          ellipse(ctx, cx + dx, eyeY, r * 0.03, r * 0.08);
        }
      }
      drawMouth(ctx, cx, cy, r, state, t);
      // Whiskers
      ctx.strokeStyle = "#555";
      ctx.lineWidth = r * 0.015;
      for (const side of [-1, 1]) {
        for (const angle of [-0.15, 0, 0.15]) {
          ctx.beginPath();
          ctx.moveTo(cx + side * r * 0.15, cy + r * 0.12);
          ctx.lineTo(cx + side * r * 0.55, cy + r * 0.12 + angle * r);
          ctx.stroke();
        }
      }
    },
    drawExtras(ctx, cx, cy, r) {
      // Pointed ears
      ctx.fillStyle = "#888";
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + side * r * 0.25, cy - r * 0.7);
        ctx.lineTo(cx + side * r * 0.5, cy - r * 1.05);
        ctx.lineTo(cx + side * r * 0.55, cy - r * 0.6);
        ctx.closePath();
        ctx.fill();
        // Inner ear
        ctx.fillStyle = "#d8a";
        ctx.beginPath();
        ctx.moveTo(cx + side * r * 0.3, cy - r * 0.72);
        ctx.lineTo(cx + side * r * 0.46, cy - r * 0.95);
        ctx.lineTo(cx + side * r * 0.5, cy - r * 0.65);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#888";
      }
      // Tail
      ctx.strokeStyle = "#888";
      ctx.lineWidth = r * 0.08;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.7, cy + r * 0.2);
      ctx.bezierCurveTo(cx + r * 1.1, cy, cx + r * 1.0, cy - r * 0.6, cx + r * 0.8, cy - r * 0.5);
      ctx.stroke();
    }
  },
  hamster: {
    bodyColor: "#e8b060", bodyColor2: "#f5deb3",
    drawBody(ctx, cx, cy, r) {
      ctx.fillStyle = this.bodyColor;
      ellipse(ctx, cx, cy, r, r * 0.95);
      ctx.fillStyle = this.bodyColor2!;
      ellipse(ctx, cx, cy + r * 0.15, r * 0.7, r * 0.65);
    },
    drawFace(ctx, cx, cy, r, t, state) {
      drawEyes(ctx, cx, cy, r, t, state);
      drawMouth(ctx, cx, cy, r, state, t);
      // Big cheeks
      ctx.fillStyle = "rgba(255, 180, 140, 0.5)";
      ellipse(ctx, cx - r * 0.35, cy + r * 0.1, r * 0.18, r * 0.15);
      ellipse(ctx, cx + r * 0.35, cy + r * 0.1, r * 0.18, r * 0.15);
      if (state === "eating") {
        // Puffed cheeks
        ctx.fillStyle = "rgba(255, 180, 140, 0.6)";
        ellipse(ctx, cx - r * 0.38, cy + r * 0.12, r * 0.22, r * 0.18);
        ellipse(ctx, cx + r * 0.38, cy + r * 0.12, r * 0.22, r * 0.18);
      }
    },
    drawExtras(ctx, cx, cy, r) {
      // Round ears
      ctx.fillStyle = "#d49040";
      circle(ctx, cx - r * 0.55, cy - r * 0.6, r * 0.2);
      circle(ctx, cx + r * 0.55, cy - r * 0.6, r * 0.2);
      ctx.fillStyle = "#f0c0a0";
      circle(ctx, cx - r * 0.55, cy - r * 0.6, r * 0.12);
      circle(ctx, cx + r * 0.55, cy - r * 0.6, r * 0.12);
    }
  },
  rabbit: {
    bodyColor: "#e8e0d8", bodyColor2: "#fff",
    drawBody(ctx, cx, cy, r) {
      ctx.fillStyle = this.bodyColor;
      ellipse(ctx, cx, cy, r * 0.85, r * 0.9);
      ctx.fillStyle = this.bodyColor2!;
      ellipse(ctx, cx, cy + r * 0.2, r * 0.55, r * 0.55);
    },
    drawFace(ctx, cx, cy, r, t, state) {
      drawEyes(ctx, cx, cy, r, t, state, "#633");
      drawMouth(ctx, cx, cy, r, state, t);
      drawCheeks(ctx, cx, cy, r);
      // Y-shaped nose
      ctx.fillStyle = "#d8a";
      ellipse(ctx, cx, cy + r * 0.06, r * 0.06, r * 0.04);
    },
    drawExtras(ctx, cx, cy, r, t) {
      // Long ears
      const earTwitch = Math.sin(t * 3) * 0.08;
      ctx.fillStyle = "#e0d8d0";
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(cx + side * r * 0.2, cy - r * 0.75);
        ctx.rotate(side * (0.15 + earTwitch));
        ellipse(ctx, 0, -r * 0.4, r * 0.14, r * 0.45);
        ctx.fillStyle = "#f0b0b0";
        ellipse(ctx, 0, -r * 0.4, r * 0.08, r * 0.35);
        ctx.fillStyle = "#e0d8d0";
        ctx.restore();
      }
    }
  },
  frog: {
    bodyColor: "#4a4", bodyColor2: "#8c8",
    drawBody(ctx, cx, cy, r) {
      ctx.fillStyle = "#5b5";
      ellipse(ctx, cx, cy, r * 1.05, r * 0.8);
      ctx.fillStyle = "#9d9";
      ellipse(ctx, cx, cy + r * 0.15, r * 0.7, r * 0.5);
    },
    drawFace(ctx, cx, cy, r, t, state) {
      // Big bulgy eyes on top
      const blinkCycle = Math.sin(t * 0.8);
      const blink = state === "sleeping" || blinkCycle > 0.95;
      for (const side of [-1, 1]) {
        const ex = cx + side * r * 0.35;
        const ey = cy - r * 0.45;
        ctx.fillStyle = "#5b5";
        circle(ctx, ex, ey, r * 0.2);
        if (blink) {
          ctx.strokeStyle = "#222";
          ctx.lineWidth = r * 0.03;
          ctx.beginPath();
          ctx.arc(ex, ey, r * 0.1, 0.2, Math.PI - 0.2);
          ctx.stroke();
        } else {
          ctx.fillStyle = "#fff";
          circle(ctx, ex, ey, r * 0.14);
          ctx.fillStyle = "#111";
          circle(ctx, ex, ey, r * 0.07);
        }
      }
      // Wide mouth
      if (state === "eating") {
        ctx.fillStyle = "#c44";
        ellipse(ctx, cx, cy + r * 0.2, r * 0.3, Math.abs(Math.sin(t * 6)) * r * 0.15 + r * 0.02);
      } else {
        ctx.strokeStyle = "#333";
        ctx.lineWidth = r * 0.03;
        ctx.beginPath();
        ctx.arc(cx, cy + r * 0.05, r * 0.3, 0.15, Math.PI - 0.15);
        ctx.stroke();
      }
    },
    drawExtras() {}
  },
  lion: {
    bodyColor: "#d4a030", bodyColor2: "#f0d070",
    drawBody(ctx, cx, cy, r) {
      // Mane first (behind body)
      ctx.fillStyle = "#b07020";
      const spikes = 14;
      for (let i = 0; i < spikes; i++) {
        const angle = (i / spikes) * Math.PI * 2;
        const sx = cx + Math.cos(angle) * r * 1.15;
        const sy = cy - r * 0.1 + Math.sin(angle) * r * 1.1;
        circle(ctx, sx, sy, r * 0.25);
      }
      ctx.fillStyle = "#d4a030";
      ellipse(ctx, cx, cy, r * 0.9, r * 0.85);
      ctx.fillStyle = "#f0d070";
      ellipse(ctx, cx, cy + r * 0.2, r * 0.55, r * 0.5);
    },
    drawFace(ctx, cx, cy, r, t, state) {
      drawEyes(ctx, cx, cy, r, t, state);
      // Nose
      ctx.fillStyle = "#333";
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.06, cy + r * 0.05);
      ctx.lineTo(cx + r * 0.06, cy + r * 0.05);
      ctx.lineTo(cx, cy + r * 0.12);
      ctx.closePath();
      ctx.fill();
      drawMouth(ctx, cx, cy, r, state, t);
    },
    drawExtras(ctx, cx, cy, r, t) {
      // Tail with tuft
      ctx.strokeStyle = "#d4a030";
      ctx.lineWidth = r * 0.06;
      ctx.lineCap = "round";
      const tw = Math.sin(t * 3) * 0.3;
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.7, cy + r * 0.15);
      ctx.quadraticCurveTo(cx + r * 1.1, cy - r * 0.1 + tw * r * 0.2, cx + r * 0.95, cy - r * 0.4);
      ctx.stroke();
      ctx.fillStyle = "#b07020";
      circle(ctx, cx + r * 0.95, cy - r * 0.4, r * 0.1);
    }
  },
  panda: {
    bodyColor: "#f5f5f5", bodyColor2: "#fff",
    drawBody(ctx, cx, cy, r) {
      ctx.fillStyle = "#f5f5f5";
      ellipse(ctx, cx, cy, r, r * 0.95);
      ctx.fillStyle = "#fff";
      ellipse(ctx, cx, cy + r * 0.15, r * 0.65, r * 0.6);
    },
    drawFace(ctx, cx, cy, r, t, state) {
      // Dark eye patches
      ctx.fillStyle = "#222";
      ellipse(ctx, cx - r * 0.25, cy - r * 0.1, r * 0.17, r * 0.15);
      ellipse(ctx, cx + r * 0.25, cy - r * 0.1, r * 0.17, r * 0.15);
      // Eyes inside patches
      const blink = state === "sleeping" || Math.sin(t * 0.8) > 0.95;
      if (blink) {
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = r * 0.03;
        for (const dx of [-r * 0.25, r * 0.25]) {
          ctx.beginPath();
          ctx.arc(cx + dx, cy - r * 0.1, r * 0.06, 0.2, Math.PI - 0.2);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = "#fff";
        circle(ctx, cx - r * 0.25, cy - r * 0.1, r * 0.08);
        circle(ctx, cx + r * 0.25, cy - r * 0.1, r * 0.08);
        ctx.fillStyle = "#111";
        circle(ctx, cx - r * 0.25, cy - r * 0.1, r * 0.04);
        circle(ctx, cx + r * 0.25, cy - r * 0.1, r * 0.04);
      }
      ctx.fillStyle = "#222";
      ellipse(ctx, cx, cy + r * 0.08, r * 0.07, r * 0.05);
      drawMouth(ctx, cx, cy, r, state, t);
    },
    drawExtras(ctx, cx, cy, r) {
      // Round dark ears
      ctx.fillStyle = "#222";
      circle(ctx, cx - r * 0.6, cy - r * 0.6, r * 0.2);
      circle(ctx, cx + r * 0.6, cy - r * 0.6, r * 0.2);
    }
  },
  penguin: {
    bodyColor: "#2a2a3a", bodyColor2: "#f5f5f5",
    drawBody(ctx, cx, cy, r) {
      ctx.fillStyle = "#2a2a3a";
      ellipse(ctx, cx, cy, r * 0.8, r);
      ctx.fillStyle = "#f5f5f5";
      ellipse(ctx, cx, cy + r * 0.15, r * 0.55, r * 0.7);
    },
    drawFace(ctx, cx, cy, r, t, state) {
      drawEyes(ctx, cx, cy, r, t, state);
      // Orange beak
      ctx.fillStyle = "#f90";
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.08, cy + r * 0.05);
      ctx.lineTo(cx + r * 0.08, cy + r * 0.05);
      ctx.lineTo(cx, cy + r * 0.18);
      ctx.closePath();
      ctx.fill();
      drawCheeks(ctx, cx, cy, r);
    },
    drawExtras(ctx, cx, cy, r, t) {
      // Flippers
      const flapAngle = Math.sin(t * 3) * 0.15;
      ctx.fillStyle = "#2a2a3a";
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(cx + side * r * 0.65, cy - r * 0.1);
        ctx.rotate(side * (0.3 + flapAngle));
        ellipse(ctx, 0, r * 0.2, r * 0.12, r * 0.3);
        ctx.restore();
      }
      // Feet
      ctx.fillStyle = "#f90";
      ellipse(ctx, cx - r * 0.2, cy + r * 0.85, r * 0.15, r * 0.06);
      ellipse(ctx, cx + r * 0.2, cy + r * 0.85, r * 0.15, r * 0.06);
    }
  },
  fox: {
    bodyColor: "#e06020", bodyColor2: "#f8e8d0",
    drawBody(ctx, cx, cy, r) {
      ctx.fillStyle = "#e06020";
      ellipse(ctx, cx, cy, r * 0.9, r * 0.88);
      ctx.fillStyle = "#f8e8d0";
      ellipse(ctx, cx, cy + r * 0.2, r * 0.55, r * 0.5);
    },
    drawFace(ctx, cx, cy, r, t, state) {
      drawEyes(ctx, cx, cy, r, t, state);
      ctx.fillStyle = "#222";
      ellipse(ctx, cx, cy + r * 0.07, r * 0.06, r * 0.04);
      drawMouth(ctx, cx, cy, r, state, t);
      drawCheeks(ctx, cx, cy, r);
    },
    drawExtras(ctx, cx, cy, r, t) {
      // Big pointed ears
      ctx.fillStyle = "#e06020";
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + side * r * 0.2, cy - r * 0.65);
        ctx.lineTo(cx + side * r * 0.5, cy - r * 1.1);
        ctx.lineTo(cx + side * r * 0.6, cy - r * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#f8e8d0";
        ctx.beginPath();
        ctx.moveTo(cx + side * r * 0.28, cy - r * 0.68);
        ctx.lineTo(cx + side * r * 0.46, cy - r * 1.0);
        ctx.lineTo(cx + side * r * 0.54, cy - r * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#e06020";
      }
      // Big fluffy tail
      ctx.fillStyle = "#e06020";
      const tw = Math.sin(t * 2) * 0.2;
      ctx.save();
      ctx.translate(cx + r * 0.65, cy + r * 0.3);
      ctx.rotate(tw);
      ellipse(ctx, r * 0.2, -r * 0.1, r * 0.2, r * 0.4);
      ctx.fillStyle = "#fff";
      ellipse(ctx, r * 0.22, r * 0.15, r * 0.1, r * 0.15);
      ctx.restore();
    }
  },
  dragon: {
    bodyColor: "#6a3", bodyColor2: "#8d5",
    drawBody(ctx, cx, cy, r) {
      ctx.fillStyle = "#5a8040";
      ellipse(ctx, cx, cy, r * 0.9, r * 0.88);
      ctx.fillStyle = "#a0c060";
      ellipse(ctx, cx, cy + r * 0.2, r * 0.55, r * 0.55);
    },
    drawFace(ctx, cx, cy, r, t, state) {
      // Fierce eyes (reptilian)
      const blink = state === "sleeping" || Math.sin(t * 0.8) > 0.95;
      for (const side of [-1, 1]) {
        const ex = cx + side * r * 0.25;
        const ey = cy - r * 0.08;
        if (blink) {
          ctx.strokeStyle = "#fa0";
          ctx.lineWidth = r * 0.04;
          ctx.beginPath();
          ctx.arc(ex, ey, r * 0.08, 0.2, Math.PI - 0.2);
          ctx.stroke();
        } else {
          ctx.fillStyle = "#fa0";
          ellipse(ctx, ex, ey, r * 0.1, r * 0.1);
          ctx.fillStyle = "#111";
          ellipse(ctx, ex, ey, r * 0.03, r * 0.08);
        }
      }
      // Nostrils
      ctx.fillStyle = "#333";
      circle(ctx, cx - r * 0.06, cy + r * 0.1, r * 0.03);
      circle(ctx, cx + r * 0.06, cy + r * 0.1, r * 0.03);
      drawMouth(ctx, cx, cy, r, state, t);
      // Fire breath when eating
      if (state === "eating") {
        const flicker = Math.sin(t * 12) * 0.5 + 0.5;
        ctx.fillStyle = `rgba(255, ${100 + flicker * 100}, 0, ${0.4 + flicker * 0.3})`;
        ellipse(ctx, cx, cy + r * 0.45, r * 0.2 + flicker * r * 0.1, r * 0.15);
      }
    },
    drawExtras(ctx, cx, cy, r, t) {
      // Horns
      ctx.fillStyle = "#665";
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + side * r * 0.2, cy - r * 0.7);
        ctx.lineTo(cx + side * r * 0.35, cy - r * 1.1);
        ctx.lineTo(cx + side * r * 0.4, cy - r * 0.65);
        ctx.closePath();
        ctx.fill();
      }
      // Wings
      ctx.fillStyle = "rgba(90, 128, 64, 0.6)";
      const wingFlap = Math.sin(t * 2.5) * 0.2;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(cx + side * r * 0.7, cy - r * 0.2);
        ctx.rotate(side * (0.6 + wingFlap));
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(side * r * 0.5, -r * 0.5, side * r * 0.3, -r * 0.1);
        ctx.quadraticCurveTo(side * r * 0.2, r * 0.1, 0, 0);
        ctx.fill();
        ctx.restore();
      }
      // Spiky spine
      ctx.fillStyle = "#4a6530";
      for (let i = 0; i < 5; i++) {
        const sx = cx + (i - 2) * r * 0.15;
        const sy = cy - r * 0.8 + Math.abs(i - 2) * r * 0.08;
        ctx.beginPath();
        ctx.moveTo(sx - r * 0.04, sy + r * 0.06);
        ctx.lineTo(sx, sy - r * 0.1);
        ctx.lineTo(sx + r * 0.04, sy + r * 0.06);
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
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx2d.scale(dpr, dpr);
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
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
