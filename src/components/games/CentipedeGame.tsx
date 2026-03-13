import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { playShoot, playCapture, playScore, playGameOver } from "@/lib/game-sounds";

const COLS=12,ROWS=16;
interface Seg{x:number;y:number;}
interface Bullet{x:number;y:number;}

export default function CentipedeGame({gameId,onGameOver,controlsPortalRef}:GameComponentProps){
  const startRef=useRef(Date.now());const savedRef=useRef(false);
  const [started,setStarted]=useState(false);const [px,setPx]=useState(6);const [score,setScore]=useState(0);const [gameOver,setGameOver]=useState(false);
  const [centipede,setCentipede]=useState<Seg[]>([]);const [bullets,setBullets]=useState<Bullet[]>([]);const [mushrooms]=useState<Set<string>>(()=>{const s=new Set<string>();for(let i=0;i<15;i++)s.add(`${Math.floor(Math.random()*COLS)},${3+Math.floor(Math.random()*(ROWS-5))}`);return s;});
  const [cDir,setCDir]=useState(1);const pxRef=useRef(6);pxRef.current=px;

  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const difficulty = useDifficulty(score, baseDifficulty);

  const spawnCent=()=>{const segs:Seg[]=[];for(let i=0;i<8;i++)segs.push({x:i,y:0});return segs;};

  useEffect(()=>{if(!started||gameOver)return;setCentipede(spawnCent());
    const kd=(e:KeyboardEvent)=>{if(e.key==="ArrowLeft")setPx(p=>Math.max(0,p-1));if(e.key==="ArrowRight")setPx(p=>Math.min(COLS-1,p+1));if(e.key===" "){e.preventDefault();playShoot();setBullets(b=>b.length<2?[...b,{x:pxRef.current,y:ROWS-2}]:b);}};
    window.addEventListener("keydown",kd);return()=>window.removeEventListener("keydown",kd);
  },[started,gameOver]);

  useEffect(()=>{if(!started||gameOver)return;
    const speed = Math.max(60, 150 / difficulty.speedMultiplier);
    const interval=setInterval(()=>{
      setBullets(prev=>prev.map(b=>({...b,y:b.y-1})).filter(b=>b.y>=0));
      setCentipede(prev=>{
        if(prev.length===0){playScore();setScore(s=>s+200);return spawnCent();}
        let d=cDir;const head=prev[0];
        let nx=head.x+d,ny=head.y;
        if(nx<0||nx>=COLS||mushrooms.has(`${nx},${ny}`)){ny++;d*=-1;setCDir(d);nx=head.x+d;}
        const newSegs=[{x:nx,y:ny},...prev.slice(0,-1)];
        setBullets(bp=>{let nb=[...bp];const idx=nb.findIndex(b=>newSegs.some(s=>s.x===b.x&&s.y===b.y));
          if(idx!==-1){const hitSeg=newSegs.findIndex(s=>s.x===nb[idx].x&&s.y===nb[idx].y);
            if(hitSeg!==-1){newSegs.splice(hitSeg,1);playCapture();setScore(s=>s+10);mushrooms.add(`${nb[idx].x},${nb[idx].y}`);}
            nb.splice(idx,1);}return nb;});
        if(newSegs.some(s=>s.y>=ROWS-1)){playGameOver();setGameOver(true);}
        return newSegs;
      });
    },speed);return()=>clearInterval(interval);
  },[started,gameOver,cDir,mushrooms,difficulty.speedMultiplier]);

  useEffect(()=>{if(gameOver&&!savedRef.current){savedRef.current=true;onGameOver(score,Math.round((Date.now()-startRef.current)/1000));}},[gameOver,score,onGameOver]);
  const restart=()=>{savedRef.current=false;startRef.current=Date.now();setPx(6);setScore(0);setBullets([]);setGameOver(false);setStarted(true);};

  <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
  if(!started)return(<div className="text-center space-y-4 py-8"><p className="text-[11rem] leading-none animate-float">🐛</p><p className="font-display text-4xl text-foreground">BUG BLASTER</p><p className="text-sm text-muted-foreground">Shoot the centipede! Each hit splits it. Arrows + Space.</p><button onClick={restart} className="rounded-lg bg-neon-green px-6 py-2 font-display text-sm text-background tracking-wider hover:opacity-90">BLAST!</button><p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Starts easy, centipede gets faster as you score!</p></div>);

  const centSet=new Set(centipede.map(s=>`${s.x},${s.y}`));
  return(<div className="flex flex-col h-full w-full gap-2">
    <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0"><span className="font-display text-neon-green">🐛 {centipede.length}</span><DifficultyBadge difficulty={difficulty} /><span className="font-display text-neon-yellow">🏆 {score}</span></div>
    <div className="flex-1 min-h-0 flex items-center justify-center">
      <div className="grid gap-px rounded-lg overflow-hidden" style={{gridTemplateColumns:`repeat(${COLS},1fr)`,aspectRatio:'13/15',height:'100%',maxWidth:'100%'}}>
        {Array.from({length:ROWS},(_,y)=>Array.from({length:COLS},(_,x)=>{
          const isP=x===px&&y===ROWS-1;const isCent=centSet.has(`${x},${y}`);const isMush=mushrooms.has(`${x},${y}`);const isBull=bullets.some(b=>b.x===x&&b.y===y);
          return <div key={`${x}-${y}`} className="aspect-square flex items-center justify-center text-xs">{isP?"🔺":isCent?"🐛":isMush?"🍄":isBull?<span className="w-0.5 h-2 bg-neon-green"/>:""}</div>;
        }))}
      </div>
    </div>
    {(() => {
      const controls = (
        <div className="flex gap-2 justify-center flex-shrink-0">
          <button onClick={()=>setPx(p=>Math.max(0,p-1))} className="rounded bg-muted px-4 py-2 font-bold">←</button>
          <button onClick={()=>{playShoot();setBullets(b=>b.length<2?[...b,{x:pxRef.current,y:ROWS-2}]:b)}} className="rounded bg-primary px-4 py-2 text-primary-foreground font-display text-sm">FIRE</button>
          <button onClick={()=>setPx(p=>Math.min(COLS-1,p+1))} className="rounded bg-muted px-4 py-2 font-bold">→</button>
        </div>
      );
      return controlsPortalRef?.current ? createPortal(controls, controlsPortalRef.current) : controls;
    })()}
    {gameOver&&<motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3"><p className="font-display text-xl text-destructive">OVERRUN!</p><button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">TRY AGAIN</button></motion.div>}
  </div>);
}
