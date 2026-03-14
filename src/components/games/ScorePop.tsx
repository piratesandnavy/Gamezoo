import { useEffect, useRef, useState } from "react";

interface Pop {
  id: number;
  value: number;
}

/**
 * Renders floating "+N" text whenever `score` increases.
 * Place this absolutely inside the game container.
 */
export default function ScorePop({ score }: { score: number }) {
  const prevScore = useRef(score);
  const [pops, setPops] = useState<Pop[]>([]);
  const idRef = useRef(0);

  useEffect(() => {
    const diff = score - prevScore.current;
    prevScore.current = score;
    if (diff <= 0) return;

    const id = ++idRef.current;
    setPops((p) => [...p, { id, value: diff }]);
    const timer = setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 900);
    return () => clearTimeout(timer);
  }, [score]);

  if (pops.length === 0) return null;

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-20">
      {pops.map((pop) => (
        <span
          key={pop.id}
          className="absolute left-1/2 top-1/3 -translate-x-1/2 font-display text-lg font-black text-neon-green animate-score-pop"
        >
          +{pop.value}
        </span>
      ))}
    </div>
  );
}
