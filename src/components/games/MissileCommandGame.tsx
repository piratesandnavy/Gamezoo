import { useState, useRef, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { playShoot, playCapture, playHit, playGameOver } from "@/lib/game-sounds";

const W = 480, H = 300;

interface Missile{x:number;y:number;id:number;}
interface Explosion{x:number;y:number;id:number;t:number;}

export default function MissileCommandGame({gameId,onGameOver}:GameComponentProps){
  const startRef=useRef(Date.now());const savedRef=useRef(false);
  const [started,setStarted]=useState(false);const [score,setScore]=useState(0);const [gameOver,setGameOver]=useState(false);
  const [missiles,setMissiles]=useState<Missile[]>([]);const [explosions,setExplosions]=useState<Explosion[]>([]);
  const [cities]=useState([60,140,220,340,420]);const [citiesAlive,setCitiesAlive]=useState([true,true,true,true,true]);
  const nextId=useRef(0);const containerRef=useRef<HTMLDivElement>(null);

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
    const spawnRate = Math.max(200, 800 / difficulty.speedMultiplier);
    const missileSpeed = 1 + difficulty.speedMultiplier;
    const spawn=setInterval(()=>{setMissiles(prev=>[...prev,{x:Math.random()*W,y:0,id:nextId.current++}]);},spawnRate);
    const tick=setInterval(()=>{
      setMissiles(prev=>prev.map(m=>({...m,y:m.y+missileSpeed})).filter(m=>{
        if(m.y>=H-20){
          const hitCity=cities.findIndex((cx,i)=>citiesAlive[i]&&Math.abs(m.x-cx)<20);
          if(hitCity!==-1)setCitiesAlive(prev=>{const n=[...prev];n[hitCity]=false;playHit();if(n.every(c=>!c)){playGameOver();setGameOver(true);}return n;});
          return false;
        }
        return true;
      }));
      setExplosions(prev=>prev.map(e=>({...e,t:e.t+1})).filter(e=>e.t<10));
      setMissiles(prev=>prev.filter(m=>{const hit=explosions.some(e=>Math.hypot(m.x-e.x,m.y-e.y)<30);if(hit){playCapture();setScore(s=>s+25);}return!hit;}));
    },50);
    return()=>{clearInterval(spawn);clearInterval(tick);};
  },[started,gameOver,cities,citiesAlive,explosions,difficulty.speedMultiplier]);

  const handleClick=(e:React.MouseEvent)=>{
    const rect=containerRef.current?.getBoundingClientRect();if(!rect)return;
    const x=(e.clientX-rect.left)/rect.width*W;const y=(e.clientY-rect.top)/rect.height*H;
    playShoot();
    setExplosions(prev=>[...prev,{x,y,id:nextId.current++,t:0}]);
  };

  useEffect(()=>{if(gameOver&&!savedRef.current){savedRef.current=true;onGameOver(score,Math.round((Date.now()-startRef.current)/1000));}},[gameOver,score,onGameOver]);
  const restart=()=>{savedRef.current=false;startRef.current=Date.now();setMissiles([]);setExplosions([]);setCitiesAlive([true,true,true,true,true]);setScore(0);setGameOver(false);setStarted(true);};

  <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
  if(!started)return(<div className="text-center space-y-4 py-8"><p className="text-[11rem] leading-none animate-float">🎯</p><p className="font-display text-4xl text-foreground">MISSILE GUARD</p><p className="text-sm text-muted-foreground">Click to launch counter-missiles! Defend your cities!</p><button onClick={restart} className="rounded-lg bg-secondary px-6 py-2 font-display text-sm text-secondary-foreground tracking-wider hover:bg-secondary/90">DEFEND!</button><p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Missiles get faster and more frequent as you score!</p></div>);

  return(<div className="flex flex-col h-full w-full gap-2">
    <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0"><span>🏙️ {citiesAlive.filter(Boolean).length}/5</span><DifficultyBadge difficulty={difficulty} /><span className="font-display text-neon-yellow">🏆 {score}</span></div>
    <div ref={boardContainerRef} className="flex-1 min-h-0 flex items-center justify-center overflow-hidden">
      <div ref={containerRef} onClick={handleClick} className="relative rounded-xl border border-secondary/30 overflow-hidden bg-background cursor-crosshair" style={{width:W,height:H,transform:`scale(${boardScale})`,transformOrigin:'center center'}}>
        {missiles.map(m=><div key={m.id} className="absolute w-1.5 h-4 bg-destructive rounded-full" style={{left:m.x,top:m.y}}/>)}
        {explosions.map(e=><div key={e.id} className="absolute rounded-full bg-neon-yellow/40 border border-neon-yellow" style={{left:e.x-15-e.t*2,top:e.y-15-e.t*2,width:30+e.t*4,height:30+e.t*4}}/>)}
        {cities.map((cx,i)=><div key={i} className="absolute bottom-0 text-lg" style={{left:cx-8}}>{citiesAlive[i]?"🏙️":"💥"}</div>)}
      </div>
    </div>
    {gameOver&&<motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3 flex-shrink-0"><p className="font-display text-xl text-destructive">CITIES DESTROYED</p><p className="text-muted-foreground">Score: <span className="text-neon-yellow font-display">{score}</span></p><button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">TRY AGAIN</button></motion.div>}
  </div>);
}
