import { useState, useCallback, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playCoin, playGameOver, playLevelUp } from "@/lib/game-sounds";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";

interface Character {
  name: string;
  emoji: string;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  skills: Skill[];
}

interface Skill {
  name: string;
  emoji: string;
  dmgMul: number;
  cost: number;
  type: "attack" | "heal";
  desc: string;
}

interface Enemy {
  name: string;
  emoji: string;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  xp: number;
  gold: number;
}

const PLAYER_SKILLS: Skill[] = [
  { name: "Strike", emoji: "⚔️", dmgMul: 1, cost: 0, type: "attack", desc: "Basic attack" },
  { name: "Shadow Slash", emoji: "🌑", dmgMul: 1.8, cost: 15, type: "attack", desc: "Dark energy slash" },
  { name: "Dragon Fang", emoji: "🐲", dmgMul: 2.5, cost: 25, type: "attack", desc: "Unleash dragon power" },
  { name: "Heal", emoji: "💚", dmgMul: 0, cost: 20, type: "heal", desc: "Restore 30 HP" },
];

const ENEMIES: Enemy[] = [
  { name: "Shadow Imp", emoji: "👿", hp: 20, maxHp: 20, atk: 5, def: 1, xp: 15, gold: 10 },
  { name: "Dark Wolf", emoji: "🐺", hp: 35, maxHp: 35, atk: 8, def: 2, xp: 25, gold: 15 },
  { name: "Cursed Knight", emoji: "🗡️", hp: 50, maxHp: 50, atk: 10, def: 4, xp: 40, gold: 25 },
  { name: "Undead Samurai", emoji: "⛩️", hp: 60, maxHp: 60, atk: 12, def: 5, xp: 50, gold: 30 },
  { name: "Demon Lord", emoji: "😈", hp: 100, maxHp: 100, atk: 18, def: 8, xp: 100, gold: 80 },
  { name: "Ancient Dragon", emoji: "🐉", hp: 150, maxHp: 150, atk: 22, def: 10, xp: 150, gold: 120 },
];

export default function ShadowQuestGame({ gameId, onGameOver }: GameComponentProps) {
  const { user, isAuthenticated } = useAuth();
  const startTimeRef = useRef<number>(Date.now());
  const [player, setPlayer] = useState<Character>({
    name: "Shadow Knight",
    emoji: "🦇",
    hp: 100,
    maxHp: 100,
    atk: 12,
    def: 3,
    skills: PLAYER_SKILLS,
  });
  const [mp, setMp] = useState(50);
  const [maxMp] = useState(50);
  const [started, setStarted] = useState(false);
  const [enemy, setEnemy] = useState<Enemy | null>(null);
  const [log, setLog] = useState<string[]>(["Your dark quest begins..."]);
  const [xp, setXp] = useState(0);
  const [level, setLevel] = useState(1);
  const [gold, setGold] = useState(0);
  const [battleCount, setBattleCount] = useState(0);
  const [isPlayerTurn, setIsPlayerTurn] = useState(true);
  const [gameOver, setGameOver] = useState(false);
  const [animatingHit, setAnimatingHit] = useState<"player" | "enemy" | null>(null);
  const savedRef = useRef(false);

  // Safe pet companion: cosmetic only — cannot take damage, cannot die.
  // Loaded from the user's home_pets row purely for the cheering visual.
  const [petCompanion, setPetCompanion] = useState<{ emoji: string; name: string | null } | null>(null);
  useEffect(() => {
    if (!user?.id || !isAuthenticated) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("home_pets")
        .select("emoji, name, seized_at, donated_at")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!cancelled && data && !(data as any).seized_at && !(data as any).donated_at) {
        setPetCompanion({ emoji: (data as any).emoji ?? "🐾", name: (data as any).name ?? null });
      }
    })();
    return () => { cancelled = true; };
  }, [user?.id, isAuthenticated]);

  // Save session on game over
  useEffect(() => {
    if (gameOver && !savedRef.current) {
      savedRef.current = true;
      const duration = Math.round((Date.now() - startTimeRef.current) / 1000);
      onGameOver(gold + battleCount * 10, duration);
    }
  }, [gameOver, gold, battleCount, onGameOver]);

  const addLog = (msg: string) => setLog(prev => [msg, ...prev].slice(0, 6));

  const spawnEnemy = useCallback(() => {
    const idx = Math.min(Math.floor(battleCount / 2), ENEMIES.length - 1);
    const base = ENEMIES[idx];
    const scaled: Enemy = {
      ...base,
      hp: Math.floor(base.hp * (1 + battleCount * 0.15)),
      maxHp: Math.floor(base.maxHp * (1 + battleCount * 0.15)),
      atk: Math.floor(base.atk * (1 + battleCount * 0.1)),
    };
    setEnemy(scaled);
    addLog(`⚠️ ${scaled.name} appears!`);
    setIsPlayerTurn(true);
  }, [battleCount]);

  const useSkill = (skill: Skill) => {
    if (!isPlayerTurn || !enemy || gameOver) return;
    if (skill.cost > mp) { addLog("Not enough MP!"); return; }

    setMp(m => m - skill.cost);

    if (skill.type === "heal") {
      const heal = 30 + level * 5;
      setPlayer(p => ({ ...p, hp: Math.min(p.maxHp, p.hp + heal) }));
      addLog(`💚 Healed for ${heal} HP!`);
      setIsPlayerTurn(false);
      setTimeout(() => enemyTurn(), 800);
      return;
    }

    const dmg = Math.max(1, Math.floor(player.atk * skill.dmgMul - enemy.def + (Math.random() * 4 - 2)));
    setAnimatingHit("enemy");
    setTimeout(() => setAnimatingHit(null), 300);

    const newHp = enemy.hp - dmg;
    addLog(`${skill.emoji} ${skill.name} deals ${dmg} damage!`);

    if (newHp <= 0) {
      setEnemy({ ...enemy, hp: 0 });
      addLog(`🎉 ${enemy.name} defeated! +${enemy.xp}XP +${enemy.gold}G`);
      setXp(x => {
        const newXp = x + enemy.xp;
        if (newXp >= level * 50) {
          setLevel(l => l + 1);
          setPlayer(p => ({ ...p, maxHp: p.maxHp + 10, atk: p.atk + 2, def: p.def + 1, hp: p.maxHp + 10 }));
          setMp(maxMp);
          addLog(`⬆️ LEVEL UP! Now level ${level + 1}!`);
          return 0;
        }
        return newXp;
      });
      setGold(g => g + enemy.gold);
      setBattleCount(b => b + 1);
      setTimeout(() => { setEnemy(null); }, 1000);
    } else {
      setEnemy({ ...enemy, hp: newHp });
      setIsPlayerTurn(false);
      setTimeout(() => enemyTurn(), 800);
    }
  };

  const enemyTurn = () => {
    if (!enemy || enemy.hp <= 0 || gameOver) return;
    const dmg = Math.max(1, enemy.atk - player.def + Math.floor(Math.random() * 3));
    setAnimatingHit("player");
    setTimeout(() => setAnimatingHit(null), 300);

    const newHp = player.hp - dmg;
    addLog(`${enemy.emoji} ${enemy.name} attacks for ${dmg}!`);

    if (newHp <= 0) {
      setPlayer(p => ({ ...p, hp: 0 }));
      playGameOver(); setGameOver(true);
      addLog("💀 You have fallen...");
    } else {
      setPlayer(p => ({ ...p, hp: newHp }));
      setMp(m => Math.min(maxMp, m + 5));
      setIsPlayerTurn(true);
    }
  };

  const restart = () => {
    savedRef.current = false;
    startTimeRef.current = Date.now();
    setStarted(true);
    setPlayer({ name: "Shadow Knight", emoji: "🦇", hp: 100, maxHp: 100, atk: 12, def: 3, skills: PLAYER_SKILLS });
    setMp(50);
    setEnemy(null);
    setLog(["A new quest begins..."]);
    setXp(0);
    setLevel(1);
    setGold(0);
    setBattleCount(0);
    setIsPlayerTurn(true);
    setGameOver(false);
  };

  if (!started) {
    return (
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">🦇</p>
        <p className="font-display text-4xl text-foreground">SHADOW QUEST</p>
        <p className="text-sm text-muted-foreground">Battle dark creatures in turn-based combat. Use skills wisely to survive!</p>
        {petCompanion && (
          <p className="text-xs text-neon-green/80 max-w-sm mx-auto flex items-center justify-center gap-1">
            <span className="text-base">{petCompanion.emoji}</span>
            <span>Your pet stays safe at home — they're just cheering you on.</span>
          </p>
        )}
        <button onClick={restart} className="rounded-lg bg-accent px-6 py-2 font-display text-sm text-accent-foreground tracking-wider hover:bg-accent/90 glow-purple">
          BEGIN QUEST
        </button>
        <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Earn points from gold and battles, 💎 gems based on your score, and streak bonuses. Defeat more enemies for rare collectibles!</p>
      </div>
    );
  }

  const hpBar = (current: number, max: number, color: string) => (
    <div className="h-2 rounded-full bg-muted overflow-hidden">
      <motion.div
        className={`h-full rounded-full ${color}`}
        animate={{ width: `${Math.max(0, (current / max) * 100)}%` }}
        transition={{ duration: 0.3 }}
      />
    </div>
  );

  return (
    <div className="space-y-4">
      {/* HUD */}
      <div className="flex items-center justify-between rounded-lg bg-muted/50 border border-accent/30 px-4 py-2 text-sm flex-wrap gap-2">
        <span className="font-display text-accent">LVL {level}</span>
        <span className="text-muted-foreground">XP {xp}/{level * 50}</span>
        <span className="text-neon-yellow">💰 {gold}</span>
        <span className="text-muted-foreground">Battles: {battleCount}</span>
      </div>

      {/* Battle Arena */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4 items-center min-h-[200px]">
        {/* Player */}
        <motion.div
          animate={animatingHit === "player" ? { x: [0, -5, 5, -5, 0] } : {}}
          className="rounded-xl bg-muted/20 neon-border p-4 text-center space-y-2 relative"
        >
          {/* Safe pet companion — cosmetic only, cannot be hurt */}
          {petCompanion && (
            <motion.div
              className="absolute -top-2 -right-2 text-2xl pointer-events-none select-none"
              animate={{ y: [0, -3, 0], rotate: [-5, 5, -5] }}
              transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
              title={`${petCompanion.name ?? "Your pet"} cheers you on (+5% atk, safe at home)`}
            >
              {petCompanion.emoji}
              <span className="absolute -bottom-1 -left-1 text-[8px] font-display tracking-widest text-neon-green bg-background/80 px-1 rounded">SAFE</span>
            </motion.div>
          )}
          <p className="text-4xl">{player.emoji}</p>
          <p className="font-display text-sm text-foreground">{player.name}</p>
          <div className="space-y-1">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>HP</span><span>{player.hp}/{player.maxHp}</span>
            </div>
            {hpBar(player.hp, player.maxHp, "bg-neon-green")}
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>MP</span><span>{mp}/{maxMp}</span>
            </div>
            {hpBar(mp, maxMp, "bg-primary")}
          </div>
          <div className="flex justify-center gap-3 text-xs text-muted-foreground">
            <span>⚔️{player.atk}</span>
            <span>🛡️{player.def}</span>
          </div>
        </motion.div>

        {/* VS */}
        <div className="text-center">
          <p className="font-display text-2xl text-muted-foreground/50">VS</p>
        </div>

        {/* Enemy */}
        <AnimatePresence mode="wait">
          {enemy ? (
            <motion.div
              key={enemy.name + battleCount}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={animatingHit === "enemy" ? { x: [0, 5, -5, 5, 0], opacity: 1, scale: 1 } : { opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.5 }}
              className="rounded-xl bg-muted/20 neon-border-magenta p-4 text-center space-y-2"
            >
              <p className="text-4xl">{enemy.emoji}</p>
              <p className="font-display text-sm text-secondary">{enemy.name}</p>
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>HP</span><span>{enemy.hp}/{enemy.maxHp}</span>
                </div>
                {hpBar(enemy.hp, enemy.maxHp, "bg-destructive")}
              </div>
              <div className="flex justify-center gap-3 text-xs text-muted-foreground">
                <span>⚔️{enemy.atk}</span><span>🛡️{enemy.def}</span>
              </div>
            </motion.div>
          ) : (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-xl bg-muted/10 border border-dashed border-border p-4 text-center">
              <p className="text-muted-foreground text-sm">No enemy</p>
              {!gameOver && (
                <button onClick={spawnEnemy} className="mt-2 rounded-lg bg-accent px-4 py-1.5 font-display text-xs text-accent-foreground tracking-wider hover:bg-accent/90">
                  FIND ENEMY
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Skills */}
      {enemy && enemy.hp > 0 && !gameOver && (
        <div className="grid grid-cols-2 gap-2">
          {player.skills.map((skill) => (
            <button
              key={skill.name}
              onClick={() => useSkill(skill)}
              disabled={!isPlayerTurn || skill.cost > mp}
              className={`rounded-lg border p-3 text-left transition-all ${
                isPlayerTurn && skill.cost <= mp
                  ? "border-accent/30 bg-muted/30 hover:bg-muted/60 text-foreground"
                  : "border-border/20 bg-muted/10 text-muted-foreground/50 cursor-not-allowed"
              }`}
            >
              <div className="flex items-center gap-2">
                <span>{skill.emoji}</span>
                <span className="text-sm font-medium">{skill.name}</span>
                {skill.cost > 0 && <span className="ml-auto text-xs text-primary">{skill.cost}MP</span>}
              </div>
              <p className="text-xs text-muted-foreground mt-1">{skill.desc}</p>
            </button>
          ))}
        </div>
      )}

      {/* Log */}
      <div className="rounded-lg bg-muted/20 border border-accent/10 p-3 space-y-1 max-h-24 overflow-y-auto scrollbar-hide">
        {log.map((msg, i) => (
          <p key={i} className={`text-xs ${i === 0 ? "text-foreground" : "text-muted-foreground/60"}`}>{msg}</p>
        ))}
      </div>

      {gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-3">
          <p className="font-display text-xl text-destructive">QUEST ENDED</p>
          <p className="text-muted-foreground">Level {level} | {battleCount} battles | {gold} gold</p>
          <button onClick={restart} className="rounded-lg bg-accent px-6 py-2 font-display text-sm text-accent-foreground tracking-wider hover:bg-accent/90">
            NEW QUEST
          </button>
        </motion.div>
      )}
    </div>
  );
}
