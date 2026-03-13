import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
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

function createLevel(offset:number) {
  const platforms: Platform[] = [{x:-100+offset,y:GROUND,w:2000}];
  const coins: Coin[] = [];
  const enemies: Enemy[] = [];
  for (let i=0;i<8;i++) {
    const px = 150+i*120+offset+Math.random()*40;
    const py = GROUND-40-Math.random()*60;
    platforms.push({x:px,y:py,w:60+Math.random()*40});
    coins.push({x:px+20,y:py-20,collected:false});
    if (Math.random()>0.5) enemies.push({x:px+30+offset,y:GROUND-16,dx:-1,alive:true});
  }
  return {platforms,coins,enemies};
}

const SHARD_POLYGONS = [
  "0% 0%, 50% 50%, 100% 0%",
  "100% 0%, 50% 50%, 100% 50%",
  "100% 50%, 50% 50%, 100% 100%",
  "100% 100%, 50% 50%, 50% 100%",
  "50% 100%, 50% 50%, 0% 100%",
  "0% 100%, 50% 50%, 0% 50%",
  "0% 50%, 50% 50%, 0% 0%",
];

const SHARD_EXITS = [
  { x: -40, y: -60, rotate: -25 },
  { x: 80, y: -50, rotate: 30 },
  { x: 90, y: 40, rotate: 20 },
  { x: 60, y: 80, rotate: -15 },
  { x: -20, y: 90, rotate: 25 },
  { x: -80, y: 50, rotate: -30 },
  { x: -70, y: -30, rotate: 20 },
];

type DeathPhase = null | "flash" | "fracture" | "done";

export default function SuperMarioGame({ gameId, onGameOver, controlsPortalRef }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started,setStarted] = useState(false);
  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const [score,setScore] = useState(0);
  const [gameOver,setGameOver] = useState(false);
  const [won,setWon] = useState(false);
  const stateRef = useRef({x:40,y:GROUND-16,vy:0,onGround:true,cameraX:0,facingLeft:false,...createLevel(0)});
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
      setBoardScale(Math.min(cw / W, ch / H));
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
    if (deathPhase === "flash") {
      const t = setTimeout(() => setDeathPhase("fracture"), 300);
      return () => clearTimeout(t);
    }
    if (deathPhase === "fracture") {
      const t = setTimeout(() => setDeathPhase("done"), 900);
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
      setDeathPhase("flash");
      playHit();
      setTimeout(() => {
        setGameOver(true);
      }, 1200);
    }
  }, []);

  useEffect(()=>{
    if(!started||gameOver||deathPhase)return;
    const interval=setInterval(()=>{
      const s=stateRef.current;
      const keys=keysRef.current;
      let speed=3;
      if(keys.has("ArrowLeft")||keys.has("a")){s.x-=speed;s.facingLeft=true;}
      if(keys.has("ArrowRight")||keys.has("d")){s.x+=speed;s.facingLeft=false;}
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
      s.coins.forEach(c=>{if(!c.collected&&Math.hypot(s.x-c.x,s.y-c.y)<20){c.collected=true;playCoin();setScore(sc=>sc+50);}});
      const enemySpeedMult = difficulty.speedMultiplier;
      s.enemies.forEach(e=>{
        if(!e.alive)return;
        e.x+=e.dx * enemySpeedMult;
        if(Math.abs(s.x-e.x)<14&&Math.abs(s.y-e.y)<16){
          if(s.vy>0&&s.y<e.y){
            e.alive=false;s.vy=-8;playStomp();setScore(sc=>sc+100);
            setStompActive(true);
          }
          else{triggerDeath(false);}
        }
      });
      if(s.x>1050){triggerDeath(true);}
      setTick(t=>t+1);
    },20);
    return()=>clearInterval(interval);
  },[started,gameOver,deathPhase,difficulty.speedMultiplier,triggerDeath]);

  useEffect(()=>{if(gameOver&&!savedRef.current){savedRef.current=true;if(!won)playGameOver();onGameOver(score,Math.round((Date.now()-startRef.current)/1000));}},[gameOver,won,score,onGameOver]);

  const restart=()=>{
    savedRef.current=false;startRef.current=Date.now();
    stateRef.current={x:40,y:GROUND-16,vy:0,onGround:true,cameraX:0,facingLeft:false,...createLevel(0)};
    setScore(0);setGameOver(false);setWon(false);setStarted(true);setDeathPhase(null);setStompActive(false);
  };

  if(!started){
    return(
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">🌀</p>
        <p className="font-display text-4xl text-foreground">PSYCHEDELIC ESCAPE</p>
        <p className="text-sm text-muted-foreground">Run, jump, collect coins and stomp enemies! Arrows to move, ↑/Space to jump.</p>
        <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
        <button onClick={restart} className="rounded-lg bg-secondary px-6 py-2 font-display text-sm text-secondary-foreground tracking-wider hover:bg-secondary/90">LET'S-A GO!</button>
        <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Enemies speed up as you score!</p>
      </div>
    );
  }

  const s=stateRef.current;
  const cx=s.cameraX;

  // Progressive hue shift based on score
  const hueShift = Math.min(score * 0.8, 360);
  // Stomp pulse adds extra hue + scale
  const canvasScale = stompActive ? boardScale * 1.03 : boardScale;
  const canvasHue = stompActive ? hueShift + 90 : hueShift;

  return(
    <div className="flex flex-col h-full w-full gap-2">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0">
        <span className="font-display text-secondary">🪙 {s.coins.filter(c=>c.collected).length}/{s.coins.length}</span>
        <DifficultyBadge difficulty={difficulty} />
        <span className="font-display text-neon-yellow">🏆 {score}</span>
      </div>
      <div ref={boardContainerRef} className="flex-1 min-h-0 flex items-center justify-center overflow-hidden relative w-full">
        <div
          className="relative rounded-xl border border-secondary/30 overflow-hidden bg-gradient-to-b from-primary/5 to-transparent w-full"
          style={{
            maxWidth: W,
            aspectRatio: `${W}/${H}`,
            transform: `scale(${canvasScale})`,
            transformOrigin: 'center center',
            filter: `hue-rotate(${canvasHue}deg)`,
            transition: stompActive ? 'transform 0.1s ease-out, filter 0.1s ease-out' : 'filter 0.5s ease',
          }}
        >
          {s.platforms.map((p,i)=><div key={i} className="absolute bg-neon-green/60 rounded-sm" style={{left:p.x-cx,top:p.y,width:p.w,height:8}} />)}
          {s.coins.filter(c=>!c.collected).map((c,i)=><div key={i} className="absolute text-sm" style={{left:c.x-cx-6,top:c.y-6}}>🪙</div>)}
          {s.enemies.filter(e=>e.alive).map((e,i)=><div key={i} className="absolute text-lg" style={{left:e.x-cx-8,top:e.y-8}}>🍄</div>)}
          <div className="absolute text-2xl" style={{left:1060-cx,top:GROUND-32}}>🚩</div>
          <div className="absolute text-xl" style={{left:s.x-cx-10,top:s.y-8,transform:s.facingLeft?"scaleX(1)":"scaleX(-1)"}}>🏃</div>
        </div>

        {/* Death chromatic flash overlay */}
        <AnimatePresence>
          {deathPhase === "flash" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-20 rounded-xl"
              style={{ filter: "invert(1)", backgroundColor: "white", mixBlendMode: "difference" }}
            />
          )}
        </AnimatePresence>

        {/* Reality fracture shards */}
        <AnimatePresence>
          {deathPhase === "fracture" && (
            <>
              {SHARD_POLYGONS.map((poly, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 1, x: 0, y: 0, rotate: 0 }}
                  animate={{
                    opacity: 0,
                    x: SHARD_EXITS[i].x,
                    y: SHARD_EXITS[i].y,
                    rotate: SHARD_EXITS[i].rotate,
                  }}
                  transition={{ duration: 0.8, ease: "easeIn" }}
                  className="absolute z-30 rounded-xl bg-gradient-to-b from-primary/5 to-transparent border border-secondary/30"
                  style={{
                    width: W * boardScale,
                    height: H * boardScale,
                    left: `calc(50% - ${(W * boardScale) / 2}px)`,
                    top: `calc(50% - ${(H * boardScale) / 2}px)`,
                    clipPath: `polygon(${poly})`,
                    filter: `hue-rotate(${hueShift + i * 40}deg)`,
                  }}
                />
              ))}
            </>
          )}
        </AnimatePresence>
      </div>
      {(() => {
        const controls = (
          <div className="flex gap-3 justify-center flex-shrink-0">
            <button onTouchStart={()=>keysRef.current.add("ArrowLeft")} onTouchEnd={()=>keysRef.current.delete("ArrowLeft")} onMouseDown={()=>keysRef.current.add("ArrowLeft")} onMouseUp={()=>keysRef.current.delete("ArrowLeft")} className="rounded-lg bg-muted px-6 py-4 text-xl font-bold active:bg-primary/20 select-none">←</button>
            <button onTouchStart={()=>keysRef.current.add("ArrowUp")} onTouchEnd={()=>keysRef.current.delete("ArrowUp")} onMouseDown={()=>keysRef.current.add("ArrowUp")} onMouseUp={()=>keysRef.current.delete("ArrowUp")} className="rounded-lg bg-primary px-8 py-4 font-display text-base text-primary-foreground active:bg-primary/80 select-none">JUMP</button>
            <button onTouchStart={()=>keysRef.current.add("ArrowRight")} onTouchEnd={()=>keysRef.current.delete("ArrowRight")} onMouseDown={()=>keysRef.current.add("ArrowRight")} onMouseUp={()=>keysRef.current.delete("ArrowRight")} className="rounded-lg bg-muted px-6 py-4 text-xl font-bold active:bg-primary/20 select-none">→</button>
          </div>
        );
        return controlsPortalRef?.current ? createPortal(controls, controlsPortalRef.current) : controls;
      })()}
      {(gameOver || deathPhase === "done") && (
        <motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3 flex-shrink-0">
          <p className={`font-display text-xl ${won?"text-neon-green":"text-destructive"}`}>{won?"LEVEL COMPLETE!":"GAME OVER"}</p>
          <p className="text-muted-foreground">Score: <span className="text-neon-yellow font-display">{score}</span></p>
          <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">PLAY AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}
