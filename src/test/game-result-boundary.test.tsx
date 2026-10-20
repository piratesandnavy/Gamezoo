import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import GameResultBoundary from '@/components/games/GameResultBoundary';

vi.mock('@/components/games/GameOverScreen', () => ({ default: ({ onRestart, score }: { onRestart: () => void; score: number }) => <div><output>{score}</output><button onClick={onRestart}>Replay</button></div> }));

describe('legacy game continuation', () => {
  it('saves exactly once and permits a fresh attempt after replay', () => {
    const save = vi.fn();
    render(<GameResultBoundary gameId="crossword" onGameOver={save}>{finish => <button onClick={() => { finish(500, 30, true); finish(500, 30, true); }}>Finish</button>}</GameResultBoundary>);
    fireEvent.click(screen.getByText('Finish'));
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(500, 30, true);
    expect(screen.getByRole('status')).toHaveTextContent('500');
    fireEvent.click(screen.getByText('Replay'));
    fireEvent.click(screen.getByText('Finish'));
    expect(save).toHaveBeenCalledTimes(2);
  });
  it('leaves spa navigation and local replay with its authored result screen', () => {
    const save = vi.fn();
    render(<GameResultBoundary gameId="pet-spa" onGameOver={save}>{finish => <button onClick={() => finish(92, 12, true)}>Checkout</button>}</GameResultBoundary>);
    fireEvent.click(screen.getByText('Checkout'));
    expect(save).toHaveBeenCalledWith(92, 12, true);
    expect(screen.getByText('Checkout')).toBeInTheDocument();
    expect(screen.queryByText('Replay')).not.toBeInTheDocument();
  });
});