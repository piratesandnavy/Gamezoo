import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { playJump, playScore, playHit, playVictory, playGameOver } from "@/lib/game-sounds";

// Simplified Q*bert: 7-row pyramid of cubes
const PYRAMID = [[0],[0,0],[0,0,0],[0,0,0,0],[0,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0,0]];

interface QEnemy{r:number;c:number;}

export default function QbertGame({gameId,onGameOver}:GameComponentProps){
  const startRef=useRef(Date.now());const savedRef=useRef(false);
  const [started,setStarted]=useState(false);const [score,setScore]=useState(0);const [gameOver,setGameOver]=useState(false);
  const [grid,setGrid]=useState(PYRAMID.map(r=>r.map(()=>0)));
  const [pr,setPr]=useState(0);const [pc,setPc]=useState(0);
  const [enemies,setEnemies]=useState<QEnemy[]>([]);
  const pRef=useRef({r:0,c:0});

  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const difficulty = useDifficulty(score, baseDifficulty);

  const move=(dr:number,dc:number)=>{
    if(gameOver)return;
    const nr=pr+dr,nc=pc+dc;
    if(nr<0||nr>=grid.length||nc<0||nc>=grid[nr].length){playHit();setGameOver(true);return;}
    playJump();
    setPr(nr);setPc(nc);pRef.current={r:nr,c:nc};
    setGrid(prev=>{const g=prev.map(r=>[...r]);if(g[nr][nc]===0){g[nr][nc]=1;playScore();setScore(s=>s+25);}return g;});
  };

  useEffect(()=>{if(!started||gameOver)return;
    const handler=(e:KeyboardEvent)=>{
      if(e.key==="ArrowDown"&&e.shiftKey){move(1,-1);}
      else if(e.key==="ArrowDown")move(1,0);
      else if(e.key==="ArrowUp"&&e.shiftKey)move(-1,0);
      else if(e.key==="ArrowUp")move(-1,-1<0?0:-1);
      else if(e.key==="ArrowLeft")move(0,-1);
      else if(e.key==="ArrowRight")move(0,1);
      else if(e.key==="q")move(-1,0);
      else if(e.key==="w")move(-1,-1);
      else if(e.key==="a")move(1,0);
      else if(e.key==="s")move(1,1);
      e.preventDefault();
    };
    window.addEventListener("keydown",handler);return()=>window.removeEventListener("keydown",handler);
  },[started,gameOver,pr,pc]);

  // Enemy spawning and movement — scales with difficulty
  useEffect(()=>{if(!started||gameOver)return;
    const enemySpeed = Math.max(400, 1200 / difficulty.speedMultiplier);
    const spawnRate = Math.max(1500, 4000 / difficulty.speedMultiplier);
    const spawnInterval=setInterval(()=>{
      const maxEnemies = Math.round(1 + difficulty.enemyMultiplier);
      if(enemies.length<maxEnemies){
        setEnemies(prev=>[...prev,{r:0,c:0}]);
      }
    },spawnRate);
    const moveInterval=setInterval(()=>{
      setEnemies(prev=>prev.map(e=>{
        const dirs=[[1,0],[1,1],[0,1],[0,-1]].filter(([dr,dc])=>{
          const nr=e.r+dr,nc=e.c+dc;
          return nr>=0&&nr<grid.length&&nc>=0&&nc<grid[nr].length;
        });
        if(dirs.length===0)return e;
        // Chase player sometimes
        const chaseProbability = Math.min(0.7, 0.1 + difficulty.index * 0.2);
        const sorted=[...dirs].sort((a,b)=>{
          const da=Math.abs(e.r+a[0]-pRef.current.r)+Math.abs(e.c+a[1]-pRef.current.c);
          const db=Math.abs(e.r+b[0]-pRef.current.r)+Math.abs(e.c+b[1]-pRef.current.c);
          return da-db;
        });
        const pick=Math.random()<chaseProbability?sorted[0]:dirs[Math.floor(Math.random()*dirs.length)];
        const ne={r:e.r+pick[0],c:e.c+pick[1]};
        if(ne.r===pRef.current.r&&ne.c===pRef.current.c){playHit();setGameOver(true);}
        return ne;
      }).filter(e=>e.r>=0&&e.r<grid.length&&e.c>=0&&e.c<grid[e.r].length));
    },enemySpeed);
    return()=>{clearInterval(spawnInterval);clearInterval(moveInterval);};
  },[started,gameOver,difficulty.speedMultiplier,difficulty.enemyMultiplier,difficulty.index,enemies.length,grid.length]);

  const won=grid.every(r=>r.every(c=>c===1));
  useEffect(()=>{if(won){playVictory();setScore(s=>s+500);setGameOver(true);}},[won]);
  useEffect(()=>{if(gameOver&&!savedRef.current){savedRef.current=true;onGameOver(score,Math.round((Date.now()-startRef.current)/1000));}},[gameOver,score,onGameOver]);

  const restart=()=>{savedRef.current=false;startRef.current=Date.now();setGrid(PYRAMID.map(r=>r.map(()=>0)));setPr(0);setPc(0);pRef.current={r:0,c:0};setEnemies([]);setScore(0);setGameOver(false);setStarted(true);};

  <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
  if(!started)return(<div className="text-center space-y-4 py-8"><p className="text-[11rem] leading-none animate-float">🔶</p><p className="font-display text-4xl text-foreground">CUBE HOPPER</p><p className="text-sm text-muted-foreground">Hop on all cubes to change their color. Q/W/A/S or arrows to hop!</p><button onClick={restart} className="rounded-lg bg-accent px-6 py-2 font-display text-sm text-accent-foreground tracking-wider hover:bg-accent/90">HOP!</button><p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Enemies appear and get smarter as you score!</p></div>);

  return(<div className="space-y-3">
    <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm"><span className="font-display text-accent">🔶 CUBES</span><DifficultyBadge difficulty={difficulty} /><span className="font-display text-neon-yellow">🏆 {score}</span></div>
    <div className="flex flex-col items-center gap-1 mx-auto">
      {grid.map((row,r)=><div key={r} className="flex gap-1">{row.map((cell,c)=>{
        const isP=r===pr&&c===pc;
        const isEnemy=enemies.some(e=>e.r===r&&e.c===c);
        return <div key={c} className={`w-8 h-8 sm:w-10 sm:h-10 rounded flex items-center justify-center text-sm cursor-pointer ${cell?"bg-neon-yellow/40 border border-neon-yellow/60":"bg-accent/20 border border-accent/30"} ${isP?"ring-2 ring-foreground":""}`}
          onClick={()=>{const dr=r-pr,dc=c-pc;if(Math.abs(dr)<=1&&Math.abs(dc)<=1&&(dr||dc))move(dr,dc);}}>
          {isP?"🟠":isEnemy?"🔴":""}
        </div>;
      })}</div>)}
    </div>
    {gameOver&&<motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3"><p className={`font-display text-xl ${won?"text-neon-green":"text-destructive"}`}>{won?"ALL COLORED!":"FELL OFF!"}</p><button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">TRY AGAIN</button></motion.div>}
  </div>);
}
