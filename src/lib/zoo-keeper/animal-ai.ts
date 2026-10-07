/**
 * Pure state machine for a single zoo animal.
 * No React. Called per RAF tick from ZooAnimal.
 *
 *   WANDER → IDLE → WANDER → ... → NEED → REACT → WANDER
 */
import type { NeedKey } from "./zoo-config";

export type ZooAnimalState = "wander" | "idle" | "need" | "react" | "leaving";

export interface ExhibitInfo {
  petId: string; ownerId: string; ownerName: string; name: string; species: string;
  stage: string; duelRating: number; streak: number; isMine: boolean;
}

export interface ZooAnimalRuntime {
  id: string;
  /** Set when this is a real player's pet on loan to the zoo. */
  exhibit?: ExhibitInfo;
  speciesId: string;
  emoji: string;
  rarity: string;
  tier: "free" | "pro" | "ultra";
  /** Position along the path, 0..1 (1 = right edge). */
  x: number;
  /** Target along path. */
  targetX: number;
  /** Walking direction sign: -1 (left) | 1 (right). */
  facing: 1 | -1;
  /** Speed multiplier from species. */
  speedMul: number;
  state: ZooAnimalState;
  /** ms remaining in the current state. */
  stateRemaining: number;
  /** Seconds since last care action (drives need timer). */
  uncaredSeconds: number;
  /** Active need bubble or null. */
  need: NeedKey | null;
  /** ms since this animal was spawned. */
  age: number;
  /** Animation phase for bobbing. */
  bob: number;
}

const NEED_THRESHOLD_S = 25; // first bubble after ~25s of no care
const LEAVE_THRESHOLD_S = 180; // 3 minutes of need = walk to shelter
const BASE_SPEED = 0.06; // fraction of path per second at speedMul=1

function pickNeed(): NeedKey {
  const pool: NeedKey[] = ["feed", "wash", "play", "sleep"];
  return pool[Math.floor(Math.random() * pool.length)];
}

function pickWanderTarget(currentX: number): number {
  // Pick a target at least 0.15 away from current position.
  let attempts = 0;
  while (attempts++ < 6) {
    const t = Math.random();
    if (Math.abs(t - currentX) > 0.15) return t;
  }
  return currentX > 0.5 ? 0.1 : 0.9;
}

/**
 * Advance an animal by `dt` milliseconds. Returns a new runtime object
 * (mutates safely via spread to keep React-ish ergonomics).
 */
export function tickAnimal(a: ZooAnimalRuntime, dt: number): ZooAnimalRuntime {
  const next = { ...a };
  next.age += dt;
  next.bob += dt * 0.005;
  next.stateRemaining -= dt;

  // Track uncared time only when not actively reacting/leaving.
  if (next.state !== "react" && next.state !== "leaving") {
    next.uncaredSeconds += dt / 1000;
  }

  // Promote uncared → need bubble
  if (next.uncaredSeconds > NEED_THRESHOLD_S && !next.need && next.state !== "react") {
    next.need = pickNeed();
  }

  // 3 min of unmet need → walk to shelter
  if (next.uncaredSeconds > LEAVE_THRESHOLD_S && next.state !== "leaving") {
    next.state = "leaving";
    next.targetX = 1.05;
    next.facing = 1;
    next.stateRemaining = 8000;
  }

  switch (next.state) {
    case "wander": {
      const dir = next.targetX - next.x;
      const step = BASE_SPEED * next.speedMul * (dt / 1000);
      if (Math.abs(dir) <= step) {
        next.x = next.targetX;
        next.state = "idle";
        next.stateRemaining = 1500 + Math.random() * 3500;
      } else {
        next.x += Math.sign(dir) * step;
        next.facing = dir >= 0 ? 1 : -1;
      }
      break;
    }
    case "idle": {
      if (next.stateRemaining <= 0) {
        next.targetX = pickWanderTarget(next.x);
        next.state = "wander";
      }
      break;
    }
    case "need": {
      // Cosmetic state — reusing idle logic for now
      if (next.stateRemaining <= 0) {
        next.state = "idle";
        next.stateRemaining = 2000;
      }
      break;
    }
    case "react": {
      if (next.stateRemaining <= 0) {
        next.state = "idle";
        next.stateRemaining = 1500;
      }
      break;
    }
    case "leaving": {
      const step = BASE_SPEED * next.speedMul * (dt / 1000);
      next.x += step;
      // ZooAnimal will detect x > 1.04 and despawn.
      break;
    }
  }

  return next;
}

export function applyCare(a: ZooAnimalRuntime, action: NeedKey): ZooAnimalRuntime {
  return {
    ...a,
    state: "react",
    stateRemaining: 1500,
    uncaredSeconds: 0,
    need: null,
  };
}

export function makeAnimal(
  id: string,
  speciesId: string,
  emoji: string,
  rarity: string,
  tier: "free" | "pro" | "ultra",
  speedMul: number,
): ZooAnimalRuntime {
  const x = Math.random() * 0.9 + 0.05;
  return {
    id,
    speciesId,
    emoji,
    rarity,
    tier,
    x,
    targetX: pickWanderTarget(x),
    facing: 1,
    speedMul,
    state: "wander",
    stateRemaining: 0,
    uncaredSeconds: Math.random() * 8, // stagger first needs
    need: null,
    age: 0,
    bob: Math.random() * 6,
  };
}
