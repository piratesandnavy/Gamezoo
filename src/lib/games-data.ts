export interface Game {
  id: string;
  title: string;
  description: string;
  genre: string;
  tier: "free" | "pro" | "ultra";
  playerCount: string;
  totalPlays: number;
  rating: number;
  color: string;
  emoji: string;
}

export const GAMES: Game[] = [
  {
    id: "game1",
    title: "Pixel Dungeon",
    description: "Explore endless procedurally generated dungeons. Collect loot, defeat bosses, and climb the leaderboard.",
    genre: "Roguelike",
    tier: "free",
    playerCount: "12.5K",
    totalPlays: 185000,
    rating: 4.7,
    color: "cyan",
    emoji: "⚔️",
  },
  {
    id: "game2",
    title: "Neon Racers",
    description: "High-speed futuristic racing through neon-lit cyberpunk cities. Drift, boost, and dominate.",
    genre: "Racing",
    tier: "pro",
    playerCount: "8.3K",
    totalPlays: 92000,
    rating: 4.5,
    color: "magenta",
    emoji: "🏎️",
  },
  {
    id: "game3",
    title: "Sky Warriors",
    description: "Aerial combat in a fantasy world. Build your fleet, form alliances, and conquer the skies.",
    genre: "Strategy",
    tier: "pro",
    playerCount: "6.1K",
    totalPlays: 67000,
    rating: 4.8,
    color: "purple",
    emoji: "🛩️",
  },
  {
    id: "game4",
    title: "Quiz Blitz",
    description: "Fast-paced trivia battles. Challenge friends or compete globally across dozens of categories.",
    genre: "Trivia",
    tier: "free",
    playerCount: "22K",
    totalPlays: 310000,
    rating: 4.3,
    color: "yellow",
    emoji: "🧠",
  },
  {
    id: "game5",
    title: "Block Builder",
    description: "Creative sandbox where you build, share, and explore worlds made by the community.",
    genre: "Sandbox",
    tier: "ultra",
    playerCount: "15K",
    totalPlays: 205000,
    rating: 4.9,
    color: "green",
    emoji: "🧱",
  },
  {
    id: "game6",
    title: "Shadow Quest",
    description: "Dark fantasy RPG with deep storylines, character customization, and multiplayer raids.",
    genre: "RPG",
    tier: "ultra",
    playerCount: "9.7K",
    totalPlays: 128000,
    rating: 4.6,
    color: "purple",
    emoji: "🗡️",
  },
];
