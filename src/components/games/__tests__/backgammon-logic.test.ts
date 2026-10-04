import { describe, it, expect } from "vitest";
import {
  PLAYER, AI, BAR_PLAYER, BAR_AI, OFF,
  initialBoard, newState, allInHome,
  getValidMovesForPiece, applyMovePure, hasAnyMove, getLegalTurnMoves,
  type GameState,
} from "@/lib/backgammon-logic";

// Helper to create a blank board
function emptyBoard(): number[] {
  return new Array(24).fill(0);
}

function makeState(overrides: Partial<GameState>): GameState {
  return { ...newState(), ...overrides };
}

describe("Backgammon Logic", () => {
  describe("initialBoard", () => {
    it("places 15 player and 15 AI pieces", () => {
      const b = initialBoard();
      const playerCount = b.filter(v => v > 0).reduce((s, v) => s + v, 0);
      const aiCount = b.filter(v => v < 0).reduce((s, v) => s + Math.abs(v), 0);
      expect(playerCount).toBe(15);
      expect(aiCount).toBe(15);
    });

    it("matches standard backgammon starting positions", () => {
      const b = initialBoard();
      expect(b[0]).toBe(2);   // point 1: 2 player
      expect(b[11]).toBe(5);  // point 12: 5 player
      expect(b[16]).toBe(3);  // point 17: 3 player
      expect(b[18]).toBe(5);  // point 19: 5 player
      expect(b[23]).toBe(-2); // point 24: 2 AI
      expect(b[12]).toBe(-5); // point 13: 5 AI
      expect(b[7]).toBe(-3);  // point 8: 3 AI
      expect(b[5]).toBe(-5);  // point 6: 5 AI
    });
  });

  describe("allInHome", () => {
    it("returns false when player has pieces outside home board", () => {
      const b = emptyBoard();
      b[0] = 1; // point 1, outside player home (18-23)
      expect(allInHome(b, 0, PLAYER)).toBe(false);
    });

    it("returns true when all player pieces are in home board (18-23)", () => {
      const b = emptyBoard();
      b[18] = 3; b[20] = 5; b[22] = 7;
      expect(allInHome(b, 0, PLAYER)).toBe(true);
    });

    it("returns false when player has pieces on bar", () => {
      const b = emptyBoard();
      b[20] = 5;
      expect(allInHome(b, 1, PLAYER)).toBe(false);
    });

    it("returns true when all AI pieces are in AI home board (0-5)", () => {
      const b = emptyBoard();
      b[0] = -3; b[3] = -5; b[5] = -7;
      expect(allInHome(b, 0, AI)).toBe(true);
    });

    it("returns false when AI has pieces outside its home", () => {
      const b = emptyBoard();
      b[0] = -3; b[10] = -1;
      expect(allInHome(b, 0, AI)).toBe(false);
    });
  });

  describe("getValidMovesForPiece — basic movement", () => {
    it("player can move forward by die value", () => {
      const b = emptyBoard();
      b[0] = 1;
      const moves = getValidMovesForPiece(b, [0, 0], [0, 0], 0, [3], PLAYER);
      expect(moves).toContain(3);
    });

    it("player cannot land on 2+ AI pieces", () => {
      const b = emptyBoard();
      b[0] = 1; b[3] = -2;
      const moves = getValidMovesForPiece(b, [0, 0], [0, 0], 0, [3], PLAYER);
      expect(moves).not.toContain(3);
    });

    it("player CAN land on 1 AI piece (hit)", () => {
      const b = emptyBoard();
      b[0] = 1; b[3] = -1;
      const moves = getValidMovesForPiece(b, [0, 0], [0, 0], 0, [3], PLAYER);
      expect(moves).toContain(3);
    });

    it("AI moves in reverse direction", () => {
      const b = emptyBoard();
      b[10] = -1;
      const moves = getValidMovesForPiece(b, [0, 0], [0, 0], 10, [4], AI);
      expect(moves).toContain(6); // 10 - 4 = 6
    });

    it("returns moves for each unique die value", () => {
      const b = emptyBoard();
      b[5] = 1;
      const moves = getValidMovesForPiece(b, [0, 0], [0, 0], 5, [2, 4], PLAYER);
      expect(moves).toContain(7);  // 5+2
      expect(moves).toContain(9);  // 5+4
    });

    it("doubles give same value (deduped)", () => {
      const b = emptyBoard();
      b[5] = 1;
      const moves = getValidMovesForPiece(b, [0, 0], [0, 0], 5, [3, 3, 3, 3], PLAYER);
      expect(moves).toEqual([8]); // only 5+3
    });
  });

  describe("getValidMovesForPiece — bar re-entry", () => {
    it("player enters from bar at die-1 index", () => {
      const b = emptyBoard();
      const moves = getValidMovesForPiece(b, [1, 0], [0, 0], BAR_PLAYER, [3], PLAYER);
      expect(moves).toContain(2); // die 3 → index 2
    });

    it("player cannot enter bar if target has 2+ AI pieces", () => {
      const b = emptyBoard();
      b[2] = -2;
      const moves = getValidMovesForPiece(b, [1, 0], [0, 0], BAR_PLAYER, [3], PLAYER);
      expect(moves).not.toContain(2);
    });

    it("player CAN enter bar onto a single AI piece (hit)", () => {
      const b = emptyBoard();
      b[2] = -1;
      const moves = getValidMovesForPiece(b, [1, 0], [0, 0], BAR_PLAYER, [3], PLAYER);
      expect(moves).toContain(2);
    });

    it("AI enters from bar at 24-die index", () => {
      const b = emptyBoard();
      const moves = getValidMovesForPiece(b, [0, 1], [0, 0], BAR_AI, [2], AI);
      expect(moves).toContain(22); // 24-2 = 22
    });
  });

  describe("getValidMovesForPiece — bearing off", () => {
    it("player can bear off with exact die", () => {
      const b = emptyBoard();
      b[18] = 1; // 24-18 = 6 to bear off
      const moves = getValidMovesForPiece(b, [0, 0], [0, 0], 18, [6], PLAYER);
      expect(moves).toContain(OFF);
    });

    it("player cannot bear off if pieces outside home", () => {
      const b = emptyBoard();
      b[5] = 1; b[20] = 3;
      const moves = getValidMovesForPiece(b, [0, 0], [0, 0], 20, [4], PLAYER);
      expect(moves).not.toContain(OFF);
    });

    it("player can bear off with higher die if piece is farthest back", () => {
      const b = emptyBoard();
      b[21] = 2; // point 22, needs 3 to bear off
      const moves = getValidMovesForPiece(b, [0, 0], [0, 0], 21, [5], PLAYER);
      // 21 + 5 = 26 > 24, and no pieces on 18,19,20 → farthest → can bear off
      expect(moves).toContain(OFF);
    });

    it("player CANNOT bear off with higher die if NOT farthest piece", () => {
      const b = emptyBoard();
      b[19] = 1; b[21] = 1; // piece on 19 is farther back
      const moves = getValidMovesForPiece(b, [0, 0], [0, 0], 21, [5], PLAYER);
      // from=21, checking i from 18 to 20 (i < from=21). b[19]=1 → farthest=false
      expect(moves).not.toContain(OFF);
    });

    it("AI can bear off with exact die", () => {
      const b = emptyBoard();
      b[5] = -1; // AI point 6, needs die 6 (from+1=6) → to = 5-6 = -1
      const moves = getValidMovesForPiece(b, [0, 0], [0, 0], 5, [6], AI);
      expect(moves).toContain(OFF);
    });
  });

  describe("applyMovePure — hitting", () => {
    it("hitting sends AI piece to bar", () => {
      const b = emptyBoard();
      b[0] = 1; b[3] = -1;
      const state = makeState({ points: b, dice: [3, 2] });
      const result = applyMovePure(state, 0, 3, PLAYER);
      expect(result.points[0]).toBe(0);  // piece left
      expect(result.points[3]).toBe(1);  // player landed
      expect(result.bar[1]).toBe(1);     // AI piece on bar
      expect(result.hits).toBe(1);
    });

    it("AI hitting sends player piece to bar", () => {
      const b = emptyBoard();
      b[10] = -1; b[6] = 1;
      const state = makeState({ points: b, dice: [4, 2] });
      const result = applyMovePure(state, 10, 6, AI);
      expect(result.points[6]).toBe(-1); // AI landed
      expect(result.bar[0]).toBe(1);     // player on bar
      expect(result.hits).toBe(1);
    });
  });

  describe("applyMovePure — bar re-entry", () => {
    it("player re-enters from bar", () => {
      const b = emptyBoard();
      const state = makeState({ points: b, bar: [1, 0], dice: [4, 2] });
      const result = applyMovePure(state, BAR_PLAYER, 3, PLAYER); // die 4 → index 3
      expect(result.bar[0]).toBe(0);
      expect(result.points[3]).toBe(1);
      expect(result.dice).toEqual([2]); // die 4 consumed
    });

    it("player re-enters from bar and hits AI blot", () => {
      const b = emptyBoard();
      b[3] = -1;
      const state = makeState({ points: b, bar: [1, 0], dice: [4, 2] });
      const result = applyMovePure(state, BAR_PLAYER, 3, PLAYER);
      expect(result.bar[0]).toBe(0);
      expect(result.bar[1]).toBe(1);    // AI sent to bar
      expect(result.points[3]).toBe(1); // player now there
      expect(result.hits).toBe(1);
    });
  });

  describe("applyMovePure — bearing off", () => {
    it("player bears off with exact die", () => {
      const b = emptyBoard();
      b[20] = 1;
      const state = makeState({ points: b, dice: [4, 2] });
      const result = applyMovePure(state, 20, OFF, PLAYER);
      expect(result.off[0]).toBe(1);
      expect(result.points[20]).toBe(0);
      expect(result.dice).toEqual([2]); // die 4 consumed (24-20=4)
    });

    it("player bears off with higher die (farthest piece)", () => {
      const b = emptyBoard();
      b[22] = 1; // needs 2, has die 5
      const state = makeState({ points: b, dice: [5, 1] });
      const result = applyMovePure(state, 22, OFF, PLAYER);
      expect(result.off[0]).toBe(1);
      expect(result.points[22]).toBe(0);
    });
  });

  describe("applyMovePure — die consumption", () => {
    it("consumes correct die for normal move", () => {
      const b = emptyBoard();
      b[5] = 1;
      const state = makeState({ points: b, dice: [3, 5] });
      const result = applyMovePure(state, 5, 8, PLAYER); // moved 3
      expect(result.dice).toEqual([5]);
    });

    it("doubles: consumes one die value per move", () => {
      const b = emptyBoard();
      b[5] = 1;
      const state = makeState({ points: b, dice: [3, 3, 3, 3] });
      const result = applyMovePure(state, 5, 8, PLAYER);
      expect(result.dice).toEqual([3, 3, 3]); // one 3 consumed
    });
  });

  describe("hasAnyMove", () => {
    it("returns true when moves are available", () => {
      const b = emptyBoard();
      b[5] = 1;
      expect(hasAnyMove(b, [0, 0], [0, 0], [3], PLAYER)).toBe(true);
    });

    it("returns false when no dice", () => {
      const b = emptyBoard();
      b[5] = 1;
      expect(hasAnyMove(b, [0, 0], [0, 0], [], PLAYER)).toBe(false);
    });

    it("returns false when all moves blocked", () => {
      const b = emptyBoard();
      b[0] = 1; b[1] = -2; b[2] = -2; b[3] = -2; b[4] = -2; b[5] = -2; b[6] = -2;
      // Player on 0, all forward points blocked
      expect(hasAnyMove(b, [0, 0], [0, 0], [1, 2, 3, 4, 5, 6], PLAYER)).toBe(false);
    });

    it("forces bar entry before other moves", () => {
      const b = emptyBoard();
      b[10] = 1; // has a piece on board
      // But bar has piece, so must enter from bar first
      // All entry points blocked
      b[0] = -2; b[1] = -2; b[2] = -2; b[3] = -2; b[4] = -2; b[5] = -2;
      expect(hasAnyMove(b, [1, 0], [0, 0], [1, 2, 3, 4, 5, 6], PLAYER)).toBe(false);
    });

    it("bar entry succeeds when entry point is open", () => {
      const b = emptyBoard();
      b[0] = -2; b[2] = -2; // blocks die 1 and 3
      // but die 2 → index 1 is open
      expect(hasAnyMove(b, [1, 0], [0, 0], [2], PLAYER)).toBe(true);
    });
  });

  describe("getLegalTurnMoves — official turn priority", () => {
    it("forces the higher die when only one die can be played", () => {
      const b = emptyBoard();
      b[0] = 1;
      b[2] = -2; // blocks die 2
      b[4] = -2; // blocks the follow-up after die 3
      const state = makeState({ points: b, dice: [2, 3], rolled: true });
      expect(getLegalTurnMoves(state, PLAYER)).toEqual([{ from: 0, to: 3, die: 3 }]);
    });

    it("rejects a first move that prevents playing both dice", () => {
      const b = emptyBoard();
      b[0] = 1;
      b[2] = -2;
      const state = makeState({ points: b, dice: [1, 2], rolled: true });
      const moves = getLegalTurnMoves(state, PLAYER);
      expect(moves).toContainEqual({ from: 0, to: 1, die: 1 });
      expect(moves).not.toContainEqual({ from: 0, to: 2, die: 2 });
    });

    it("keeps all four moves available for doubles", () => {
      const b = emptyBoard();
      b[0] = 1;
      const state = makeState({ points: b, dice: [1, 1, 1, 1], rolled: true });
      const first = getLegalTurnMoves(state, PLAYER)[0];
      expect(first).toEqual({ from: 0, to: 1, die: 1 });
      const afterOne = applyMovePure(state, first.from, first.to, PLAYER, first.die);
      expect(afterOne.dice).toHaveLength(3);
      expect(getLegalTurnMoves(afterOne, PLAYER)).toHaveLength(1);
    });

    it("forces bar entry before board moves while preserving maximum dice", () => {
      const b = emptyBoard();
      b[10] = 1;
      const state = makeState({ points: b, bar: [1, 0], dice: [2, 4], rolled: true });
      const moves = getLegalTurnMoves(state, PLAYER);
      expect(moves.every(move => move.from === BAR_PLAYER)).toBe(true);
    });
  });
});
