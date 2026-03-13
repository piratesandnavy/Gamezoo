import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { playShoot, playCapture, playGameOver, playLevelUp } from "@/lib/game-sounds";

const COLS=11,ROWS=14;
interface Alien{x:number;y:number;alive:boolean;swooping:boolean;sy:number;}
interface Bullet{x:number;y:number;}

export default function GalagaGame({gameId,onGameOver,controlsPortalRef}:GameComponentProps){
  const startRef=useRef(Date.now());const savedRef=useRef(false);
  const [started,setStarted]=useState(false);const [px,setPx]=useState(5);const [score,setScore]=useState(0);
  const [wave,setWave]=useState(1);const [gameOver,setGameOver]=useState(false);
  const [aliens,setAliens]=useState<Alien[]>([]);const [bullets,setBullets]=useState<Bullet[]>([]);const [dir,setDir]=useState(1);
  const pxRef=useRef(5);pxRef.current=px;

  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const difficulty = useDifficulty(score, baseDifficulty);

  const spawnWave=(w:number)=>{
    const rows = Math.min(2 + Math.floor((w * difficulty.enemyMultiplier) / 2), 5);
    const a:Alien[]=[];
    for(let r=0;r<rows;r++)for(let c=2;c<COLS-2;c++)a.push({x:c,y:r+1,alive:true,swooping:false,sy:0});
    return a;
  };

  useEffect(()=>{if(!started||gameOver)return;
    const kd=(e:KeyboardEvent)=>{if(e.key==="ArrowLeft")setPx(p=>Math.max(0,p-1));if(e.key==="ArrowRight")setPx(p=>Math.min(COLS-1,p+1));if(e.key===" "){e.preventDefault();playShoot();setBullets(b=>b.length<3?[...b,{x:pxRef.current,y:ROWS-2}]:b);}};
    window.addEventListener("keydown",kd);return()=>window.removeEventListener("keydown",kd);
  },[started,gameOver]);

  useEffect(()=>{if(!started||gameOver)return;setAliens(spawnWave(wave));},[started,wave,gameOver]);

  useEffect(()=>{if(!started||gameOver)return;
    // Game loop speed scales with difficulty
    const loopSpeed = Math.max(120, 300 / difficulty.speedMultiplier);
    const swoopChance = 0.01 + difficulty.index * 0.01;
    const interval=setInterval(()=>{
      setBullets(prev=>prev.map(b=>({...b,y:b.y-1})).filter(b=>b.y>=0));
      setAliens(prev=>{
        let a=prev.map(al=>({...al}));const alive=a.filter(al=>al.alive);
        if(alive.length===0){setWave(w=>w+1);return[];}
        const mx=Math.max(...alive.map(al=>al.x)),mn=Math.min(...alive.map(al=>al.x));
        let d=dir;if(mx>=COLS-1&&d===1){d=-1;setDir(-1);}if(mn<=0&&d===-1){d=1;setDir(1);}
        a=a.map(al=>al.alive?{...al,x:al.x+d}:al);
        if(Math.random()<swoopChance){const sw=alive[Math.floor(Math.random()*alive.length)];if(sw)sw.swooping=true;}
        a.forEach(al=>{if(al.swooping){al.sy+=0.5;if(al.y+al.sy>ROWS){al.swooping=false;al.sy=0;}}});
        setBullets(bp=>{let nb=[...bp];a.forEach(al=>{if(!al.alive)return;const hi=nb.findIndex(b=>b.x===al.x&&(b.y===al.y||b.y===Math.floor(al.y+al.sy)));if(hi!==-1){al.alive=false;nb.splice(hi,1);playCapture();setScore(s=>s+50);}});return nb;});
        if(a.some(al=>al.alive&&(al.y>=ROWS-1||Math.floor(al.y+al.sy)>=ROWS-1))){playGameOver();setGameOver(true);}
        return a;
      });
    },loopSpeed);
    return()=>clearInterval(interval);
  },[started,gameOver,dir,difficulty.speedMultiplier,difficulty.index]);

  useEffect(()=>{if(gameOver&&!savedRef.current){savedRef.current=true;onGameOver(score,Math.round((Date.now()-startRef.current)/1000));}},[gameOver,score,onGameOver]);
  const restart=()=>{savedRef.current=false;startRef.current=Date.now();setPx(5);setScore(0);setWave(1);setDir(1);setBullets([]);setGameOver(false);setStarted(true);};

  if(!started)return(
    <div className="text-center space-y-4 py-8">
      <p className="text-[11rem] leading-none animate-float">🚀</p>
      <p className="font-display text-4xl text-foreground">GALAXY SWARM</p>
      <p className="text-sm text-muted-foreground">Blast alien swarms! Arrows to move, Space to shoot.</p>
      <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
      <button onClick={restart} className="rounded-lg bg-accent px-6 py-2 font-display text-sm text-accent-foreground tracking-wider hover:bg-accent/90">LAUNCH!</button>
      <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Aliens get faster and swoop more as you score!</p>
    </div>
  );

  return(<div className="flex flex-col h-full w-full gap-2">
    <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0">
      <span className="font-display text-accent">WAVE {wave}</span>
      <DifficultyBadge difficulty={difficulty} />
      <span className="font-display text-neon-yellow">🏆 {score}</span>
    </div>
    <div className="flex-1 min-h-0 flex items-center justify-center">
      <div className="grid gap-px rounded-lg overflow-hidden" style={{gridTemplateColumns:`repeat(${COLS},1fr)`,aspectRatio:'11/13',height:'100%',maxWidth:'100%'}}>
        {Array.from({length:ROWS},(_,y)=>Array.from({length:COLS},(_,x)=>{
          const isP=x===px&&y===ROWS-1;const al=aliens.find(a=>a.alive&&a.x===x&&(a.swooping?Math.floor(a.y+a.sy)===y:a.y===y));
          const bull=bullets.find(b=>b.x===x&&b.y===y);
          return <div key={`${x}-${y}`} className="aspect-square flex items-center justify-center text-xs">{isP?"🚀":al?"👾":bull?<span className="w-0.5 h-2 bg-neon-yellow"/>:""}</div>;
        }))}
      </div>
    </div>
    {(() => {
      const controls = (
        <div className="flex gap-2 justify-center flex-shrink-0">
          <button onClick={()=>setPx(p=>Math.max(0,p-1))} className="rounded bg-muted px-4 py-2 font-bold">←</button>
          <button onClick={()=>{playShoot();setBullets(b=>b.length<3?[...b,{x:pxRef.current,y:ROWS-2}]:b)}} className="rounded bg-primary px-4 py-2 text-primary-foreground font-display text-sm">FIRE</button>
          <button onClick={()=>setPx(p=>Math.min(COLS-1,p+1))} className="rounded bg-muted px-4 py-2 font-bold">→</button>
        </div>
      );
      return controlsPortalRef?.current ? createPortal(controls, controlsPortalRef.current) : controls;
    })()}
    {gameOver&&<motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3"><p className="font-display text-xl text-destructive">SWARM OVERWHELMED</p><p className="text-muted-foreground">Score: <span className="text-neon-yellow font-display">{score}</span></p><button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">TRY AGAIN</button></motion.div>}
  </div>);
}
