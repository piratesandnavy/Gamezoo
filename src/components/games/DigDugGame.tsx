import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
const SIZE=10;type Cell="dirt"|"tunnel"|"player"|"enemy"|"empty";
interface Enemy{x:number;y:number;alive:boolean;inflating:number;}
function initGrid(){const g:Cell[][]=Array.from({length:SIZE},()=>Array(SIZE).fill("dirt"));g[0][0]="tunnel";return g;}

export default function DigDugGame({gameId,onGameOver}:GameComponentProps){
  const startRef=useRef(Date.now());const savedRef=useRef(false);
  const [started,setStarted]=useState(false);const [grid,setGrid]=useState(initGrid);
  const [px,setPx]=useState(0);const [py,setPy]=useState(0);const [score,setScore]=useState(0);const [gameOver,setGameOver]=useState(false);
  const [enemies,setEnemies]=useState<Enemy[]>([{x:7,y:7,alive:true,inflating:0},{x:3,y:8,alive:true,inflating:0},{x:8,y:3,alive:true,inflating:0}]);
  const pRef=useRef({x:0,y:0});

  const move=useCallback((dx:number,dy:number)=>{
    if(gameOver)return;const nx=pRef.current.x+dx,ny=pRef.current.y+dy;
    if(nx<0||nx>=SIZE||ny<0||ny>=SIZE)return;
    pRef.current={x:nx,y:ny};setPx(nx);setPy(ny);
    setGrid(prev=>{const g=prev.map(r=>[...r]);g[ny][nx]="tunnel";return g;});
    // Check enemy hit (pump)
    setEnemies(prev=>prev.map(e=>{if(e.alive&&e.x===nx&&e.y===ny){
      const ni=e.inflating+1;if(ni>=3){setScore(s=>s+100);return{...e,alive:false,inflating:ni};}
      return{...e,inflating:ni};
    }return e;}));
  },[gameOver]);

  useEffect(()=>{if(!started||gameOver)return;
    const handler=(e:KeyboardEvent)=>{const map:Record<string,[number,number]>={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],w:[0,-1],s:[0,1],a:[-1,0],d:[1,0]};const d=map[e.key];if(d){e.preventDefault();move(d[0],d[1]);}};
    window.addEventListener("keydown",handler);return()=>window.removeEventListener("keydown",handler);
  },[started,gameOver,move]);

  // Enemy movement
  useEffect(()=>{if(!started||gameOver)return;
    const interval=setInterval(()=>{
      setEnemies(prev=>prev.map(e=>{if(!e.alive)return e;
        const dirs=[[0,1],[0,-1],[1,0],[-1,0]].filter(([dx,dy])=>{const nx=e.x+dx,ny=e.y+dy;return nx>=0&&nx<SIZE&&ny>=0&&ny<SIZE;});
        const pick=dirs[Math.floor(Math.random()*dirs.length)];if(!pick)return e;
        const ne={...e,x:e.x+pick[0],y:e.y+pick[1]};
        if(ne.x===pRef.current.x&&ne.y===pRef.current.y)setGameOver(true);
        return ne;
      }));
    },500);return()=>clearInterval(interval);
  },[started,gameOver]);

  const won=enemies.every(e=>!e.alive);
  useEffect(()=>{if(won&&started){setScore(s=>s+300);setGameOver(true);}},[won,started]);
  useEffect(()=>{if(gameOver&&!savedRef.current){savedRef.current=true;onGameOver(score,Math.round((Date.now()-startRef.current)/1000));}},[gameOver,score,onGameOver]);

  const restart=()=>{savedRef.current=false;startRef.current=Date.now();setGrid(initGrid());setPx(0);setPy(0);pRef.current={x:0,y:0};setEnemies([{x:7,y:7,alive:true,inflating:0},{x:3,y:8,alive:true,inflating:0},{x:8,y:3,alive:true,inflating:0}]);setScore(0);setGameOver(false);setStarted(true);};

  if(!started)return(<div className="text-center space-y-4 py-8"><p className="text-[11rem] leading-none animate-float">⛏️</p><p className="font-display text-4xl text-foreground">DIG DEEP</p><p className="text-sm text-muted-foreground">Dig tunnels and pump enemies! Arrow keys or WASD.</p><button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90 glow-cyan">DIG!</button></div>);

  return(<div className="space-y-3">
    <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm"><span className="font-display text-primary">🐛 {enemies.filter(e=>e.alive).length} left</span><span className="font-display text-neon-yellow">🏆 {score}</span></div>
    <div className="grid gap-px mx-auto rounded-lg overflow-hidden" style={{gridTemplateColumns:`repeat(${SIZE},1fr)`,maxWidth:300}}>
      {grid.map((row,y)=>row.map((cell,x)=>{
        const isP=px===x&&py===y;const enemy=enemies.find(e=>e.alive&&e.x===x&&e.y===y);
        return <div key={`${x}-${y}`} className={`aspect-square flex items-center justify-center text-sm ${cell==="dirt"?"bg-neon-yellow/20":"bg-muted/10"}`}>
          {isP?"⛏️":enemy?`🐛`:""}</div>;
      }))}
    </div>
    <div className="grid grid-cols-3 gap-2 max-w-[160px] mx-auto md:hidden">
      <div/><button onClick={()=>move(0,-1)} className="rounded bg-muted p-2 text-center font-bold active:bg-primary/20">↑</button><div/>
      <button onClick={()=>move(-1,0)} className="rounded bg-muted p-2 text-center font-bold active:bg-primary/20">←</button>
      <button onClick={()=>move(0,1)} className="rounded bg-muted p-2 text-center font-bold active:bg-primary/20">↓</button>
      <button onClick={()=>move(1,0)} className="rounded bg-muted p-2 text-center font-bold active:bg-primary/20">→</button>
    </div>
    {gameOver&&<motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3"><p className={`font-display text-xl ${won?"text-neon-green":"text-destructive"}`}>{won?"ALL CLEAR!":"CAUGHT!"}</p><button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">TRY AGAIN</button></motion.div>}
  </div>);
}
