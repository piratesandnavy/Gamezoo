import ChallengeButton from "@/components/ChallengeButton";

export default function ShareButton({ gameTitle, gameId, autoOpenChallenge = false }: { gameTitle: string; gameId: string; autoOpenChallenge?: boolean }) {
  return (
    <ChallengeButton gameId={gameId} gameTitle={gameTitle} autoOpen={autoOpenChallenge} />
  );
}
