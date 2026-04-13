import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { playDig, playCapture, playHit, playVictory, playGameOver } from "@/lib/game-sounds";

const SIZE=10;type Cell="dirt"|"tunnel"|"player"|"enemy"|"empty";
interface Enemy{x:number;y:number;alive:boolean;inflating:number;}
function initGrid(){const g:Cell[][]=Array.from({length:SIZE},()=>Array(SIZE).fill("dirt"));g[0][0]="tunnel";return g;}

export default function DigDugGame({gameId,onGameOver}:GameComponentProps){
  const startRef=useRef(Date.now());const savedRef=useRef(false);
  const [started,setStarted]=useState(false);const [grid,setGrid]=useState(initGrid);
  const [px,setPx]=useState(0);const [py,setPy]=useState(0);const [score,setScore]=useState(0);const [gameOver,setGameOver]=useState(false);
  const [enemies,setEnemies]=useState<Enemy[]>([{x:7,y:7,alive:true,inflating:0},{x:3,y:8,alive:true,inflating:0},{x:8,y:3,alive:true,inflating:0}]);
  const pRef=useRef({x:0,y:0});

  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const difficulty = useDifficulty(score, baseDifficulty);

  const move=useCallback((dx:number,dy:number)=>{
    if(gameOver)return;const nx=pRef.current.x+dx,ny=pRef.current.y+dy;
    if(nx<0||nx>=SIZE||ny<0||ny>=SIZE)return;
    pRef.current={x:nx,y:ny};setPx(nx);setPy(ny);
    setGrid(prev=>{const g=prev.map(r=>[...r]);if(g[ny][nx]==="dirt") playDig(); g[ny][nx]="tunnel";return g;});
    setEnemies(prev=>prev.map(e=>{if(e.alive&&e.x===nx&&e.y===ny){
      const ni=e.inflating+1;if(ni>=3){playCapture();setScore(s=>s+100);return{...e,alive:false,inflating:ni};}
      return{...e,inflating:ni};
    }return e;}));
  },[gameOver]);

  useEffect(()=>{if(!started||gameOver)return;
    const handler=(e:KeyboardEvent)=>{const map:Record<string,[number,number]>={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],w:[0,-1],s:[0,1],a:[-1,0],d:[1,0]};const d=map[e.key];if(d){e.preventDefault();move(d[0],d[1]);}};
    window.addEventListener("keydown",handler);return()=>window.removeEventListener("keydown",handler);
  },[started,gameOver,move]);

  useEffect(()=>{if(!started||gameOver)return;
    const enemySpeed = Math.max(200, 500 / difficulty.speedMultiplier);
    const chaseProbability = Math.min(0.85, 0.2 + difficulty.index * 0.2);
    const interval=setInterval(()=>{
      setEnemies(prev=>prev.map(e=>{if(!e.alive)return e;
        const dirs=[[0,1],[0,-1],[1,0],[-1,0]].filter(([dx,dy])=>{const nx=e.x+dx,ny=e.y+dy;return nx>=0&&nx<SIZE&&ny>=0&&ny<SIZE;});
        if(dirs.length===0)return e;
        const sorted=[...dirs].sort((a,b)=>{
          const da=Math.abs(e.x+a[0]-pRef.current.x)+Math.abs(e.y+a[1]-pRef.current.y);
          const db=Math.abs(e.x+b[0]-pRef.current.x)+Math.abs(e.y+b[1]-pRef.current.y);
          return da-db;
        });
        const pick=Math.random()<chaseProbability?sorted[0]:dirs[Math.floor(Math.random()*dirs.length)];
        const ne={...e,x:e.x+pick[0],y:e.y+pick[1]};
        if(ne.x===pRef.current.x&&ne.y===pRef.current.y){playHit();setGameOver(true);}
        return ne;
      }));
    },enemySpeed);return()=>clearInterval(interval);
  },[started,gameOver,difficulty.speedMultiplier,difficulty.index]);

  const won=enemies.every(e=>!e.alive);
  useEffect(()=>{if(won&&started){playVictory();setScore(s=>s+300);setGameOver(true);}},[won,started]);
  useEffect(()=>{if(gameOver&&!savedRef.current){savedRef.current=true;onGameOver(score,Math.round((Date.now()-startRef.current)/1000));}},[gameOver,score,onGameOver]);

  const restart=()=>{savedRef.current=false;startRef.current=Date.now();setGrid(initGrid());setPx(0);setPy(0);pRef.current={x:0,y:0};setEnemies([{x:7,y:7,alive:true,inflating:0},{x:3,y:8,alive:true,inflating:0},{x:8,y:3,alive:true,inflating:0}]);setScore(0);setGameOver(false);setStarted(true);};

  <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
  if(!started)return(<div className="text-center space-y-4 py-8"><p className="text-[11rem] leading-none animate-float">⛏️</p><p className="font-display text-4xl text-foreground">DIG DEEP</p><p className="text-sm text-muted-foreground">Dig tunnels and pump enemies! Arrow keys or WASD.</p><button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90 glow-cyan">DIG!</button><p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Enemies get faster and smarter as you score!</p></div>);

  return(<div className="flex flex-col h-full w-full gap-2">
    <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0"><span className="font-display text-primary">🐛 {enemies.filter(e=>e.alive).length} left</span><DifficultyBadge difficulty={difficulty} /><span className="font-display text-neon-yellow">🏆 {score}</span></div>
    <div className="flex-1 min-h-0 flex items-center justify-center">
      <div className="grid gap-px rounded-lg overflow-hidden" style={{gridTemplateColumns:`repeat(${SIZE},1fr)`,aspectRatio:'10/10',height:'100%',maxWidth:'100%'}}>
        {grid.map((row,y)=>row.map((cell,x)=>{
          const isP=px===x&&py===y;const enemy=enemies.find(e=>e.alive&&e.x===x&&e.y===y);
          return <div key={`${x}-${y}`} className={`aspect-square flex items-center justify-center text-sm ${cell==="dirt"?"bg-neon-yellow/20":"bg-muted/10"}`}>
            {isP?"⛏️":enemy?`🐛`:""}</div>;
        }))}
      </div>
    </div>
    {(() => {
      const controls = (
        <div className="grid grid-cols-3 gap-1 max-w-[220px] mx-auto flex-shrink-0">
          <div/><button onClick={()=>move(0,-1)} className="rounded bg-muted p-4 text-xl text-center font-bold active:scale-90 active:bg-primary/20 transition-transform">↑</button><div/>
          <button onClick={()=>move(-1,0)} className="rounded bg-muted p-4 text-xl text-center font-bold active:scale-90 active:bg-primary/20 transition-transform">←</button>
          <button onClick={()=>move(0,1)} className="rounded bg-muted p-4 text-xl text-center font-bold active:scale-90 active:bg-primary/20 transition-transform">↓</button>
          <button onClick={()=>move(1,0)} className="rounded bg-muted p-4 text-xl text-center font-bold active:scale-90 active:bg-primary/20 transition-transform">→</button>
        </div>
      );
      return controls;
    })()}
    {gameOver&&<motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3"><p className={`font-display text-xl ${won?"text-neon-green":"text-destructive"}`}>{won?"ALL CLEAR!":"CAUGHT!"}</p><button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">TRY AGAIN</button></motion.div>}
  </div>);
}
