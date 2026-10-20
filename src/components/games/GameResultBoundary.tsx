import { useCallback, useRef, useState, type ReactNode } from 'react';
import GameOverScreen from './GameOverScreen';
import type { GameComponentProps } from '@/pages/GamePage';

/** Games with authored result screens keep their own retry state and completion details. */
const AUTHORED_RESULTS = new Set([
  'pet-spa', 'pixel-pet', 'snake', 'tetris', 'asteroids', 'breakout', 'pong', 'pacman',
  'donkey-kong', 'super-mario', 'bomberman', 'checkers', 'backgammon',
  'beat-block', 'stack-snap', 'flap-dash', 'frogger', 'loot-labyrinth', 'pick-lock',
]);

export default function GameResultBoundary({ gameId, onGameOver, children }: {
  gameId: string;
  onGameOver: GameComponentProps['onGameOver'];
  children: (finish: GameComponentProps['onGameOver']) => ReactNode;
}) {
  const [attempt, setAttempt] = useState(0);
  const finished = useRef(false);
  const [result, setResult] = useState<{ score: number; duration?: number; isWin?: boolean } | null>(null);
  const finish = useCallback<GameComponentProps['onGameOver']>((score, duration, isWin) => {
    if (!AUTHORED_RESULTS.has(gameId)) {
      if (finished.current) return;
      finished.current = true;
      setResult({ score, duration, isWin });
    }
    onGameOver(score, duration, isWin);
  }, [gameId, onGameOver]);
  if (result) return <GameOverScreen gameId={gameId} score={result.score} durationSeconds={result.duration} isWin={result.isWin} skipSave onRestart={() => { finished.current = false; setResult(null); setAttempt(a => a + 1); }} />;
  return <div key={attempt} className="contents">{children(finish)}</div>;
}