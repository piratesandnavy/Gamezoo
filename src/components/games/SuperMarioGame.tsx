import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { playJump, playCoin, playStomp, playHit, playLoseLife, playVictory, playGameOver } from "@/lib/game-sounds";

const W = 480, H = 270, GROUND = 230, GRAVITY = 0.5;

interface Platform { x:number; y:number; w:number; }
interface Coin { x:number; y:number; collected:boolean; }
interface Enemy { x:number; y:number; dx:number; alive:boolean; }
interface BgItem { x:number; y:number; emoji:string; size:string; }
interface BgCar { x:number; y:number; dx:number; emoji:string; }

interface DiffMultipliers {
  speedMult: number;
  enemyMult: number;
}

function createLevel(offset: number, diff: DiffMultipliers) {
  const platforms: Platform[] = [{x:-100+offset,y:GROUND,w:2000}];
  const coins: Coin[] = [];
  const enemies: Enemy[] = [];
  const bgTrees: BgItem[] = [];
  const bgHouses: BgItem[] = [];
  const gapBase = 120 * diff.speedMult;
  const enemyThreshold = Math.max(0.15, 0.7 - diff.enemyMult * 0.25);
  for (let i=0;i<8;i++) {
    const px = 150+i*gapBase+offset+Math.random()*40;
    const py = GROUND-40-Math.random()*60;
    platforms.push({x:px,y:py,w:60+Math.random()*40});
    coins.push({x:px+20,y:py-20,collected:false});
    if (Math.random()>enemyThreshold) enemies.push({x:px+30+offset,y:GROUND-16,dx:-1,alive:true});
  }
  // Generate background scenery
  for (let x = -50 + offset; x < 1200 + offset; x += 80 + Math.random() * 70) {
    bgTrees.push({ x, y: GROUND - 22, emoji: "🌳", size: "text-2xl" });
  }
  for (let x = 100 + offset; x < 1200 + offset; x += 200 + Math.random() * 100) {
    bgHouses.push({ x, y: GROUND - 30, emoji: "🏠", size: "text-3xl" });
  }
  const flagX = 1050 + (diff.speedMult - 1) * 200;
  return {platforms,coins,enemies,flagX,bgTrees,bgHouses};
}

type DeathPhase = null | "dying" | "done";

export default function SuperMarioGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started,setStarted] = useState(false);
  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const [score,setScore] = useState(0);
  const [gameOver,setGameOver] = useState(false);
  const [won,setWon] = useState(false);
  const [currentLevel, setCurrentLevel] = useState(1);
  const [psychedelicLevel, setPsychedelicLevel] = useState(30);
  const stateRef = useRef({x:40,y:GROUND-16,vy:0,onGround:true,cameraX:0,facingLeft:false,isMoving:false,frameCount:0,psychedelicLevel:30,flagX:1050,bgCars:[] as BgCar[],...createLevel(0,{speedMult:1,enemyMult:1})});
  const keysRef = useRef(new Set<string>());
  const [,setTick] = useState(0);
  const boardContainerRef = useRef<HTMLDivElement>(null);
  const [boardScale, setBoardScale] = useState(1);

  // Stomp pulse
  const stompTimeRef = useRef(0);
  const [stompActive, setStompActive] = useState(false);

  // Death phases
  const [deathPhase, setDeathPhase] = useState<DeathPhase>(null);

  const updateScale = useCallback(() => {
    const el = boardContainerRef.current;
    if (!el) return;
    const cw = el.clientWidth, ch = el.clientHeight;
    if (cw > 0 && ch > 0) {
      setBoardScale(Math.min(cw / W, ch / H, 2.5));
    }
  }, []);

  useEffect(() => {
    updateScale();
    window.addEventListener("resize", updateScale);
    return () => window.removeEventListener("resize", updateScale);
  }, [updateScale, started]);

  const difficulty = useDifficulty(score, baseDifficulty);

  useEffect(()=>{
    if(!started||gameOver)return;
    const kd=(e:KeyboardEvent)=>{keysRef.current.add(e.key);if([" ","ArrowUp","ArrowLeft","ArrowRight"].includes(e.key))e.preventDefault();};
    const ku=(e:KeyboardEvent)=>keysRef.current.delete(e.key);
    window.addEventListener("keydown",kd);window.addEventListener("keyup",ku);
    return()=>{window.removeEventListener("keydown",kd);window.removeEventListener("keyup",ku);};
  },[started,gameOver]);

  // Stomp pulse timer
  useEffect(() => {
    if (!stompActive) return;
    const t = setTimeout(() => setStompActive(false), 200);
    return () => clearTimeout(t);
  }, [stompActive]);

  // Death phase sequencer
  useEffect(() => {
    if (deathPhase === "dying") {
      const t = setTimeout(() => {
        setDeathPhase("done");
        setGameOver(true);
      }, 800);
      return () => clearTimeout(t);
    }
  }, [deathPhase]);

  const triggerDeath = useCallback((isWin: boolean) => {
    if (isWin) {
      setWon(true);
      setScore(sc => sc + 500);
      setGameOver(true);
      playVictory();
    } else {
      setDeathPhase("dying");
      playHit();
    }
  }, []);

  const diffMultsRef = useRef<DiffMultipliers>({speedMult:1,enemyMult:1});

  useEffect(()=>{
    diffMultsRef.current = { speedMult: difficulty.speedMultiplier, enemyMult: difficulty.enemyMultiplier };
  },[difficulty.speedMultiplier, difficulty.enemyMultiplier]);

  useEffect(()=>{
    if(!started||gameOver||deathPhase)return;
    const interval=setInterval(()=>{
      const s=stateRef.current;
      const keys=keysRef.current;
      const playerSpeed = 3 * diffMultsRef.current.speedMult;
      const moving = keys.has("ArrowLeft")||keys.has("a")||keys.has("ArrowRight")||keys.has("d");
      s.isMoving = moving;
      s.frameCount++;
      if(keys.has("ArrowLeft")||keys.has("a")){s.x-=playerSpeed;s.facingLeft=true;}
      if(keys.has("ArrowRight")||keys.has("d")){s.x+=playerSpeed;s.facingLeft=false;}
      if((keys.has("ArrowUp")||keys.has("w")||keys.has(" "))&&s.onGround){s.vy=-10;s.onGround=false;playJump();}
      s.vy+=GRAVITY;s.y+=s.vy;
      s.onGround=false;
      s.platforms.forEach(p=>{
        if(s.x+8>p.x&&s.x-8<p.x+p.w&&s.y+16>=p.y&&s.y+16<=p.y+10&&s.vy>=0){
          s.y=p.y-16;s.vy=0;s.onGround=true;
        }
      });
      if(s.y>H+50){playLoseLife();triggerDeath(false);return;}
      s.cameraX=s.x-W/3;
      // Coins: collecting sobers you up
      s.coins.forEach(c=>{
        if(!c.collected&&Math.hypot(s.x-c.x,s.y-c.y)<20){
          c.collected=true;
          playCoin();
          setScore(sc=>sc+50);
          s.psychedelicLevel = Math.max(0, s.psychedelicLevel - 10);
          setPsychedelicLevel(s.psychedelicLevel);
        }
      });
      const enemySpeedMult = diffMultsRef.current.speedMult;
      // Enemies: stomping intensifies the trip
      s.enemies.forEach(e=>{
        if(!e.alive)return;
        e.x+=e.dx * enemySpeedMult;
        if(Math.abs(s.x-e.x)<14&&Math.abs(s.y-e.y)<16){
          if(s.vy>0&&s.y<e.y){
            e.alive=false;s.vy=-8;playStomp();setScore(sc=>sc+100);
            setStompActive(true);
            s.psychedelicLevel = Math.min(100, s.psychedelicLevel + 15);
            setPsychedelicLevel(s.psychedelicLevel);
          }
          else{triggerDeath(false);}
        }
      });
      if(s.x>s.flagX){triggerDeath(true);}
      // Move background cars
      s.bgCars.forEach(c => { c.x += c.dx; });
      s.bgCars = s.bgCars.filter(c => c.x > s.cameraX - 60 && c.x < s.cameraX + W + 60);
      // Spawn new cars when sober
      if (s.psychedelicLevel < 50 && s.frameCount % 90 === 0) {
      const dir = Math.random() > 0.5 ? 1 : -1;
        const carEmojis = ["🚗", "🚙", "🚕", "🚘"];
        s.bgCars.push({ x: dir > 0 ? s.cameraX - 30 : s.cameraX + W + 30, y: GROUND - 8, dx: dir * (0.5 + Math.random()), emoji: carEmojis[Math.floor(Math.random() * carEmojis.length)] });
      }
      setTick(t=>t+1);
    },20);
    return()=>clearInterval(interval);
  },[started,gameOver,deathPhase,triggerDeath]);

  useEffect(()=>{if(gameOver&&!savedRef.current){savedRef.current=true;if(!won)playGameOver();onGameOver(score,Math.round((Date.now()-startRef.current)/1000));}},[gameOver,won,score,onGameOver]);

  const startLevel = useCallback((lvl: number) => {
    const dm = diffMultsRef.current;
    const level = createLevel(0, dm);
    savedRef.current=false;startRef.current=Date.now();
    stateRef.current={x:40,y:GROUND-16,vy:0,onGround:true,cameraX:0,facingLeft:false,isMoving:false,frameCount:0,psychedelicLevel:30,bgCars:[],...level};
    setCurrentLevel(lvl);
    setPsychedelicLevel(30);
    setScore(0);setGameOver(false);setWon(false);setStarted(true);setDeathPhase(null);setStompActive(false);
  }, []);

  const restart=()=>{ startLevel(1); };

  const nextLevel=()=>{
    setCurrentLevel(l => l+1);
    startLevel(currentLevel+1);
  };

  // Pick player emoji based on state
  const getPlayerEmoji = () => {
    const s = stateRef.current;
    if (deathPhase === "dying") return "😵";
    if (!s.onGround) return "🤸";
    if (s.isMoving) {
      return s.frameCount % 20 < 10 ? "🏃" : "🚶";
    }
    return "🧍";
  };

  // Running bob offset
  const getPlayerBob = () => {
    const s = stateRef.current;
    if (!s.onGround || !s.isMoving || deathPhase) return 0;
    return Math.sin(s.frameCount * 0.6) * 2;
  };

  if(!started){
    return(
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">🌀</p>
        <p className="font-display text-4xl text-foreground">PSYCHEDELIC ESCAPE</p>
        <p className="text-sm text-muted-foreground">Run, jump, collect coins and stomp enemies! Arrows to move, ↑/Space to jump.</p>
        <p className="text-xs text-muted-foreground/60">🪙 Coins calm you down · 🍄 Stomping mushrooms intensifies the trip!</p>
        <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
        <button onClick={restart} className="rounded-lg bg-secondary px-6 py-2 font-display text-sm text-secondary-foreground tracking-wider hover:bg-secondary/90">LET'S-A GO!</button>
      </div>
    );
  }

  const s=stateRef.current;
  const cx=s.cameraX;
  const pLvl = psychedelicLevel;
  const fc = s.frameCount;

  // === Psychedelic-level-driven visual effects ===
  const hueRotate = pLvl * 3.6; // 0–360
  const saturateVal = 1 + pLvl * 0.03; // 1–4
  const skewDeg = pLvl > 50 ? Math.sin(fc * 0.05) * (pLvl - 50) * 0.1 : 0;
  const breatheScale = pLvl > 75 ? Math.sin(fc * 0.03) * 0.02 : 0;
  const isDreamMode = pLvl >= 75;

  // Stomp pulse adds extra hue + scale
  const canvasScale = (stompActive ? boardScale * 1.03 : boardScale) + breatheScale;
  const canvasHue = stompActive ? hueRotate + 90 : hueRotate;

  // Dying board effects
  const isDying = deathPhase === "dying";
  const boardFilter = isDying
    ? `hue-rotate(${canvasHue}deg) blur(12px) saturate(0)`
    : `hue-rotate(${canvasHue}deg) saturate(${saturateVal})`;
  const boardTransform = isDying
    ? `scale(${canvasScale * 0.8}) skewX(0deg)`
    : `scale(${canvasScale}) skewX(${skewDeg}deg)`;

  // Dream-mode background gradient
  const dreamBg = isDreamMode
    ? `linear-gradient(${(fc * 2) % 360}deg, hsl(${(fc * 3) % 360} 80% 15%), hsl(${(fc * 3 + 120) % 360} 70% 10%), hsl(${(fc * 3 + 240) % 360} 90% 12%))`
    : pLvl > 40
      ? `linear-gradient(180deg, hsl(${canvasHue} 30% 8%), hsl(${(canvasHue + 60) % 360} 20% 5%))`
      : undefined;

  // Dream-mode board border glow
  const dreamBorder = isDreamMode
    ? `0 0 20px hsl(${(fc * 4) % 360} 100% 50%), 0 0 40px hsl(${(fc * 4 + 120) % 360} 100% 40%)`
    : pLvl > 50
      ? `0 0 ${(pLvl - 50) * 0.4}px hsl(${canvasHue} 80% 50%)`
      : undefined;

  // Platform glow for dream mode
  const platformStyle = (p: Platform) => {
    const base: React.CSSProperties = { left: p.x - cx, top: p.y, width: p.w, height: 8 };
    if (isDreamMode) {
      const glowHue = (fc * 3 + p.x) % 360;
      base.boxShadow = `0 0 12px hsl(${glowHue} 100% 60%), 0 -4px 20px hsl(${glowHue} 100% 50% / 0.4)`;
    } else if (pLvl > 40) {
      base.boxShadow = `0 0 ${(pLvl - 40) * 0.2}px hsl(${canvasHue} 70% 50% / 0.3)`;
    }
    return base;
  };

  // Coin aura for dream mode
  const coinStyle = (c: Coin) => {
    const base: React.CSSProperties = { left: c.x - cx - 6, top: c.y - 6 };
    if (isDreamMode) {
      base.filter = `drop-shadow(0 0 6px hsl(${(fc * 5 + c.x) % 360} 100% 70%))`;
    }
    return base;
  };

  // Psychedelic meter bar color
  const meterGradient = `linear-gradient(90deg, hsl(120 60% 50%), hsl(60 80% 50%) 30%, hsl(30 90% 50%) 60%, hsl(280 80% 50%) 80%, hsl(300 90% 40%))`;

  return(
    <div className="flex flex-col h-full w-full gap-2">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0">
        <span className="font-display text-secondary">🪙 {s.coins.filter(c=>c.collected).length}/{s.coins.length}</span>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground font-display">LVL {currentLevel}</span>
          <DifficultyBadge difficulty={difficulty} />
        </div>
        <span className="font-display text-neon-yellow">🏆 {score}</span>
      </div>

      {/* Psychedelic meter */}
      <div className="flex items-center gap-2 px-4 flex-shrink-0">
        <span className="text-xs font-display text-muted-foreground">🧠</span>
        <div className="flex-1 h-2 rounded-full bg-muted/50 overflow-hidden border border-border/30">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${pLvl}%`,
              background: meterGradient,
              boxShadow: pLvl > 60 ? `0 0 8px hsl(280 80% 60% / 0.6)` : undefined,
            }}
          />
        </div>
        <span className="text-xs font-display" style={{ color: pLvl > 75 ? 'hsl(280 80% 60%)' : pLvl > 40 ? 'hsl(40 80% 60%)' : 'hsl(120 60% 50%)' }}>
          {pLvl > 75 ? '🌀 DREAMING' : pLvl > 50 ? '😵‍💫 TRIPPING' : pLvl > 20 ? '😶‍🌫️ HAZY' : '😌 SOBER'}
        </span>
      </div>

      <div ref={boardContainerRef} className="flex-1 min-h-0 flex items-center justify-center overflow-hidden relative">
        <div
          className="relative rounded-xl overflow-hidden"
          style={{
            width: W,
            height: H,
            transform: boardTransform,
            transformOrigin: 'center center',
            filter: boardFilter,
            transition: isDying
              ? 'transform 0.8s ease-in, filter 0.8s ease-in'
              : stompActive
                ? 'transform 0.1s ease-out, filter 0.1s ease-out'
                : 'filter 0.3s ease, transform 0.3s ease',
            background: dreamBg || undefined,
            boxShadow: dreamBorder || undefined,
            border: isDreamMode ? 'none' : '1px solid hsl(var(--secondary) / 0.3)',
          }}
        >
          {/* Dream mode: animated rainbow overlay */}
          {isDreamMode && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: `radial-gradient(circle at ${50 + Math.sin(fc * 0.02) * 30}% ${50 + Math.cos(fc * 0.015) * 20}%, hsl(${(fc * 4) % 360} 80% 50% / 0.08), transparent 60%)`,
              }}
            />
          )}

          {/* Background scenery — emerges distorted ~50%, becomes real near 0% */}
          {pLvl < 50 && (() => {
            const clarity = Math.max(0, (50 - pLvl) / 50); // 0 at 50%, 1 at 0%
            const distortion = Math.max(0, (pLvl - 10) / 40); // 0 below 10%, 1 at 50%
            const blurPx = distortion * 4;
            const waveDeg = distortion * (Math.sin(fc * 0.08) * 3);
            const scaleWobble = 1 + distortion * (Math.sin(fc * 0.06) * 0.04);
            return (
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  opacity: Math.max(0.15, clarity),
                  filter: `blur(${blurPx}px)`,
                  transform: `skewX(${waveDeg}deg) scale(${scaleWobble})`,
                  transition: 'opacity 0.5s ease',
                }}
              >
                {s.bgHouses.map((h,i) => <div key={`h${i}`} className={`absolute ${h.size}`} style={{left:h.x-cx,top:h.y}}>{h.emoji}</div>)}
                {s.bgTrees.map((t,i) => <div key={`t${i}`} className={`absolute ${t.size}`} style={{left:t.x-cx,top:t.y}}>{t.emoji}</div>)}
                {s.bgCars.map((c,i) => <div key={`c${i}`} className="absolute text-lg" style={{left:c.x-cx,top:c.y,transform:c.dx>0?'scaleX(-1)':'scaleX(1)'}}>{c.emoji}</div>)}
              </div>
            );
          })()}

          {/* Ripple effect when scenery fades away at ~50% threshold */}
          <AnimatePresence>
            {pLvl >= 48 && pLvl <= 55 && (
              <motion.div
                className="absolute inset-0 pointer-events-none"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{
                  opacity: [0, 0.6, 0],
                  scale: [0.8, 1.3, 1.6],
                  borderRadius: ['50%', '30%', '0%'],
                }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.8, ease: "easeOut" }}
                style={{
                  background: `radial-gradient(circle, hsl(${(fc * 5) % 360} 80% 60% / 0.3), transparent 70%)`,
                  border: '2px solid hsl(280 80% 60% / 0.4)',
                }}
              />
            )}
          </AnimatePresence>

          {s.platforms.map((p,i)=><div key={i} className="absolute bg-neon-green/60 rounded-sm" style={platformStyle(p)} />)}
          {s.coins.filter(c=>!c.collected).map((c,i)=><div key={i} className="absolute text-sm" style={coinStyle(c)}>🪙</div>)}
          {s.enemies.filter(e=>e.alive).map((e,i)=><div key={i} className="absolute text-lg" style={{left:e.x-cx-8,top:e.y-8}}>🍄</div>)}
          <div className="absolute text-2xl" style={{left:(s.flagX+10)-cx,top:GROUND-32}}>🚩</div>

          {/* Player character — flips horizontally when moving left */}
          <motion.div
            className="absolute text-xl"
            style={{
              left: s.x - cx - 10,
              top: s.y - 8 + getPlayerBob(),
              transform: `${s.facingLeft ? "scaleX(-1)" : "scaleX(1)"} rotate(${!s.onGround && s.vy > 0 ? Math.min((s.vy / 10) * 360, 360) : 0}deg)`,
              filter: s.isMoving && s.onGround ? `drop-shadow(${s.facingLeft ? "4px" : "-4px"} 0 4px hsl(${(fc * 6) % 360} 80% 60% / 0.5))` : undefined,
            }}
            animate={isDying ? { scale: 0, rotate: 720, opacity: 0 } : {}}
            transition={isDying ? { duration: 0.8, ease: "easeIn" } : {}}
          >
            {getPlayerEmoji()}
          </motion.div>
        </div>
      </div>
      {(() => {
        const controls = (
          <div className="flex gap-3 justify-center flex-shrink-0">
            <button onTouchStart={()=>keysRef.current.add("ArrowLeft")} onTouchEnd={()=>keysRef.current.delete("ArrowLeft")} onMouseDown={()=>keysRef.current.add("ArrowLeft")} onMouseUp={()=>keysRef.current.delete("ArrowLeft")} className="rounded-lg bg-muted px-6 py-4 text-xl font-bold active:bg-primary/20 select-none">←</button>
            <button onTouchStart={()=>keysRef.current.add("ArrowUp")} onTouchEnd={()=>keysRef.current.delete("ArrowUp")} onMouseDown={()=>keysRef.current.add("ArrowUp")} onMouseUp={()=>keysRef.current.delete("ArrowUp")} className="rounded-lg bg-primary px-8 py-4 font-display text-base text-primary-foreground active:bg-primary/80 select-none">JUMP</button>
            <button onTouchStart={()=>keysRef.current.add("ArrowRight")} onTouchEnd={()=>keysRef.current.delete("ArrowRight")} onMouseDown={()=>keysRef.current.add("ArrowRight")} onMouseUp={()=>keysRef.current.delete("ArrowRight")} className="rounded-lg bg-muted px-6 py-4 text-xl font-bold active:bg-primary/20 select-none">→</button>
          </div>
        );
        return controls;
      })()}
      {(gameOver || deathPhase === "done") && (
        <motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3 flex-shrink-0">
          <p className={`font-display text-xl ${won?"text-neon-green":"text-destructive"}`}>{won?`LEVEL ${currentLevel} COMPLETE!`:"GAME OVER"}</p>
          <p className="text-muted-foreground">Score: <span className="text-neon-yellow font-display">{score}</span></p>
          <div className="flex gap-3 justify-center">
            {won && (
              <button onClick={nextLevel} className="rounded-lg bg-neon-green/80 px-6 py-2 font-display text-sm text-background tracking-wider hover:bg-neon-green">NEXT LEVEL →</button>
            )}
            <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">{won ? "RESTART" : "PLAY AGAIN"}</button>
          </div>
        </motion.div>
      )}
    </div>
  );
}
