// Backgammon core logic — extracted for testability
// Used by BackgammonGame.tsx

export const TOTAL_PIECES = 15;
export const PLAYER = 1 as const;
export const AI = -1 as const;
export const BAR_PLAYER = 24;
export const BAR_AI = 25;
export const OFF = 26;

export type PieceOwner = typeof PLAYER | typeof AI;

export interface GameState {
  points: number[];
  bar: [number, number];
  off: [number, number];
  dice: number[];
  turn: "player" | "ai";
  selected: number | null;
  validMoves: number[];
  rolled: boolean;
  hits: number;
}

export function initialBoard(): number[] {
  const b = new Array(24).fill(0);
  b[0] = 2; b[11] = 5; b[16] = 3; b[18] = 5;
  b[23] = -2; b[12] = -5; b[7] = -3; b[5] = -5;
  return b;
}

export function newState(): GameState {
  return {
    points: initialBoard(),
    bar: [0, 0],
    off: [0, 0],
    dice: [],
    turn: "player",
    selected: null,
    validMoves: [],
    rolled: false,
    hits: 0,
  };
}

export function allInHome(points: number[], bar: number, who: PieceOwner): boolean {
  if (bar > 0) return false;
  if (who === PLAYER) {
    for (let i = 0; i < 18; i++) if (points[i] > 0) return false;
    return true;
  } else {
    for (let i = 6; i < 24; i++) if (points[i] < 0) return false;
    return true;
  }
}

export function getValidMovesForPiece(
  points: number[], bar: [number, number], off: [number, number],
  from: number, dice: number[], who: PieceOwner
): number[] {
  const moves: number[] = [];
  const uniqueDice = [...new Set(dice)];

  for (const d of uniqueDice) {
    let to: number;
    if (from === BAR_PLAYER) {
      to = d - 1;
    } else if (from === BAR_AI) {
      to = 24 - d;
    } else {
      to = who === PLAYER ? from + d : from - d;
    }

    // Bearing off
    if (who === PLAYER && allInHome(points, bar[0], PLAYER)) {
      if (from !== BAR_PLAYER && from >= 18) {
        if (to >= 24) {
          if (to === 24) { moves.push(OFF); continue; }
          let farthest = true;
          for (let i = 18; i < from; i++) if (points[i] > 0) { farthest = false; break; }
          if (farthest) { moves.push(OFF); continue; }
        }
      }
    }
    if (who === AI && allInHome(points, bar[1], AI)) {
      if (from !== BAR_AI && from < 6) {
        if (to < 0) {
          if (to === -1) { moves.push(OFF); continue; }
          let farthest = true;
          for (let i = 5; i > from; i--) if (points[i] < 0) { farthest = false; break; }
          if (farthest) { moves.push(OFF); continue; }
        }
      }
    }

    if (to < 0 || to > 23) continue;

    if (who === PLAYER && points[to] < -1) continue;
    if (who === AI && points[to] > 1) continue;

    moves.push(to);
  }
  return [...new Set(moves)];
}

/** Apply a move — pure logic version (no sound effects) */
export function applyMovePure(
  state: GameState, from: number, to: number, who: PieceOwner
): GameState {
  const s: GameState = {
    ...state,
    points: [...state.points],
    bar: [...state.bar] as [number, number],
    off: [...state.off] as [number, number],
    dice: [...state.dice],
    selected: null,
    validMoves: [],
  };

  let dieUsed = 0;
  if (to === OFF) {
    if (who === PLAYER) {
      const dist = 24 - from;
      const sorted = [...s.dice].sort((a, b) => a - b);
      dieUsed = sorted.find(d => d >= dist) || sorted[sorted.length - 1];
    } else {
      const dist = from + 1;
      const sorted = [...s.dice].sort((a, b) => a - b);
      dieUsed = sorted.find(d => d >= dist) || sorted[sorted.length - 1];
    }
  } else if (from === BAR_PLAYER) {
    dieUsed = to + 1;
  } else if (from === BAR_AI) {
    dieUsed = 24 - to;
  } else {
    dieUsed = Math.abs(to - from);
  }

  const dIdx = s.dice.indexOf(dieUsed);
  if (dIdx !== -1) s.dice.splice(dIdx, 1);

  if (from === BAR_PLAYER) {
    s.bar[0]--;
  } else if (from === BAR_AI) {
    s.bar[1]--;
  } else {
    s.points[from] += who === PLAYER ? -1 : 1;
  }

  if (to === OFF) {
    if (who === PLAYER) s.off[0]++;
    else s.off[1]++;
  } else {
    if (who === PLAYER && s.points[to] === -1) {
      s.points[to] = 0;
      s.bar[1]++;
      s.hits++;
    } else if (who === AI && s.points[to] === 1) {
      s.points[to] = 0;
      s.bar[0]++;
      s.hits++;
    }
    s.points[to] += who === PLAYER ? 1 : -1;
  }

  return s;
}

export function hasAnyMove(
  points: number[], bar: [number, number], off: [number, number],
  dice: number[], who: PieceOwner
): boolean {
  if (dice.length === 0) return false;
  if (who === PLAYER && bar[0] > 0) {
    return getValidMovesForPiece(points, bar, off, BAR_PLAYER, dice, PLAYER).length > 0;
  }
  if (who === AI && bar[1] > 0) {
    return getValidMovesForPiece(points, bar, off, BAR_AI, dice, AI).length > 0;
  }
  for (let i = 0; i < 24; i++) {
    if (who === PLAYER && points[i] > 0) {
      if (getValidMovesForPiece(points, bar, off, i, dice, PLAYER).length > 0) return true;
    }
    if (who === AI && points[i] < 0) {
      if (getValidMovesForPiece(points, bar, off, i, dice, AI).length > 0) return true;
    }
  }
  return false;
}
