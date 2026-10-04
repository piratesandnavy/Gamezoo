// Neon Checkers core logic: multi-jump chains, mandatory captures, minimax AI.
export type Piece = null | "w" | "b" | "W" | "B";
export type Board = Piece[][];
export type Sq = [number, number];
export interface Move { path: Sq[]; captures: Sq[]; promotes: boolean }

export function initBoard(): Board {
  const b: Board = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 1) b[r][c] = "b";
  for (let r = 5; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 1) b[r][c] = "w";
  return b;
}

export const isWhite = (p: Piece) => p === "w" || p === "W";
export const isBlack = (p: Piece) => p === "b" || p === "B";
const own = (p: Piece, white: boolean) => (white ? isWhite(p) : isBlack(p));
const inB = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8;

function dirsFor(p: Piece): number[] {
  if (p === "W" || p === "B") return [-1, 1];
  return isWhite(p) ? [-1] : [1];
}

function jumpChains(b: Board, r: number, c: number, p: Piece, path: Sq[], caps: Sq[], out: Move[]) {
  const white = isWhite(p);
  let extended = false;
  for (const dr of dirsFor(p)) for (const dc of [-1, 1]) {
    const mr = r + dr, mc = c + dc, jr = r + 2 * dr, jc = c + 2 * dc;
    if (!inB(jr, jc) || b[jr][jc] !== null) continue;
    const mid = b[mr][mc];
    if (!mid || own(mid, white) || caps.some(([a, d]) => a === mr && d === mc)) continue;
    extended = true;
    const promotes = (p === "w" && jr === 0) || (p === "b" && jr === 7);
    const nb = b.map((row) => [...row]);
    nb[r][c] = null; nb[jr][jc] = p;
    const np: Sq[] = [...path, [jr, jc]], nc: Sq[] = [...caps, [mr, mc]];
    if (promotes) out.push({ path: np, captures: nc, promotes: true }); // crowning ends the turn
    else jumpChains(nb, jr, jc, p, np, nc, out);
  }
  if (!extended && caps.length > 0) out.push({ path, captures: caps, promotes: false });
}

/** All legal moves for a side. Captures are mandatory. */
export function legalMoves(b: Board, white: boolean, mandatoryJump = true): Move[] {
  const jumps: Move[] = [], steps: Move[] = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = b[r][c];
    if (!own(p, white)) continue;
    jumpChains(b, r, c, p, [[r, c]], [], jumps);
    for (const dr of dirsFor(p)) for (const dc of [-1, 1]) {
      const nr = r + dr, nc = c + dc;
      if (inB(nr, nc) && b[nr][nc] === null)
        steps.push({ path: [[r, c], [nr, nc]], captures: [], promotes: (p === "w" && nr === 0) || (p === "b" && nr === 7) });
    }
  }
  if (!mandatoryJump) return [...jumps, ...steps];
  return jumps.length ? jumps : steps;
}

export function applyMove(b: Board, m: Move): Board {
  const nb = b.map((row) => [...row]);
  const [fr, fc] = m.path[0], [tr, tc] = m.path[m.path.length - 1];
  let p = nb[fr][fc];
  nb[fr][fc] = null;
  for (const [r, c] of m.captures) nb[r][c] = null;
  if (m.promotes) p = p === "w" ? "W" : "B";
  nb[tr][tc] = p;
  return nb;
}

export function count(b: Board) {
  let w = 0, k = 0;
  for (const row of b) for (const p of row) { if (isWhite(p)) w++; else if (isBlack(p)) k++; }
  return { white: w, black: k };
}

// Positive = good for black (AI)
function evaluate(b: Board): number {
  let s = 0;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = b[r][c];
    if (!p) continue;
    const center = c >= 2 && c <= 5 && r >= 2 && r <= 5 ? 6 : 0;
    if (p === "b") s += 100 + r * 5 + center + (r === 0 ? 8 : 0);
    else if (p === "B") s += 175 + center;
    else if (p === "w") s -= 100 + (7 - r) * 5 + center + (r === 7 ? 8 : 0);
    else s -= 175 + center;
  }
  return s;
}

function minimax(b: Board, depth: number, alpha: number, beta: number, black: boolean, mj: boolean): number {
  const moves = legalMoves(b, !black, mj);
  if (moves.length === 0) return black ? -100000 - depth : 100000 + depth;
  if (depth === 0) return evaluate(b);
  if (black) {
    let best = -Infinity;
    for (const m of moves) {
      best = Math.max(best, minimax(applyMove(b, m), depth - 1, alpha, beta, false, mj));
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = Infinity;
  for (const m of moves) {
    best = Math.min(best, minimax(applyMove(b, m), depth - 1, alpha, beta, true, mj));
    beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

export const AI_DEPTH = { chill: 0, normal: 1, hard: 3, insane: 5 } as const;
/** Hard/Insane play official rules (forced captures); Chill/Normal are casual. */
export const isMandatoryJump = (level: AiLevel) => level === "hard" || level === "insane";
export type AiLevel = keyof typeof AI_DEPTH;

export function pickAiMove(b: Board, level: AiLevel): Move | null {
  const mj = isMandatoryJump(level);
  const moves = legalMoves(b, false, mj);
  if (!moves.length) return null;
  if (level === "chill") return moves[Math.floor(Math.random() * moves.length)];
  let bestScore = -Infinity, best: Move[] = [];
  for (const m of moves) {
    const s = minimax(applyMove(b, m), AI_DEPTH[level] - 1, -Infinity, Infinity, false, mj);
    if (s > bestScore) { bestScore = s; best = [m]; } else if (s === bestScore) best.push(m);
  }
  return best[Math.floor(Math.random() * best.length)];
}
