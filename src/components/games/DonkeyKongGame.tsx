import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { playJump, playScore, playHit, playVictory, playGameOver } from "@/lib/game-sounds";

const COLS=10,ROWS=12;
interface Barrel{x:number;y:number;id:number;}

export default function DonkeyKongGame({gameId,onGameOver,controlsPortalRef}:GameComponentProps){
  const startRef=useRef(Date.now());const savedRef=useRef(false);
  const [started,setStarted]=useState(false);const [px,setPx]=useState(1);const [py,setPy]=useState(ROWS-1);
  const [score,setScore]=useState(0);const [gameOver,setGameOver]=useState(false);
  const [barrels,setBarrels]=useState<Barrel[]>([]);const nextId=useRef(0);
  const [jumping,setJumping]=useState(false);
  const pRef=useRef({x:1,y:ROWS-1});
  const platforms=[[0,ROWS-1,COLS],[2,ROWS-4,COLS-2],[0,ROWS-7,COLS-2],[2,ROWS-10,COLS-2]];
  const isPlat=(x:number,y:number)=>platforms.some(([px2,py2,w])=>y===py2&&x>=px2&&x<px2+w);

  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const difficulty = useDifficulty(score, baseDifficulty);

  useEffect(()=>{
    if(!started||gameOver)return;
    const handler=(e:KeyboardEvent)=>{
      const p=pRef.current;
      if(e.key==="ArrowLeft"&&p.x>0){p.x--;setPx(p.x);}
      if(e.key==="ArrowRight"&&p.x<COLS-1){p.x++;setPx(p.x);}
      if((e.key==="ArrowUp"||e.key===" ")&&!jumping){
        playJump();
        setJumping(true);p.y-=3;setPy(p.y);setScore(s=>s+10);
        setTimeout(()=>{if(!isPlat(p.x,p.y)){p.y+=3;setPy(p.y);}setJumping(false);},300);
      }
      e.preventDefault();
    };
    window.addEventListener("keydown",handler);return()=>window.removeEventListener("keydown",handler);
  },[started,gameOver,jumping]);

  useEffect(()=>{
    if(!started||gameOver)return;
    const barrelSpeed = Math.max(120, 300 / difficulty.speedMultiplier);
    const spawnRate = Math.max(500, 1500 / difficulty.speedMultiplier);
    const interval=setInterval(()=>{
      setBarrels(prev=>{
        const nb=prev.map(b=>({...b,y:b.y+1})).filter(b=>b.y<ROWS);
        if(nb.some(b=>b.x===pRef.current.x&&b.y===pRef.current.y)){playHit();setGameOver(true);}
        return nb;
      });
    },barrelSpeed);
    const spawn=setInterval(()=>setBarrels(prev=>[...prev,{x:5+Math.floor(Math.random()*3),y:0,id:nextId.current++}]),spawnRate);
    return()=>{clearInterval(interval);clearInterval(spawn);};
  },[started,gameOver,difficulty.speedMultiplier]);

  useEffect(()=>{if(pRef.current.y<=1){playVictory();setScore(s=>s+500);setGameOver(true);}},[py]);
  useEffect(()=>{if(gameOver&&!savedRef.current){savedRef.current=true;onGameOver(score,Math.round((Date.now()-startRef.current)/1000));}},[gameOver,score,onGameOver]);

  const restart=()=>{savedRef.current=false;startRef.current=Date.now();setPx(1);setPy(ROWS-1);pRef.current={x:1,y:ROWS-1};setScore(0);setBarrels([]);setGameOver(false);setStarted(true);};

  <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
  if(!started)return(<div className="text-center space-y-4 py-8"><p className="text-[11rem] leading-none animate-float">🛢️</p><p className="font-display text-4xl text-foreground">BARREL DASH</p><p className="text-sm text-muted-foreground">Dodge barrels and climb to the top! Arrows to move, ↑ to jump.</p><button onClick={restart} className="rounded-lg bg-secondary px-6 py-2 font-display text-sm text-secondary-foreground tracking-wider hover:bg-secondary/90">CLIMB!</button><p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Barrels get faster and more frequent as you score!</p></div>);

  return(<div className="flex flex-col h-full w-full gap-2">
    <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0"><span className="font-display text-secondary">🛢️ BARREL DASH</span><DifficultyBadge difficulty={difficulty} /><span className="font-display text-neon-yellow">🏆 {score}</span></div>
    <div className="flex-1 min-h-0 flex items-center justify-center">
      <div className="grid gap-px rounded-lg overflow-hidden bg-border/10" style={{gridTemplateColumns:`repeat(${COLS},1fr)`,aspectRatio:'11/16',height:'100%',maxWidth:'100%'}}>
        {Array.from({length:ROWS},(_,y)=>Array.from({length:COLS},(_,x)=>{
          const isP=px===x&&py===y;const isB=barrels.some(b=>b.x===x&&b.y===y);
          const isPlatform=isPlat(x,y);const isApe=x===5&&y===0;
          return <div key={`${x}-${y}`} className={`aspect-square flex items-center justify-center text-xs ${isPlatform?"bg-neon-yellow/10":"bg-muted/5"}`}>{isApe?"🦍":isP?"🏃":isB?"🛢️":""}</div>;
        }))}
      </div>
    </div>
    {(() => {
      const controls = (
        <div className="flex gap-2 justify-center flex-shrink-0">
          <button onClick={()=>{pRef.current.x=Math.max(0,pRef.current.x-1);setPx(pRef.current.x);}} className="rounded bg-muted px-4 py-2 font-bold">←</button>
          <button onClick={()=>{if(!jumping){playJump();setJumping(true);pRef.current.y-=3;setPy(pRef.current.y);setScore(s=>s+10);setTimeout(()=>{setJumping(false);},300);}}} className="rounded bg-primary px-4 py-2 text-primary-foreground font-display text-sm">JUMP</button>
          <button onClick={()=>{pRef.current.x=Math.min(COLS-1,pRef.current.x+1);setPx(pRef.current.x);}} className="rounded bg-muted px-4 py-2 font-bold">→</button>
        </div>
      );
      return controlsPortalRef?.current ? createPortal(controls, controlsPortalRef.current) : controls;
    })()}
    {gameOver&&<motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3"><p className={`font-display text-xl ${py<=1?"text-neon-green":"text-destructive"}`}>{py<=1?"RESCUED!":"GAME OVER"}</p><p className="text-muted-foreground">Score: <span className="text-neon-yellow font-display">{score}</span></p><button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">TRY AGAIN</button></motion.div>}
  </div>);
}
