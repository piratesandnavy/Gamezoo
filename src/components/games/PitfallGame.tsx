import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { playJump, playHit, playGameOver } from "@/lib/game-sounds";

const W=480,H=270,GRAVITY=0.4,GROUND=250;
interface Obstacle{x:number;type:"pit"|"log"|"scorpion";w:number;}

export default function PitfallGame({gameId,onGameOver}:GameComponentProps){
  const startRef=useRef(Date.now());const savedRef=useRef(false);
  const [started,setStarted]=useState(false);const [score,setScore]=useState(0);const [gameOver,setGameOver]=useState(false);
  const stateRef=useRef({y:GROUND-16,vy:0,scrollX:0,obstacles:[] as Obstacle[],nextSpawn:200});
  const keysRef=useRef(new Set<string>());const [,setTick]=useState(0);

  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");

  const boardContainerRef = useRef<HTMLDivElement>(null);
  const [boardScale, setBoardScale] = useState(1);
  const updateScale = useCallback(() => {
    const el = boardContainerRef.current;
    if (!el) return;
    const cw = el.clientWidth, ch = el.clientHeight;
    if (cw > 0 && ch > 0) setBoardScale(Math.min(cw / W, ch / H, 2.5));
  }, []);
  useEffect(() => { updateScale(); window.addEventListener("resize", updateScale); return () => window.removeEventListener("resize", updateScale); }, [updateScale, started]);

  const difficulty = useDifficulty(score, baseDifficulty);

  useEffect(()=>{if(!started||gameOver)return;
    const kd=(e:KeyboardEvent)=>{keysRef.current.add(e.key);if([" ","ArrowUp"].includes(e.key))e.preventDefault();};
    const ku=(e:KeyboardEvent)=>keysRef.current.delete(e.key);
    window.addEventListener("keydown",kd);window.addEventListener("keyup",ku);
    return()=>{window.removeEventListener("keydown",kd);window.removeEventListener("keyup",ku);};
  },[started,gameOver]);

  useEffect(()=>{if(!started||gameOver)return;
    const interval=setInterval(()=>{
      const s=stateRef.current;const keys=keysRef.current;
      const runSpeed = 2 + difficulty.speedMultiplier;
      s.scrollX+=runSpeed;setScore(sc=>sc+1);
      if((keys.has(" ")||keys.has("ArrowUp"))&&s.y>=GROUND-17){playJump();s.vy=-8;}
      s.vy+=GRAVITY;s.y+=s.vy;if(s.y>=GROUND-16){s.y=GROUND-16;s.vy=0;}
      // Spawn obstacles — more frequent at higher difficulty
      const spawnGap = Math.max(80, 150 / difficulty.speedMultiplier);
      if(s.scrollX>s.nextSpawn){
        const types:Array<"pit"|"log"|"scorpion">=["pit","log","scorpion"];
        s.obstacles.push({x:s.scrollX+W,type:types[Math.floor(Math.random()*3)],w:30});
        s.nextSpawn=s.scrollX+spawnGap+Math.random()*60;
      }
      const playerLeft=50,playerRight=66,playerBottom=s.y+16;
      s.obstacles.forEach(o=>{
        const ox=o.x-s.scrollX;
        if(ox>playerLeft-10&&ox<playerRight+10){
          if(o.type==="pit"&&playerBottom>=GROUND-16){playHit();setGameOver(true);}
          if(o.type==="scorpion"&&playerBottom>=GROUND-20){playHit();setGameOver(true);}
          if(o.type==="log"&&playerBottom>=GROUND-24&&s.y<=GROUND-8){playHit();setGameOver(true);}
        }
      });
      s.obstacles=s.obstacles.filter(o=>o.x-s.scrollX>-50);
      setTick(t=>t+1);
    },30);return()=>clearInterval(interval);
  },[started,gameOver,difficulty.speedMultiplier]);

  useEffect(()=>{if(gameOver&&!savedRef.current){savedRef.current=true;onGameOver(score,Math.round((Date.now()-startRef.current)/1000));}},[gameOver,score,onGameOver]);
  const restart=()=>{savedRef.current=false;startRef.current=Date.now();stateRef.current={y:GROUND-16,vy:0,scrollX:0,obstacles:[],nextSpawn:200};setScore(0);setGameOver(false);setStarted(true);};

  <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
  if(!started)return(<div className="text-center space-y-4 py-8"><p className="text-[11rem] leading-none animate-float">🌴</p><p className="font-display text-4xl text-foreground">JUNGLE RUN</p><p className="text-sm text-muted-foreground">Jump over obstacles in the jungle! Space or ↑ to jump.</p><button onClick={restart} className="rounded-lg bg-neon-green px-6 py-2 font-display text-sm text-background tracking-wider hover:opacity-90">RUN!</button><p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Speed and obstacles increase as you run!</p></div>);

  const s=stateRef.current;
  return(<div className="flex flex-col h-full w-full gap-2">
    <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0"><span className="font-display text-neon-green">🌴 JUNGLE RUN</span><DifficultyBadge difficulty={difficulty} /><span className="font-display text-neon-yellow">🏆 {score}</span></div>
    <div ref={boardContainerRef} className="flex-1 min-h-0 flex items-center justify-center overflow-hidden">
      <div className="relative rounded-xl border border-neon-green/30 overflow-hidden bg-gradient-to-b from-neon-green/5 to-neon-green/10" style={{width:W,height:H,transform:`scale(${boardScale})`,transformOrigin:'center center'}}>
        <div className="absolute left-0 right-0 bg-neon-green/20" style={{top:GROUND,height:H-GROUND}}/>
        <div className="absolute text-xl" style={{left:50,top:s.y}}>🏃</div>
        {s.obstacles.map((o,i)=>{const ox=o.x-s.scrollX;return <div key={i} className="absolute text-lg" style={{left:ox,top:o.type==="pit"?GROUND:GROUND-20}}>
          {o.type==="pit"?"🕳️":o.type==="scorpion"?"🦂":"🪵"}</div>;})}
      </div>
    </div>
    <button onClick={()=>{if(stateRef.current.y>=GROUND-17){playJump();stateRef.current.vy=-8;}}} className="w-full rounded bg-muted py-3 font-display text-sm text-foreground flex-shrink-0 active:bg-primary/20">TAP TO JUMP</button>
    {gameOver&&<motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3 flex-shrink-0"><p className="font-display text-xl text-destructive">GAME OVER</p><p className="text-muted-foreground">Distance: <span className="text-neon-yellow font-display">{score}</span></p><button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">TRY AGAIN</button></motion.div>}
  </div>);
}
