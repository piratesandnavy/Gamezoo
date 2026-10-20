import { createContext, useContext, type ReactNode } from 'react';
import type { FaceoffPet } from '@/components/home-pet/DuelFaceoff';

export interface ChallengeRun {
  id: string;
  challengerName: string;
  challengerAvatar?: string;
  challengerPet: FaceoffPet | null;
  target: number;
  url: string;
  practice: boolean;
}

const Context = createContext<ChallengeRun | null>(null);
export const useChallengeRun = () => useContext(Context);
export function ChallengeRunProvider({ run, children }: { run: ChallengeRun | null; children: ReactNode }) {
  return <Context.Provider value={run}>{children}</Context.Provider>;
}