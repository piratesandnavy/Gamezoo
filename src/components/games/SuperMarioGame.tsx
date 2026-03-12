import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";

const W = 320, H = 240, GROUND = 200, GRAVITY = 0.5;

// === Web Audio synth sounds ===
function sfx(fn: (ctx: AudioContext, g: GainNode) => void) {
  try { const ctx = new AudioContext(); const g = ctx.createGain(); g.connect(ctx.destination); fn(ctx, g); setTimeout(() => ctx.close(), 1500); } catch {}
}
function playCoinSound() {
  sfx((ctx, g) => {
    const o = ctx.createOscillator(); o.connect(g); o.type = "sine";
    o.frequency.setValueAtTime(988, ctx.currentTime);
    o.frequency.setValueAtTime(1319, ctx.currentTime + 0.07);
    g.gain.setValueAtTime(0.18, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
    o.start(ctx.currentTime); o.stop(ctx.currentTime + 0.15);
  });
}
function playJumpSound() {
  sfx((ctx, g) => {
    const o = ctx.createOscillator(); o.connect(g); o.type = "sine";
    o.frequency.setValueAtTime(300, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(600, ctx.currentTime + 0.12);
    g.gain.setValueAtTime(0.12, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
    o.start(ctx.currentTime); o.stop(ctx.currentTime + 0.15);
  });
}
function playStompSound() {
  sfx((ctx, g) => {
    const o = ctx.createOscillator(); o.connect(g); o.type = "square";
    o.frequency.setValueAtTime(200, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.1);
    g.gain.setValueAtTime(0.2, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
    o.start(ctx.currentTime); o.stop(ctx.currentTime + 0.15);
  });
}
function playHitSound() {
  sfx((ctx, g) => {
    const o = ctx.createOscillator(); o.connect(g); o.type = "sawtooth";
    o.frequency.setValueAtTime(400, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.3);
    g.gain.setValueAtTime(0.2, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    o.start(ctx.currentTime); o.stop(ctx.currentTime + 0.35);
  });
}
function playFallSound() {
  sfx((ctx, g) => {
    const o = ctx.createOscillator(); o.connect(g); o.type = "sine";
    o.frequency.setValueAtTime(500, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.5);
    g.gain.setValueAtTime(0.15, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    o.start(ctx.currentTime); o.stop(ctx.currentTime + 0.5);
  });
}
function playGameOverSound() {
  sfx((ctx, g) => {
    [260, 220, 196, 165].forEach((freq, i) => {
      const o = ctx.createOscillator(); o.connect(g); o.type = "sawtooth";
      o.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.2);
      g.gain.setValueAtTime(0.15, ctx.currentTime + i * 0.2);
      g.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + i * 0.2 + 0.2);
      o.start(ctx.currentTime + i * 0.2); o.stop(ctx.currentTime + i * 0.2 + 0.2);
    });
  });
}
function playWinSound() {
  sfx((ctx, g) => {
    [523, 659, 784, 1047].forEach((freq, i) => {
      const o = ctx.createOscillator(); o.connect(g); o.type = "sine";
      o.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.12);
      g.gain.setValueAtTime(0.18, ctx.currentTime + i * 0.12);
      g.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + i * 0.12 + 0.15);
      o.start(ctx.currentTime + i * 0.12); o.stop(ctx.currentTime + i * 0.12 + 0.15);
    });
  });
}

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

export default function SuperMarioGame({ gameId, onGameOver }: GameComponentProps) {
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

  // Compute scale to fill container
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

  useEffect(()=>{
    if(!started||gameOver)return;
    const interval=setInterval(()=>{
      const s=stateRef.current;
      const keys=keysRef.current;
      let speed=3;
      if(keys.has("ArrowLeft")||keys.has("a")){s.x-=speed;s.facingLeft=true;}
      if(keys.has("ArrowRight")||keys.has("d")){s.x+=speed;s.facingLeft=false;}
      if((keys.has("ArrowUp")||keys.has("w")||keys.has(" "))&&s.onGround){s.vy=-10;s.onGround=false;playJumpSound();}
      s.vy+=GRAVITY;s.y+=s.vy;
      s.onGround=false;
      s.platforms.forEach(p=>{
        if(s.x+8>p.x&&s.x-8<p.x+p.w&&s.y+16>=p.y&&s.y+16<=p.y+10&&s.vy>=0){
          s.y=p.y-16;s.vy=0;s.onGround=true;
        }
      });
      if(s.y>H+50){playFallSound();setGameOver(true);return;}
      s.cameraX=s.x-W/3;
      s.coins.forEach(c=>{if(!c.collected&&Math.hypot(s.x-c.x,s.y-c.y)<20){c.collected=true;playCoinSound();setScore(sc=>sc+50);}});
      // Enemy speed scales with difficulty
      const enemySpeedMult = difficulty.speedMultiplier;
      s.enemies.forEach(e=>{
        if(!e.alive)return;
        e.x+=e.dx * enemySpeedMult;
        if(Math.abs(s.x-e.x)<14&&Math.abs(s.y-e.y)<16){
          if(s.vy>0&&s.y<e.y){e.alive=false;s.vy=-8;playStompSound();setScore(sc=>sc+100);}
          else{playHitSound();setGameOver(true);}
        }
      });
      if(s.x>1050){setWon(true);setScore(sc=>sc+500);setGameOver(true);playWinSound();}
      setTick(t=>t+1);
    },20);
    return()=>clearInterval(interval);
  },[started,gameOver,difficulty.speedMultiplier]);

  useEffect(()=>{if(gameOver&&!savedRef.current){savedRef.current=true;if(!won)playGameOverSound();onGameOver(score,Math.round((Date.now()-startRef.current)/1000));}},[gameOver,won,score,onGameOver]);

  const restart=()=>{
    savedRef.current=false;startRef.current=Date.now();
    stateRef.current={x:40,y:GROUND-16,vy:0,onGround:true,cameraX:0,facingLeft:false,...createLevel(0)};
    setScore(0);setGameOver(false);setWon(false);setStarted(true);
  };

  if(!started){
    return(
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">🏃🍄</p>
        <p className="font-display text-4xl text-foreground">SUPER PLUMBER</p>
        <p className="text-sm text-muted-foreground">Run, jump, collect coins and stomp enemies! Arrows to move, ↑/Space to jump.</p>
        <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
        <button onClick={restart} className="rounded-lg bg-secondary px-6 py-2 font-display text-sm text-secondary-foreground tracking-wider hover:bg-secondary/90">LET'S-A GO!</button>
        <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Enemies speed up as you score!</p>
      </div>
    );
  }

  const s=stateRef.current;
  const cx=s.cameraX;
  return(
    <div className="flex flex-col h-full w-full gap-2">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0">
        <span className="font-display text-secondary">🪙 {s.coins.filter(c=>c.collected).length}/{s.coins.length}</span>
        <DifficultyBadge difficulty={difficulty} />
        <span className="font-display text-neon-yellow">🏆 {score}</span>
      </div>
      <div ref={boardContainerRef} className="flex-1 min-h-0 flex items-center justify-center overflow-hidden">
        <div className="relative rounded-xl border border-secondary/30 overflow-hidden bg-gradient-to-b from-primary/5 to-transparent" style={{width:W,height:H,transform:`scale(${boardScale})`,transformOrigin:'center center'}}>
          {s.platforms.map((p,i)=><div key={i} className="absolute bg-neon-green/60 rounded-sm" style={{left:p.x-cx,top:p.y,width:p.w,height:8}} />)}
          {s.coins.filter(c=>!c.collected).map((c,i)=><div key={i} className="absolute text-sm" style={{left:c.x-cx-6,top:c.y-6}}>🪙</div>)}
          {s.enemies.filter(e=>e.alive).map((e,i)=><div key={i} className="absolute text-lg" style={{left:e.x-cx-8,top:e.y-8}}>🍄</div>)}
          <div className="absolute text-2xl" style={{left:1060-cx,top:GROUND-32}}>🚩</div>
          <div className="absolute text-xl" style={{left:s.x-cx-10,top:s.y-8,transform:s.facingLeft?"scaleX(1)":"scaleX(-1)"}}>🏃</div>
        </div>
      </div>
      <div className="flex gap-3 justify-center flex-shrink-0">
        <button onTouchStart={()=>keysRef.current.add("ArrowLeft")} onTouchEnd={()=>keysRef.current.delete("ArrowLeft")} onMouseDown={()=>keysRef.current.add("ArrowLeft")} onMouseUp={()=>keysRef.current.delete("ArrowLeft")} className="rounded-lg bg-muted px-6 py-4 text-xl font-bold active:bg-primary/20 select-none">←</button>
        <button onTouchStart={()=>keysRef.current.add("ArrowUp")} onTouchEnd={()=>keysRef.current.delete("ArrowUp")} onMouseDown={()=>keysRef.current.add("ArrowUp")} onMouseUp={()=>keysRef.current.delete("ArrowUp")} className="rounded-lg bg-primary px-8 py-4 font-display text-base text-primary-foreground active:bg-primary/80 select-none">JUMP</button>
        <button onTouchStart={()=>keysRef.current.add("ArrowRight")} onTouchEnd={()=>keysRef.current.delete("ArrowRight")} onMouseDown={()=>keysRef.current.add("ArrowRight")} onMouseUp={()=>keysRef.current.delete("ArrowRight")} className="rounded-lg bg-muted px-6 py-4 text-xl font-bold active:bg-primary/20 select-none">→</button>
      </div>
      {gameOver&&(
        <motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3 flex-shrink-0">
          <p className={`font-display text-xl ${won?"text-neon-green":"text-destructive"}`}>{won?"LEVEL COMPLETE!":"GAME OVER"}</p>
          <p className="text-muted-foreground">Score: <span className="text-neon-yellow font-display">{score}</span></p>
          <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">PLAY AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}
