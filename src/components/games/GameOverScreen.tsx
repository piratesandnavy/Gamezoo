import { Button } from '@/components/ui/button';
import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Diamond, Swords } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import PetGameReaction from "@/components/home-pet/PetGameReaction";
import { useAuth } from "@/lib/auth-context";
import { GAMES, isDuelReady } from "@/lib/games-data";
import { checkAchievements, type AchievementDef } from "@/lib/achievements";
import { CONSUMABLES, spendGemsOnConsumable, type ConsumableKey } from "@/lib/gem-store";
import { useGameSession } from "@/hooks/use-game-session";
import { Progress } from "@/components/ui/progress";
import ResultCard from "./ResultCard";
import AchievementPopup from "./AchievementPopup";
import ChallengeButton from "@/components/ChallengeButton";
import PetHomecoming from "@/components/home-pet/PetHomecoming";
import ScoreComparison from "./ScoreComparison";
import { Trophy, Star, Share2, X as XIcon, ChevronDown } from "lucide-react";

/* ── Per-game personality — ALL games ── */
const GAME_VOICES: Record<string, {lose: string[];win: string[];icon: string;}> = {
  "pick-lock": { lose: ["The lock jammed.", "Tumblers won.", "Back to locksmith school."], win: ["Safe cracker!", "Every tumbler fell.", "The vault is yours."], icon: "🔐" },
  // ── Classic Arcade ──
  snake: { lose: ["You ate yourself. Again.", "The tail always wins.", "Ouroboros'd."], win: ["Maximum snek achieved.", "The garden fears you.", "Ssssuperb."], icon: "🐍" },
  tetris: { lose: ["Buried alive.", "The blocks won.", "Gravity always wins."], win: ["Line clear legend.", "Tetromino master.", "Not a single gap."], icon: "🟦" },
  asteroids: { lose: ["Space dust.", "Asteroid food.", "The cosmos is unforgiving."], win: ["Clear skies, commander.", "Space is yours.", "Not a scratch."], icon: "☄️" },
  pacman: { lose: ["The ghosts ate well tonight.", "Blinky sends his regards.", "You had ONE job — eat dots."], win: ["MAZE CLEARED!", "Every dot devoured.", "The ghosts are crying."], icon: "😋" },
  "space-invaders": { lose: ["Earth is doomed.", "They descended.", "Lasers weren't enough."], win: ["Earth is saved!", "Alien exterminator.", "Not one got through."], icon: "👾" },
  "donkey-kong": { lose: ["Barrel'd.", "The ape wins again.", "Gravity and gorillas."], win: ["Rescued!", "The ape concedes.", "Barrel-proof."], icon: "🛢️" },
  galaga: { lose: ["Swarmed.", "They took your ship.", "Space bees win."], win: ["Swarm crushed!", "Fleet commander.", "Perfect sortie."], icon: "🚀" },
  frogger: { lose: ["Roadkill.", "The river took you.", "Look both ways next time."], win: ["All frogs home!", "Road master.", "Traffic is nothing."], icon: "🐸" },
  centipede: { lose: ["The bugs win.", "Overrun.", "Should've brought pesticide."], win: ["Exterminated!", "Bug-free zone.", "Not a segment left."], icon: "🐛" },
  breakout: { lose: ["Ball dropped.", "The bricks won.", "Paddle wasn't enough."], win: ["Wall demolished!", "Brick breaker supreme.", "Clean sweep."], icon: "🧱" },
  pong: { lose: ["The AI has no mercy.", "Outpaddled.", "Pong'd."], win: ["AI defeated!", "Paddle master.", "Untouchable."], icon: "🏓" },
  "missile-command": { lose: ["Cities destroyed.", "The missiles won.", "Total annihilation."], win: ["Cities saved!", "Missile master.", "Not one got through."], icon: "🎯" },
  qbert: { lose: ["Fell off the pyramid.", "Coily got you.", "@!#?@!"], win: ["Pyramid complete!", "Cube hopper supreme.", "Every tile turned."], icon: "🔶" },
  "dig-dug": { lose: ["Buried.", "The ground fought back.", "Dug too deep."], win: ["All clear underground!", "Master excavator.", "Inflated them all."], icon: "⛏️" },
  "super-mario": { lose: ["Stomped.", "The jump was short.", "Mushroom deficiency."], win: ["Flag reached!", "Princess saved!", "Coin millionaire."], icon: "🌀" },
  bomberman: { lose: ["Blown up by your own bomb.", "Trapped.", "Boom."], win: ["Blast master!", "Perfect demolition.", "Untouched."], icon: "💥" },
  "duck-hunt": { lose: ["The dog is laughing.", "Every duck escaped.", "Aim better."], win: ["Perfect hunt!", "Sharpshooter.", "Not one escaped."], icon: "🦆" },
  pitfall: { lose: ["Fell in the pit.", "Scorpion got you.", "Jungle wins."], win: ["Treasure hunter!", "Jungle master.", "Every vine swung."], icon: "🌴" },
  pinball: { lose: ["Drain.", "Tilt.", "The flippers failed you."], win: ["Multiball madness!", "High roller.", "Jackpot."], icon: "🔮" },

  // ── Card & Board ──
  solitaire: { lose: ["No moves left.", "The deck wins.", "Shuffled into oblivion."], win: ["All suits stacked!", "Card shark.", "Perfect patience."], icon: "🃏" },
  chess: { lose: ["Checkmate.", "Your king fell.", "Outplayed."], win: ["Checkmate delivered!", "Grandmaster.", "Flawless strategy."], icon: "♟️" },
  checkers: { lose: ["Jumped to death.", "No pieces left.", "Kinged and conquered."], win: ["Board cleared!", "Jump king.", "Dominated."], icon: "🔴" },
  backgammon: { lose: ["Bad dice.", "Blots exposed.", "The board betrayed you."], win: ["All pieces home!", "Dice master.", "Backgammon!"], icon: "🎲" },

  // ── Puzzle ──
  sudoku: { lose: ["Numbers don't lie.", "Logic failed.", "The grid wins."], win: ["Grid complete!", "Number cruncher.", "Pure logic."], icon: "9️⃣" },
  crossword: { lose: ["Words escaped you.", "The clues win.", "Alphabet soup."], win: ["All filled!", "Wordsmith.", "Dictionary brain."], icon: "✏️" },
  minesweeper: { lose: ["BOOM.", "Stepped on a mine.", "The flag was wrong."], win: ["Minefield cleared!", "Bomb defuser.", "Every mine flagged."], icon: "💣" },
  mahjong: { lose: ["Stuck.", "No more matches.", "Tiles win."], win: ["Board cleared!", "Tile master.", "Perfect pairs."], icon: "🀄" },
  "slide-2048": { lose: ["No moves.", "The grid filled up.", "So close to 2048."], win: ["2048 reached!", "Merger supreme.", "Tile god."], icon: "🔢" },
  "merge-mania": { lose: ["Shapes jammed.", "Grid overflow.", "Almost evolved."], win: ["Star reached!", "Shape shifter.", "Evolution complete."], icon: "🔶" },
  "gem-swap": { lose: ["No more moves.", "Gems scattered.", "The grid fights back."], win: ["Cascade master!", "Gem wizard.", "Dazzling."], icon: "💎" },
  "crystal-chain": { lose: ["Chain broken.", "Time's up.", "Crystals crumbled."], win: ["Mega chain!", "Crystal linker.", "Flawless chains."], icon: "🔮" },
  "snip-snack": { lose: ["Candy missed.", "Wrong cut.", "The mouth stays hungry."], win: ["All stars!", "Scissor master.", "Perfect snip."], icon: "✂️" },
  "thread-drop": { lose: ["Ball missed.", "Thread tangled.", "Wrong cut."], win: ["Perfect drop!", "Thread master.", "Bullseye."], icon: "🧵" },
  "dot-link": { lose: ["Dots disconnected.", "No paths left.", "Grid locked."], win: ["All linked!", "Dot connector.", "Flawless flow."], icon: "⚫" },
  "dot-burst": { lose: ["Bubbles remain.", "Pops fizzled.", "Not enough bursts."], win: ["All popped!", "Burst master.", "Pop perfection."], icon: "🫧" },
  "sugar-smash": { lose: ["Sweet defeat.", "Candies stuck.", "Sugar crash."], win: ["Sugar rush!", "Candy crusher.", "Sweet victory."], icon: "🍬" },
  "candy-links": { lose: ["Links broken.", "Time expired.", "Sweet failure."], win: ["Linked up!", "Candy chainer.", "Sugar master."], icon: "🍰" },
  "pipe-dream": { lose: ["Crashed.", "Gap too narrow.", "Fuel ran out."], win: ["Deep space pro!", "Pipe navigator.", "Not a scratch."], icon: "🚀" },

  // ── Platformer ──
  "scribble-leap": { lose: ["Fell off the page.", "Scribbled out.", "The notebook closes."], win: ["Sky high!", "Pencil parkour.", "Doodle legend."], icon: "📝" },
  "sky-hopper": { lose: ["Out of fuel.", "Fell from the sky.", "Gravity wins."], win: ["Stratosphere!", "Jetpack king.", "Sky's not the limit."], icon: "🚀" },
  "bounce-lift": { lose: ["Fell below.", "Platform missed.", "Gravity strikes."], win: ["Sky reached!", "Bounce king.", "Spring legend."], icon: "🐸" },
  "sketch-hop": { lose: ["Notebook closed.", "Missed the platform.", "Pencil snapped."], win: ["Off the page!", "Sketch star.", "Art in motion."], icon: "✏️" },

  // ── Action / Slicing ──
  "slice-storm": { lose: ["Hit a bomb.", "Fruits wasted.", "Blade went dull."], win: ["Fruit ninja!", "Perfect storm.", "Every fruit sliced."], icon: "🍉" },
  "chop-blitz": { lose: ["Too slow.", "Fruits escaped.", "Combo dropped."], win: ["Chop master!", "Lightning hands.", "Combo god."], icon: "🔪" },

  // ── Physics ──
  "furious-flings": { lose: ["Structures stand.", "Out of ammo.", "The blocks win."], win: ["Total destruction!", "Slingshot ace.", "Rubble everywhere."], icon: "🐦" },
  "cannon-critters": { lose: ["Fortress holds.", "Ammo depleted.", "The fort wins."], win: ["Fort demolished!", "Cannon master.", "Not a brick left."], icon: "💣" },

  // ── Tower Defense ──
  "garden-guard": { lose: ["Zombies got through.", "Garden overrun.", "Brains eaten."], win: ["Garden saved!", "Plant general.", "Zero breaches."], icon: "🌻" },
  "fort-fauna": { lose: ["The animals broke through.", "Tower fell.", "Defense breached."], win: ["Fort held!", "Tower tactician.", "Impenetrable."], icon: "🏰" },

  // ── Arcade Runners ──
  "hill-glider": { lose: ["Grounded.", "Lost momentum.", "The hill won."], win: ["Soaring!", "Wind rider.", "Never touched ground."], icon: "🐦" },
  "wave-rider": { lose: ["Wiped out.", "Wave crushed you.", "Lost speed."], win: ["Wave master!", "Surf legend.", "Combo king."], icon: "🏄" },
  "ruin-dash": { lose: ["Tripped.", "Wrong lane.", "Temple crumbled."], win: ["Temple cleared!", "Ruin runner.", "Obstacle proof."], icon: "🏃" },
  "tomb-sprint": { lose: ["Caught.", "Obstacle hit.", "Sprint over."], win: ["Sprint champion!", "City master.", "Untouchable."], icon: "🌆" },
  "rail-rush": { lose: ["Hit a train.", "Wrong rail.", "Derailed."], win: ["Rail legend!", "Track master.", "Express pass."], icon: "🏄" },
  "street-dash": { lose: ["Traffic got you.", "Wrong lane.", "City wipes out."], win: ["Street king!", "Dash champion.", "No obstacle stands."], icon: "🛹" },
  "geo-runner": { lose: ["Spiked.", "Block hit.", "Geometry hurts."], win: ["Geo master!", "Neon legend.", "Spike-proof."], icon: "🟩" },
  "beat-block": { lose: ["Off beat.", "Rhythm lost.", "Block hit."], win: ["Perfect rhythm!", "Beat master.", "In the zone."], icon: "🎵" },
  "roof-leap": { lose: ["Fell off.", "Short jump.", "The gap won."], win: ["Rooftop legend!", "Gap jumper.", "Never fell."], icon: "🏃" },
  "glass-run": { lose: ["Glass shattered.", "Fell through.", "Too slow."], win: ["Glass runner!", "Shatter proof.", "Perfect steps."], icon: "💨" },
  "flap-dash": { lose: ["Hit a pipe.", "Wings clipped.", "Gravity wins."], win: ["Flap master!", "Pipe dodger.", "Feathers intact."], icon: "🐤" },

  // ── Hyper-casual ──
  "spiral-drop": { lose: ["Stuck on a ring.", "Crushed.", "Spiral trap."], win: ["Dropped through!", "Spiral king.", "Gap master."], icon: "🌀" },
  "ring-fall": { lose: ["Hit red.", "Wrong platform.", "Fell flat."], win: ["Clean descent!", "Ring dodger.", "Green only."], icon: "⬇️" },
  "stack-snap": { lose: ["Misaligned.", "Stack toppled.", "Off center."], win: ["Perfect stack!", "Alignment god.", "Tower master."], icon: "📦" },
  "tower-rise": { lose: ["Missed the drop.", "Tower collapsed.", "Crane failed."], win: ["Sky tower!", "Crane master.", "Pixel perfect."], icon: "🏗️" },
  "blade-spin": { lose: ["Hit another knife.", "Blade bounced.", "Log wins."], win: ["All knives landed!", "Blade master.", "Spin champion."], icon: "🔪" },
  "star-stick": { lose: ["Hit a star.", "Disc spun too fast.", "Star collision."], win: ["All stars stuck!", "Aim perfection.", "Disc cleared."], icon: "⭐" },
  "color-gate": { lose: ["Wrong color.", "Gate blocked.", "Color mismatch."], win: ["Color perfect!", "Gate master.", "Hue genius."], icon: "🎨" },
  "hue-hop": { lose: ["Wrong hue.", "Platform mismatch.", "Color confusion."], win: ["Hue master!", "Perfect hop.", "Rainbow run."], icon: "🌈" },
  "hex-spin": { lose: ["Wall hit.", "Vortex ate you.", "Too slow."], win: ["Hex survivor!", "Vortex master.", "Wall dodger."], icon: "⬡" },
  "vortex-run": { lose: ["Pulled in.", "Ring blocked.", "Spiral crush."], win: ["Escaped the vortex!", "Spiral dancer.", "Ring master."], icon: "🌀" },
  "slope-surf": { lose: ["Lost speed.", "Hill grounded you.", "Dive failed."], win: ["Surf legend!", "Hill master.", "Perfect dives."], icon: "🐦" },
  "hill-dive": { lose: ["Too slow.", "Hill won.", "Penguin down."], win: ["Penguin pro!", "Hill diver.", "Combo master."], icon: "🐧" },

  // ── Casual / Toss ──
  "office-toss": { lose: ["Missed the bin.", "Wind got it.", "Paper wasted."], win: ["Nothing but bin!", "Paper ace.", "Perfect toss."], icon: "📄" },
  "dart-fling": { lose: ["Missed the board.", "Off target.", "Dart bounced."], win: ["Bullseye!", "Dart master.", "Perfect aim."], icon: "🎯" },

  // ── Peggle-likes ──
  "peg-pop": { lose: ["Missed the gold.", "Ball wasted.", "Pegs stand."], win: ["All gold hit!", "Peg popper.", "Bucket master."], icon: "🟠" },
  "bounce-blitz": { lose: ["No combo.", "Ball lost.", "Bumpers dodge you."], win: ["Mega combo!", "Bounce king.", "Bumper chain."], icon: "🔴" },

  // ── Jetpack / Thrust ──
  "jet-blitz": { lose: ["Zapped.", "Fuel empty.", "Lab escape failed."], win: ["Jet ace!", "Zap dodger.", "Coin hoarder."], icon: "🚀" },
  "thrust-run": { lose: ["Laser'd.", "Shield broke.", "Space claimed you."], win: ["Space pilot!", "Laser dodger.", "Gem collector."], icon: "🛩️" },

  // ── Adventure / RPG ──
  game1: { lose: ["Dungeon consumed you.", "Loot lost forever.", "The dungeon wins."], win: ["Dungeon cleared!", "Loot hoarder.", "Boss slayer."], icon: "⚔️" },
  game2: { lose: ["Crashed out.", "Too slow.", "Neon fades."], win: ["Neon champion!", "Drift king.", "Speed demon."], icon: "🏎️" },
  game3: { lose: ["Shot down.", "Fleet destroyed.", "Sky fell."], win: ["Sky commander!", "Fleet admiral.", "Untouchable."], icon: "🛩️" },
  game4: { lose: ["Brain freeze.", "Wrong answer.", "Quiz failed."], win: ["Trivia god!", "Big brain.", "Every answer nailed."], icon: "🧠" },
  game5: { lose: ["World collapsed.", "Blocks misplaced.", "Sandbox closed."], win: ["Master builder!", "Creative genius.", "World complete."], icon: "🧱" },
  game6: { lose: ["Shadow consumed you.", "Quest failed.", "The darkness wins."], win: ["Shadow conquered!", "Dark lord slain.", "Quest complete."], icon: "🗡️" },
  "dungeon-crawl": { lose: ["The dungeon claims another.", "Fog consumed you.", "Monsters feasted."], win: ["Floor cleared!", "Dungeon master.", "Loot collected."], icon: "🏰" },
  "dragons-keep": { lose: ["Dragon wins.", "Skeleton got you.", "Quest abandoned."], win: ["Dragon slain!", "Knight victorious.", "XP maxed."], icon: "🐉" },
  "loot-labyrinth": { lose: ["Lost in the maze.", "Trap sprung.", "Key missed."], win: ["Exit found!", "Maze master.", "Every key found."], icon: "🔑" },

  // ── Racing ──
  "nitro-sprint": { lose: ["Crashed.", "Out of nitro.", "Traffic won."], win: ["Checkered flag!", "Speed king.", "Nitro legend."], icon: "🏎️" },
  "drift-kings": { lose: ["Spun out.", "Oil slick.", "Drift failed."], win: ["Drift master!", "Perfect laps.", "Track king."], icon: "🏁" },
  "wave-surfer": { lose: ["Wiped out.", "Wave crushed you.", "Capsized."], win: ["Jet ski master!", "Wave conquered.", "Trick king."], icon: "🚤" },

  // ── Trivia ──
  "history-hunt": { lose: ["History repeats… your mistakes.", "Wrong era.", "Timeline scrambled."], win: ["History buff!", "Timeline master.", "Era expert."], icon: "📜" },
  "code-cracker": { lose: ["Code unbroken.", "Cipher wins.", "Decryption failed."], win: ["Code cracked!", "Cipher master.", "Hacker supreme."], icon: "🔐" },

  // ── Multiplayer / External (fallback to default) ──
  "push-the-rock": { lose: ["Rock stands.", "Idle too long.", "Bomb went off."], win: ["Rock moved!", "Team player.", "Mountain mover."], icon: "🪨" },
  "zoo-keeper": { lose: ["Your animal ran away.", "Neglected.", "The zoo is empty."], win: ["Zookeeper of the year!", "Happy animal.", "Perfect care."], icon: "🦁" },
  "pixel-pet": { lose: ["Your pet became a ghost.", "Neglected pixels.", "The screen went dark."], win: ["Pet legend!", "Raised with love.", "All stages cleared."], icon: "🐾" },
};

const DEFAULT_VOICE = {
  lose: ["Better luck next time.", "That's rough.", "The game wins this round."],
  win: ["Nice work!", "Victory!", "Crushed it."],
  icon: "🎮"
};

/* ── Escalating death streak reactions ── */
const STREAK_REACTIONS = [
"", "", "Back for more?", "Okay, getting warmer.",
"Persistence is a skill too.", "Are you okay?",
"This is getting personal.", "Maybe take a breath.",
"The game respects your dedication.", "Legend says they're still trying…",
"💀💀💀 UNHINGED MODE 💀💀💀"];


/* ── Score context helper ── */
function getScoreContext(score: number, personalBest: number | null) {
  if (personalBest === null) return null;
  const diff = personalBest - score;
  if (score > personalBest) return { text: "🔥 NEW PERSONAL BEST!", cls: "text-neon-yellow" };
  if (diff === 0) return { text: "Tied your personal best!", cls: "text-neon-green" };
  if (diff <= 5) return { text: `${diff} point${diff > 1 ? "s" : ""} from your best. Devastating.`, cls: "text-destructive" };
  if (diff <= 20) return { text: `So close — PB is ${personalBest}`, cls: "text-muted-foreground" };
  return { text: `Personal best: ${personalBest}`, cls: "text-muted-foreground/70" };
}

/* ── Death streak storage ── */
function getDeathStreak(gameId: string): number {
  try {return parseInt(sessionStorage.getItem(`streak_${gameId}`) || "0", 10);} catch {return 0;}
}
function bumpDeathStreak(gameId: string): number {
  const n = getDeathStreak(gameId) + 1;
  try {sessionStorage.setItem(`streak_${gameId}`, String(n));} catch {}
  return n;
}
function resetDeathStreak(gameId: string) {
  try {sessionStorage.removeItem(`streak_${gameId}`);} catch {}
}

/* ── Sound effects ── */
function playLoseSound() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    [400, 300, 200].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.15, ctx.currentTime + i * 0.15);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + i * 0.15 + 0.15);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.15);
      osc.stop(ctx.currentTime + i * 0.15 + 0.15);
    });
    setTimeout(() => ctx.close(), 600);
  } catch {}
}

function playWinSound() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    [523, 659, 784, 1047].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.1);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + i * 0.1 + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.1);
      osc.stop(ctx.currentTime + i * 0.1 + 0.2);
    });
    setTimeout(() => ctx.close(), 800);
  } catch {}
}

/* ── Consumable availability by game type ── */
const GAME_CONSUMABLES: Record<string, ConsumableKey[]> = {
  // Speed/action games get revive + slow time
  snake: ["revive", "slow_time"],
  tetris: ["revive", "slow_time"],
  asteroids: ["revive", "slow_time"],
  pacman: ["revive"],
  "space-invaders": ["revive"],
  breakout: ["revive"],
  frogger: ["revive"],
  galaga: ["revive"],
  centipede: ["revive"],
  pong: ["revive"],
  pinball: ["revive"],
  // Puzzle games get hints
  sudoku: ["hint"],
  crossword: ["hint"],
  minesweeper: ["hint"],
  mahjong: ["hint"],
  // Combo games get score shield
  "gem-swap": ["revive", "score_shield"],
  "crystal-chain": ["revive", "score_shield"],
  "sugar-smash": ["revive", "score_shield"],
  "dragons-keep": ["revive", "slow_time"],
  "zoo-keeper": ["revive", "slow_time"],
};

/* ── Component ── */
interface GameOverScreenProps {
  gameId: string;
  score: number;
  isWin?: boolean;
  statLine?: string;
  onRestart: () => void;
  onRevive?: () => void;
  durationSeconds?: number;
  /**
   * When true the screen does NOT write the session itself — the host page
   * already saved it (GamePage.handleGameOver) and broadcasts the result via
   * the "gamezoo:session-saved" event. Prevents double gem payouts.
   */
  skipSave?: boolean;
}

export default function GameOverScreen({ gameId, score, isWin = false, statLine, onRestart, onRevive, durationSeconds, skipSave = false }: GameOverScreenProps) {
  const { user, refreshProfile } = useAuth();
  const { saveSession } = useGameSession();
  const gameData = GAMES.find((g) => g.id === gameId);
  const [phase, setPhase] = useState<"freeze" | "reveal">("freeze");
  const [personalBest, setPersonalBest] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);
  const [newAchievements, setNewAchievements] = useState<AchievementDef[]>([]);
  const [reviveUsed, setReviveUsed] = useState(false);
  const [consumableBuying, setConsumableBuying] = useState<string | null>(null);
  const hasPlayedSound = useRef(false);
  const rescuePetIdRef = useRef<string | null>(null);
  const navigate = useNavigate();
  const hasSavedSession = useRef(false);
  const [petEmoji, setPetEmoji] = useState<string | undefined>(undefined);
  const [petSpecies, setPetSpecies] = useState<string | undefined>(undefined);
  const [seizedPet, setSeizedPet] = useState<{ name: string; emoji: string; serviceRemaining: number; serviceTotal: number } | null>(null);
  const [showHomecoming, setShowHomecoming] = useState(false);
  const [petBonus, setPetBonus] = useState<{ petName: string; bonusGems: number; bonusXp: number; labels: string[] } | null>(null);
  const [hatchResult, setHatchResult] = useState<{ completed: boolean; error?: string } | null>(null);
  const [rewards, setRewards] = useState<{ gems: number; xp: number; capNotice: string | null } | null>(null);

  // When the host page saved the session, listen for its broadcast result.
  useEffect(() => {
    if (!skipSave) return;
    const handler = (e: Event) => {
      const d = (e as CustomEvent).detail;
      if (!d) return;
      setRewards({ gems: d.gemsAwarded ?? 0, xp: d.xpAwarded ?? 0, capNotice: d.capNotice ?? null });
      if (d.petBonus) setPetBonus(d.petBonus);
      if (new URLSearchParams(window.location.search).has("hatch")) setHatchResult({ completed: d.hatchCompleted === true, error: d.hatchError });
    };
    window.addEventListener("gamezoo:session-saved", handler);
    return () => window.removeEventListener("gamezoo:session-saved", handler);
  }, [skipSave]);

  // Guests earn their starter pet on their first finished game that meets the hatch goal.
  const { loading: authLoading } = useAuth();
  const [guestHatchMissed, setGuestHatchMissed] = useState<{ target: number; unit: string } | null>(null);
  useEffect(() => {
    if (authLoading || user?.id) return;
    import("@/lib/guest-pet").then((m) => {
      const awarded = m.awardGuestPetIfFirstGame(gameId, score);
      if (!awarded) setGuestHatchMissed(m.guestHatchGoal(gameId));
    }).catch(() => {});
  }, [authLoading, user?.id, gameId, score]);
  // Track fullscreen state so we can emphasize the challenge CTA
  const [isFullscreen, setIsFullscreen] = useState(false);
  useEffect(() => {
    const handler = (e: Event) => setIsFullscreen((e as CustomEvent).detail);
    window.addEventListener("game-fullscreen-state", handler);
    return () => window.removeEventListener("game-fullscreen-state", handler);
  }, []);

  // Save session + fetch pet data once on mount (sequential to avoid race condition)
  useEffect(() => {
    if (hasSavedSession.current) return;
    hasSavedSession.current = true;

    const run = async () => {
      // 1. Save game session first (unless the host page already did)
      if (!skipSave) {
        const result = await saveSession({ gameId, score, isWin, durationSeconds });
        if (result?.petBonus) setPetBonus(result.petBonus);
        if (result) setRewards({ gems: result.gemsAwarded, xp: result.xpAwarded, capNotice: result.capNotice });
      }

      if (!user?.id) return;

      // 2. Fetch pet data AFTER session is saved (so the win is already in DB)
      // Accounts can hold several pets — prefer the impounded one, else the active companion.
      const { data: pets } = await supabase
        .from("home_pets")
        .select("id, emoji, species, name, seized_at, donated_at, community_service_remaining, service_total, is_active")
        .eq("user_id", user.id);
      const list = (pets ?? []) as any[];
      const data = list.find((p) => (p.seized_at || p.donated_at) && (p.community_service_remaining ?? 0) > 0)
        ?? list.find((p) => p.is_active) ?? list[0];

      if (!data) return;
      rescuePetIdRef.current = data.id;
      if (data.emoji) setPetEmoji(data.emoji);
      if (data.species) setPetSpecies(data.species);

      const serviceRemaining = (data as any).community_service_remaining ?? 0;
      const sTotal = (data as any).service_total ?? 1;
      const referenceDate = data.seized_at || (data as any).donated_at;

      // 3. Check if pet needs community service (seized OR donated with active redemption)
      if (referenceDate && serviceRemaining > 0) {
        // Count wins since seizure/donation (the just-saved session is already in DB)
        const { count } = await supabase
          .from('game_sessions')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .eq('is_win', true)
          .gte('played_at', referenceDate);
        const wins = count ?? 0;
        const remaining = Math.max(0, sTotal - wins);

        if (remaining <= 0) {
          setSeizedPet({ name: data.name || 'Your pet', emoji: data.emoji, serviceRemaining: 0, serviceTotal: sTotal });
          setShowHomecoming(true);
        } else {
          setSeizedPet({ name: data.name || 'Your pet', emoji: data.emoji, serviceRemaining: remaining, serviceTotal: sTotal });
        }
      } else if (referenceDate && serviceRemaining === 0 && isWin) {
        // Edge case: fine not paid yet but seized/donated — just show pet info
        setSeizedPet(null);
      }
    };

    run();
  }, []);

  // Handle homecoming placement
  const handlePlaceHome = useCallback(async () => {
    if (!user?.id) return;
    const now = new Date().toISOString();
    await supabase.from('home_pets').update({
      seized_at: null,
      seized_reason: null,
      donated_at: null,
      neglect_strikes: 0,
      community_service_remaining: 0,
      nourishment_value: 50,
      happiness_value: 50,
      cleanliness_value: 50,
      rest_value: 50,
      nourishment_updated_at: now,
      happiness_updated_at: now,
      cleanliness_updated_at: now,
      rest_updated_at: now,
    } as any).eq('user_id', user.id).eq('id', rescuePetIdRef.current ?? '');

    // Mark zoo resident as rescued
    await supabase.from('zoo_residents').update({
      rescued_at: now,
    }).eq('original_owner_id', user.id).is('rescued_at', null);

    setShowHomecoming(false);
    setSeizedPet(null);
  }, [user?.id]);

  // Only offer consumables that the current game can actually apply.
  // A purchase must never deduct gems without changing gameplay.
  const availableConsumables = !isWin && onRevive && GAME_CONSUMABLES[gameId]?.includes("revive")
    ? (["revive"] as ConsumableKey[])
    : [];

  // Collapsed secondary details ("no one reads these")
  const [showDetails, setShowDetails] = useState(false);


  // Freeze frame pause
  useEffect(() => {
    const timer = setTimeout(() => setPhase("reveal"), 500);
    return () => clearTimeout(timer);
  }, []);

  // SPACE key shortcut for restart
  useEffect(() => {
    if (phase !== "reveal") return;
    const handler = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        if (isWin) resetDeathStreak(gameId);
        onRestart();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [phase, isWin, gameId, onRestart]);

  // Sound on reveal
  useEffect(() => {
    if (phase === "reveal" && !hasPlayedSound.current) {
      hasPlayedSound.current = true;
      if (isWin) {playWinSound();resetDeathStreak(gameId);} else
      {playLoseSound();setStreak(bumpDeathStreak(gameId));}
    }
  }, [phase, isWin, gameId]);

  // Fetch personal best (cached 60s to avoid redundant reads on rapid replays)
  const { data: personalBestData } = useQuery({
    queryKey: ["personal-best", gameId, user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("game_sessions")
        .select("score")
        .eq("game_id", gameId)
        .eq("user_id", user!.id)
        .order("score", { ascending: false })
        .limit(1);
      return data?.[0]?.score ?? null;
    },
    enabled: !!user?.id,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (personalBestData != null) setPersonalBest(personalBestData);
  }, [personalBestData]);

  // Check achievements on reveal
  useEffect(() => {
    if (phase !== "reveal" || !user?.id) return;
    checkAchievements(user.id, gameId, score, { duration: durationSeconds }).then(setNewAchievements);
  }, [phase, user?.id, gameId, score, durationSeconds]);

  const voice = GAME_VOICES[gameId] || DEFAULT_VOICE;
  const lines = isWin ? voice.win : voice.lose;
  const personalityLine = lines[Math.floor(Math.random() * lines.length)];
  const scoreCtx = getScoreContext(score, personalBest);
  const streakLine = !isWin && streak >= 2 ? STREAK_REACTIONS[Math.min(streak, STREAK_REACTIONS.length - 1)] : null;

  return (
    <div className="relative">
      {/* Pet Homecoming celebration overlay */}
      {showHomecoming && seizedPet && (
        <PetHomecoming
          petName={seizedPet.name}
          petEmoji={seizedPet.emoji}
          onPlaceHome={handlePlaceHome}
        />
      )}

      {/* Achievement popups */}
      <AchievementPopup achievements={newAchievements} />

      {/* Freeze frame overlay */}
      <AnimatePresence>
        {phase === "freeze" &&
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 z-10 flex items-center justify-center">
          
            <motion.span
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1.3, opacity: 1 }}
            className={`font-display text-5xl ${isWin ? "text-neon-green" : "text-destructive"}`}>
            
              {isWin ? voice.icon : "💥"}
            </motion.span>
          </motion.div>
        }
      </AnimatePresence>

      {/* Main content */}
      <AnimatePresence>
        {phase === "reveal" &&
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="mx-auto w-full max-w-sm space-y-3 py-2 text-center">

            {/* Verdict + one-liner */}
            <div className="space-y-0.5">
              <motion.p
                initial={{ scale: 0.85 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 15 }}
                className={`font-display text-lg tracking-[0.2em] ${isWin ? "text-neon-green" : "text-destructive"}`}>
                {isWin ? "YOU WIN" : "GAME OVER"}
              </motion.p>
              <p className="text-[11px] italic text-muted-foreground/70">"{personalityLine}"</p>
            </div>

            {/* Score hero */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="rounded-xl border border-border/50 bg-muted/20 px-4 py-3">
              <p className="font-display text-4xl leading-none text-neon-yellow">{score}</p>
              <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-muted-foreground/60">
                {statLine || "score"}
              </p>
              {scoreCtx &&
                <p className={`mt-1 text-xs font-display tracking-wide ${scoreCtx.cls}`}>{scoreCtx.text}</p>
              }
            </motion.div>

            {/* Reward chips — one row, no paragraphs */}
            {(rewards && (rewards.gems > 0 || rewards.xp > 0) || petBonus) &&
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.25 }}
                className="flex flex-wrap items-center justify-center gap-1.5">
                {rewards && rewards.xp > 0 &&
                  <span className="rounded-full border border-primary/30 bg-primary/5 px-2.5 py-1 font-display text-[11px] text-primary">
                    +{rewards.xp} XP
                  </span>
                }
                {rewards && rewards.gems > 0 &&
                  <span className="flex items-center gap-1 rounded-full border border-neon-yellow/30 bg-neon-yellow/5 px-2.5 py-1 font-display text-[11px] text-neon-yellow">
                    <Diamond className="h-3 w-3" /> +{rewards.gems}
                  </span>
                }
                {petBonus && (petBonus.bonusXp > 0 || petBonus.bonusGems > 0) &&
                  <span className="rounded-full border border-neon-green/40 bg-neon-green/10 px-2.5 py-1 font-display text-[11px] text-neon-green">
                    🐾 {petBonus.petName} {[
                      petBonus.bonusXp > 0 ? `+${petBonus.bonusXp} XP` : null,
                      petBonus.bonusGems > 0 ? `+${petBonus.bonusGems} 💎` : null,
                    ].filter(Boolean).join(" · ")}
                  </span>
                }
              </motion.div>
            }

            {/* Primary actions first */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="space-y-1.5">
              {hatchResult && <div className="space-y-2 rounded-lg border border-primary/40 bg-primary/10 p-3">
                <p className="font-display text-xs text-primary">🥚 {hatchResult.completed ? 'YOUR MYSTERY EGG IS READY!' : 'THE SHELL IS STILL CLOSED'}</p>
                <p className="text-xs text-muted-foreground">{hatchResult.completed ? 'Meet your new companion.' : hatchResult.error ?? 'Try again — your game and difficulty stay the same.'}</p>
                {hatchResult.completed && <Button className="w-full font-display" onClick={() => navigate('/profile')}>HATCH & NAME MY PET</Button>}
              </div>}
              {guestHatchMissed &&
                <div className="mb-1.5 space-y-1.5 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2.5 text-left">
                  <p className="font-display text-[11px] tracking-[0.15em] text-primary">🥚 THE SHELL WOBBLED, BUT DIDN'T CRACK!</p>
                  <p className="text-xs text-foreground/90">
                    Clear {guestHatchMissed.target} {guestHatchMissed.unit} to awaken your companion ({Math.min(score, guestHatchMissed.target)}/{guestHatchMissed.target} cleared).
                  </p>
                  <Progress value={(Math.min(score, guestHatchMissed.target) / guestHatchMissed.target) * 100} className="h-1.5" />
                </div>
              }
              {seizedPet && !showHomecoming && seizedPet.serviceRemaining > 0 &&
                <div className="mb-1.5 space-y-1.5 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-left">
                  <p className="font-display text-[11px] tracking-[0.15em] text-destructive">💔 RESCUE MISSION</p>
                  <p className="text-xs text-foreground/90">
                    {seizedPet.name} is waiting at the shelter — {seizedPet.serviceRemaining} more win{seizedPet.serviceRemaining > 1 ? "s" : ""} to bring them home free.
                  </p>
                  <Progress value={((seizedPet.serviceTotal - seizedPet.serviceRemaining) / seizedPet.serviceTotal) * 100} className="h-1.5" />
                  <p className="text-[10px] text-muted-foreground">{seizedPet.serviceTotal - seizedPet.serviceRemaining}/{seizedPet.serviceTotal} wins</p>
                </div>
              }
              <button
                onClick={() => {if (isWin) resetDeathStreak(gameId);onRestart();}}
                className="w-full rounded-lg bg-primary px-4 py-2.5 font-display text-sm tracking-wider text-primary-foreground hover:bg-primary/90">
                {isWin ? "PLAY AGAIN" : "TRY AGAIN"}
              </button>

              {seizedPet && !showHomecoming && seizedPet.serviceRemaining > 0 ?
                <button
                  onClick={() => navigate("/")}
                  className="w-full rounded-lg border border-primary/40 px-4 py-2.5 font-display text-xs tracking-wider text-primary hover:bg-primary/10">
                  🏠 RETURN TO SHELTER
                </button>
              : gameData && !gameData.externalUrl && gameData.status !== "vaulted" && (isDuelReady(gameId) || score > 0) &&
                <ChallengeButton
                  gameId={gameId}
                  gameTitle={gameData.title}
                  score={score}
                  compact
                  className={`w-full ${isFullscreen ? "ring-2 ring-neon-yellow/50 shadow-[0_0_20px_hsl(var(--neon-yellow)/0.4)] animate-pulse" : ""}`}
                />
              }

              {/* Revive / consumables */}
              {!isWin && !reviveUsed && user && availableConsumables.length > 0 &&
                availableConsumables.slice(0, 1).map((key) => {
                  const c = CONSUMABLES[key];
                  const canAfford = user.gems >= c.cost;
                  const isRevive = key === "revive";
                  return (
                    <button
                      key={key}
                      disabled={!canAfford || consumableBuying === key}
                      onClick={async () => {
                        setConsumableBuying(key);
                        const result = await spendGemsOnConsumable(user.id, key, user.gems);
                        setConsumableBuying(null);
                        if (result.success) {
                          await refreshProfile();
                          if (isRevive) {
                            setReviveUsed(true);
                            onRevive?.();
                          }
                        }
                      }}
                      className={`flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-2 font-display text-xs tracking-wider transition-all ${
                        canAfford ?
                        "border-neon-yellow/30 bg-neon-yellow/5 text-neon-yellow hover:bg-neon-yellow/10" :
                        "border-border bg-muted/20 text-muted-foreground cursor-not-allowed"}`
                      }>
                      <span>{c.icon}</span>
                      <span>{consumableBuying === key ? "..." : c.name.toUpperCase()}</span>
                      <span className="flex items-center gap-0.5"><Diamond className="h-3 w-3" />{c.cost}</span>
                    </button>);
                })
              }
              <p className="text-[10px] text-muted-foreground/50">or press SPACE</p>
            </motion.div>

            {/* Pet reaction stays, but quiet and below the actions */}
            <PetGameReaction celebrate={isWin || (personalBest !== null && score > personalBest)} />

            {/* Everything else, collapsed */}
            <div>
              <button
                onClick={() => setShowDetails((v) => !v)}
                className="mx-auto flex items-center gap-1 text-[10px] uppercase tracking-[0.2em] text-muted-foreground/50 hover:text-muted-foreground">
                {showDetails ? "Hide details" : "Run details"}
                <ChevronDown className={`h-3 w-3 transition-transform ${showDetails ? "rotate-180" : ""}`} />
              </button>
              <AnimatePresence initial={false}>
                {showDetails &&
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden">
                    <div className="space-y-2 pt-2">
                      <ScoreComparison gameId={gameId} score={score} />
                      {streakLine &&
                        <p className={`text-[11px] ${streak >= 10 ? "text-destructive font-display animate-pulse" : "text-muted-foreground/60"}`}>
                          {streakLine}{streak >= 3 && <span className="ml-1 text-muted-foreground/40">({streak} in a row)</span>}
                        </p>
                      }
                      {rewards?.capNotice &&
                        <p className="text-[10px] text-muted-foreground/70">{rewards.capNotice}</p>
                      }
                    </div>
                  </motion.div>
                }
              </AnimatePresence>
            </div>

            {/* Fullscreen-only action grid */}
            {isFullscreen &&
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <button
                  onClick={() => window.dispatchEvent(new CustomEvent("open-game-leaderboard"))}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-neon-yellow/30 bg-neon-yellow/5 px-3 py-2 font-display text-[10px] tracking-widest text-neon-yellow hover:bg-neon-yellow/10 transition-colors">
                  <Trophy className="h-3.5 w-3.5" /> LEADERS
                </button>
                <button
                  onClick={() => window.dispatchEvent(new CustomEvent("open-game-rating-popover"))}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 font-display text-[10px] tracking-widest text-primary hover:bg-primary/10 transition-colors">
                  <Star className="h-3.5 w-3.5" /> RATE
                </button>
                <button
                  onClick={() => window.dispatchEvent(new CustomEvent("share-game-score", { detail: { score, gameId } }))}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-secondary/30 bg-secondary/5 px-3 py-2 font-display text-[10px] tracking-widest text-secondary hover:bg-secondary/10 transition-colors">
                  <Share2 className="h-3.5 w-3.5" /> SHARE
                </button>
                <button
                  onClick={() => window.dispatchEvent(new CustomEvent("navbar-fullscreen-toggle"))}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-muted-foreground/30 bg-muted/20 px-3 py-2 font-display text-[10px] tracking-widest text-muted-foreground hover:bg-muted/40 transition-colors">
                  <XIcon className="h-3.5 w-3.5" /> EXIT
                </button>
              </div>
            }
          </motion.div>
        }
      </AnimatePresence>
    </div>);

}
