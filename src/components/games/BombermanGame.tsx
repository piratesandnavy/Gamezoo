import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { playGameOver, playScore } from "@/lib/game-sounds";

const SIZE=9;type Cell="wall"|"floor"|"bomb"|"fire"|"block";
function initGrid():Cell[][]{
  const g:Cell[][]=Array.from({length:SIZE},(_,y)=>Array.from({length:SIZE},(_,x)=>{
    if(x%2===0&&y%2===0)return"wall";
    if((x<=1&&y<=1))return"floor";
    return Math.random()<0.3?"block":"floor";
  }));
  g[0][0]="floor";g[0][1]="floor";g[1][0]="floor";
  return g;
}
interface Enemy{x:number;y:number;alive:boolean;}

export default function BombermanGame({gameId,onGameOver,controlsPortalRef}:GameComponentProps){
  const startRef=useRef(Date.now());const savedRef=useRef(false);
  const [started,setStarted]=useState(false);const [grid,setGrid]=useState(initGrid);
  const [px,setPx]=useState(0);const [py,setPy]=useState(0);const [score,setScore]=useState(0);const [gameOver,setGameOver]=useState(false);
  const [enemies,setEnemies]=useState<Enemy[]>([{x:8,y:8,alive:true},{x:6,y:6,alive:true}]);
  const pRef=useRef({x:0,y:0});

  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const difficulty = useDifficulty(score, baseDifficulty);

  const placeBomb=useCallback(()=>{
    const{x,y}=pRef.current;
    setGrid(prev=>{const g=prev.map(r=>[...r]);if(g[y][x]==="floor")g[y][x]="bomb";return g;});
    setTimeout(()=>{
      setGrid(prev=>{
        const g=prev.map(r=>[...r]);
        const bx=x,by=y;g[by][bx]="fire";
        [[0,1],[0,-1],[1,0],[-1,0]].forEach(([dx,dy])=>{
          const nx=bx+dx,ny=by+dy;
          if(nx>=0&&nx<SIZE&&ny>=0&&ny<SIZE&&g[ny][nx]!=="wall"){
            if(g[ny][nx]==="block"){g[ny][nx]="fire";playScore(); setScore(s=>s+10);}
            else g[ny][nx]="fire";
          }
        });
        setEnemies(prev=>prev.map(e=>{if(e.alive&&g[e.y]?.[e.x]==="fire"){playScore(); setScore(s=>s+100);return{...e,alive:false};}return e;}));
        if(g[pRef.current.y]?.[pRef.current.x]==="fire")playGameOver(); setGameOver(true);
        setTimeout(()=>setGrid(prev=>prev.map(r=>r.map(c=>c==="fire"?"floor":c))),500);
        return g;
      });
    },2000);
  },[]);

  const move=useCallback((dx:number,dy:number)=>{
    if(gameOver)return;const nx=pRef.current.x+dx,ny=pRef.current.y+dy;
    if(nx<0||nx>=SIZE||ny<0||ny>=SIZE)return;
    const cell=grid[ny][nx];if(cell==="wall"||cell==="block"||cell==="bomb")return;
    if(cell==="fire"){playGameOver(); setGameOver(true);return;}
    pRef.current={x:nx,y:ny};setPx(nx);setPy(ny);
  },[gameOver,grid]);

  useEffect(()=>{if(!started||gameOver)return;
    const handler=(e:KeyboardEvent)=>{
      const map:Record<string,[number,number]>={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],w:[0,-1],s:[0,1],a:[-1,0],d:[1,0]};
      if(e.key===" "){e.preventDefault();placeBomb();return;}
      const d=map[e.key];if(d){e.preventDefault();move(d[0],d[1]);}
    };
    window.addEventListener("keydown",handler);return()=>window.removeEventListener("keydown",handler);
  },[started,gameOver,move,placeBomb]);

  useEffect(()=>{if(!started||gameOver)return;
    const enemySpeed = Math.max(200, 600 / difficulty.speedMultiplier);
    const chaseProbability = Math.min(0.8, 0.15 + difficulty.index * 0.2);
    const interval=setInterval(()=>{setEnemies(prev=>prev.map(e=>{
      if(!e.alive)return e;
      const dirs=[[0,1],[0,-1],[1,0],[-1,0]].filter(([dx,dy])=>{const nx=e.x+dx,ny=e.y+dy;return nx>=0&&nx<SIZE&&ny>=0&&ny<SIZE&&grid[ny][nx]==="floor";});
      if(dirs.length===0)return e;
      const sorted=[...dirs].sort((a,b)=>{
        const da=Math.abs(e.x+a[0]-pRef.current.x)+Math.abs(e.y+a[1]-pRef.current.y);
        const db=Math.abs(e.x+b[0]-pRef.current.x)+Math.abs(e.y+b[1]-pRef.current.y);
        return da-db;
      });
      const pick=Math.random()<chaseProbability?sorted[0]:dirs[Math.floor(Math.random()*dirs.length)];
      const ne={...e,x:e.x+pick[0],y:e.y+pick[1]};
      if(ne.x===pRef.current.x&&ne.y===pRef.current.y)playGameOver(); setGameOver(true);
      return ne;
    }));},enemySpeed);return()=>clearInterval(interval);
  },[started,gameOver,grid,difficulty.speedMultiplier,difficulty.index]);

  const won=enemies.every(e=>!e.alive);
  useEffect(()=>{if(won&&started&&!gameOver){playScore(); setScore(s=>s+300);playGameOver(); setGameOver(true);}},[won,started,gameOver]);
  useEffect(()=>{if(gameOver&&!savedRef.current){savedRef.current=true;onGameOver(score,Math.round((Date.now()-startRef.current)/1000));}},[gameOver,score,onGameOver]);

  const restart=()=>{savedRef.current=false;startRef.current=Date.now();setGrid(initGrid());setPx(0);setPy(0);pRef.current={x:0,y:0};setEnemies([{x:8,y:8,alive:true},{x:6,y:6,alive:true}]);setScore(0);setGameOver(false);setStarted(true);};

  <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
  if(!started)return(<div className="text-center space-y-4 py-8"><p className="text-[11rem] leading-none animate-float">💥</p><p className="font-display text-4xl text-foreground">BOOM BOY</p><p className="text-sm text-muted-foreground">Place bombs with Space, move with arrows. Blast enemies!</p><button onClick={restart} className="rounded-lg bg-neon-yellow px-6 py-2 font-display text-sm text-background tracking-wider hover:opacity-90">BOOM!</button><p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Enemies get smarter and faster as you score!</p></div>);

  return(<div className="flex flex-col h-full w-full gap-2">
    <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0"><span className="font-display text-neon-yellow">💥 BOOM BOY</span><DifficultyBadge difficulty={difficulty} /><span className="font-display text-neon-yellow">🏆 {score}</span></div>
    <div className="flex-1 min-h-0 flex items-center justify-center">
      <div className="grid gap-px rounded-lg overflow-hidden" style={{gridTemplateColumns:`repeat(${SIZE},1fr)`,aspectRatio:'9/9',height:'100%',maxWidth:'100%'}}>
        {grid.map((row,y)=>row.map((cell,x)=>{
          const isP=px===x&&py===y;const enemy=enemies.find(e=>e.alive&&e.x===x&&e.y===y);
          return <div key={`${x}-${y}`} className={`aspect-square flex items-center justify-center text-sm ${cell==="wall"?"bg-muted-foreground/30":cell==="block"?"bg-neon-yellow/15":cell==="bomb"?"bg-destructive/20":cell==="fire"?"bg-neon-yellow/50":"bg-muted/10"}`}>
            {isP?"😎":enemy?"👹":cell==="bomb"?"💣":cell==="fire"?"🔥":cell==="block"?"📦":""}
          </div>;
        }))}
      </div>
    </div>
    {(() => {
      const controls = (
        <div className="flex flex-wrap gap-2 justify-center flex-shrink-0">
          <button onClick={()=>move(0,-1)} className="rounded bg-muted px-3 py-2 font-bold">↑</button>
          <button onClick={()=>move(-1,0)} className="rounded bg-muted px-3 py-2 font-bold">←</button>
          <button onClick={()=>move(0,1)} className="rounded bg-muted px-3 py-2 font-bold">↓</button>
          <button onClick={()=>move(1,0)} className="rounded bg-muted px-3 py-2 font-bold">→</button>
          <button onClick={placeBomb} className="rounded bg-destructive px-3 py-2 text-destructive-foreground font-display text-sm">💣</button>
        </div>
      );
      return controlsPortalRef?.current ? createPortal(controls, controlsPortalRef.current) : controls;
    })()}
    {gameOver&&<motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3"><p className={`font-display text-xl ${won?"text-neon-green":"text-destructive"}`}>{won?"ALL CLEAR!":"BLOWN UP!"}</p><button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">TRY AGAIN</button></motion.div>}
  </div>);
}
