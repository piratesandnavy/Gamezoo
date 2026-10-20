import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, ChevronUp, Circle } from "lucide-react";
import type { GameComponentProps } from "@/pages/GamePage";
import GameOverScreen from "@/components/games/GameOverScreen";
import { useSpaceStart } from "@/hooks/use-space-start";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { playShoot, playCapture, playHit, playGameOver } from "@/lib/game-sounds";

const W = 480, H = 270;
interface Asteroid { x:number;y:number;dx:number;dy:number;size:number;id:number; }
interface Bullet { x:number;y:number;dx:number;dy:number; }

export default function AsteroidsGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const stateRef = useRef({
    px:W/2,py:H/2,angle:0,dx:0,dy:0,
    asteroids:[] as Asteroid[], bullets:[] as Bullet[], nextId:0
  });
  const keysRef = useRef(new Set<string>());
  const [,setTick] = useState(0);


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

  function spawnAsteroids(count:number) {
    const s = stateRef.current;
    const speedMult = difficulty.speedMultiplier;
    for (let i=0;i<count;i++) {
      const edge = Math.floor(Math.random()*4);
      let x=0,y=0;
      if(edge===0){x=Math.random()*W;y=0;} else if(edge===1){x=W;y=Math.random()*H;}
      else if(edge===2){x=Math.random()*W;y=H;} else {x=0;y=Math.random()*H;}
      s.asteroids.push({x,y,dx:(Math.random()-0.5)*2*speedMult,dy:(Math.random()-0.5)*2*speedMult,size:3,id:s.nextId++});
    }
  }

  useEffect(() => {
    if (!started||gameOver) return;
    const kd=(e:KeyboardEvent)=>{keysRef.current.add(e.key);if([" ","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.key))e.preventDefault();};
    const ku=(e:KeyboardEvent)=>keysRef.current.delete(e.key);
    window.addEventListener("keydown",kd); window.addEventListener("keyup",ku);
    return ()=>{window.removeEventListener("keydown",kd);window.removeEventListener("keyup",ku);};
  },[started,gameOver]);

  useEffect(() => {
    if (!started||gameOver) return;
    // Start with fewer asteroids at chill
    spawnAsteroids(Math.max(2, Math.round(4 * difficulty.enemyMultiplier)));
    const interval = setInterval(()=>{
      const s = stateRef.current;
      const keys = keysRef.current;
      if(keys.has("ArrowLeft")||keys.has("a")) s.angle -= 0.1;
      if(keys.has("ArrowRight")||keys.has("d")) s.angle += 0.1;
      if(keys.has("ArrowUp")||keys.has("w")) { s.dx+=Math.sin(s.angle)*0.15; s.dy-=Math.cos(s.angle)*0.15; }
      if(keys.has(" ")) {
        keys.delete(" "); playShoot();
        s.bullets.push({x:s.px,y:s.py,dx:Math.sin(s.angle)*5,dy:-Math.cos(s.angle)*5});
      }
      s.px=(s.px+s.dx+W)%W; s.py=(s.py+s.dy+H)%H;
      s.dx*=0.99; s.dy*=0.99;
      s.bullets = s.bullets.map(b=>({...b,x:b.x+b.dx,y:b.y+b.dy})).filter(b=>b.x>=0&&b.x<=W&&b.y>=0&&b.y<=H);
      s.asteroids.forEach(a=>{a.x=(a.x+a.dx+W)%W;a.y=(a.y+a.dy+H)%H;});
      const newAsteroids: Asteroid[] = [];
      s.asteroids = s.asteroids.filter(a=>{
        const hitIdx = s.bullets.findIndex(b=>Math.hypot(b.x-a.x,b.y-a.y)<a.size*8);
        if(hitIdx!==-1){
          s.bullets.splice(hitIdx,1); playCapture();
          setScore(sc=>sc+a.size*20);
          if(a.size>1){
            const sm = difficulty.speedMultiplier;
            newAsteroids.push({x:a.x,y:a.y,dx:a.dy*sm,dy:-a.dx*sm,size:a.size-1,id:s.nextId++});
            newAsteroids.push({x:a.x,y:a.y,dx:-a.dy*sm,dy:a.dx*sm,size:a.size-1,id:s.nextId++});
          }
          return false;
        }
        return true;
      });
      s.asteroids.push(...newAsteroids);
      if(s.asteroids.some(a=>Math.hypot(s.px-a.x,s.py-a.y)<a.size*7)) { playHit(); setGameOver(true); }
      if(s.asteroids.length<2) spawnAsteroids(Math.max(2, Math.round(3 * difficulty.enemyMultiplier)));
      setTick(t=>t+1);
    },30);
    return ()=>clearInterval(interval);
  },[started,gameOver]);

  useEffect(()=>{
    if(gameOver&&!savedRef.current){savedRef.current=true;onGameOver(score,Math.round((Date.now()-startRef.current)/1000));}
  },[gameOver,score,onGameOver]);

  const restart=()=>{
    savedRef.current=false;startRef.current=Date.now();
    stateRef.current={px:W/2,py:H/2,angle:0,dx:0,dy:0,asteroids:[],bullets:[],nextId:0};
    setScore(0);setGameOver(false);setStarted(true);
  };

  useSpaceStart(restart, !started);

  if(!started){
    return(
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">☄️</p>
        <p className="font-display text-4xl text-foreground">SPACE ROCKS</p>
        <p className="text-sm text-muted-foreground">Arrows to steer, ↑ to thrust, Space to shoot!</p>
        <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
        <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90 glow-cyan">LAUNCH</button>
        <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Starts gentle, asteroids get faster as you score!</p>
      </div>
    );
  }

  const s=stateRef.current;
  const sizeMap=[0,8,16,24];
  if(gameOver)return <GameOverScreen gameId="asteroids" score={score} onRestart={restart} skipSave />;
  return(
    <div className="flex flex-col h-full w-full gap-2">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0">
        <span className="font-display text-primary">☄️ {s.asteroids.length}</span>
        <DifficultyBadge difficulty={difficulty} />
        <span className="font-display text-neon-yellow">🏆 {score}</span>
      </div>
      <div ref={boardContainerRef} className="flex-1 min-h-0 flex items-center justify-center overflow-hidden">
        <div className="relative rounded-xl border border-primary/30 overflow-hidden bg-background" style={{width:W,height:H,transform:`scale(${boardScale})`,transformOrigin:'center center'}}>
          <div className="absolute text-lg" style={{left:s.px-8,top:s.py-8,transform:`rotate(${s.angle}rad)`}}>🔺</div>
          {s.bullets.map((b,i)=><div key={i} className="absolute w-1 h-1 bg-neon-yellow rounded-full" style={{left:b.x,top:b.y}} />)}
          {s.asteroids.map(a=><div key={a.id} className="absolute" style={{left:a.x-sizeMap[a.size]/2,top:a.y-sizeMap[a.size]/2,fontSize:sizeMap[a.size]}}>☄️</div>)}
        </div>
      </div>
      {!gameOver && (
        <div className="flex items-center justify-between px-4 py-2 flex-shrink-0">
          <div className="flex gap-2">
            <button
              className="touch-none w-12 h-12 md:w-14 md:h-14 rounded-full bg-muted/60 border border-primary/30 flex items-center justify-center active:bg-primary/30"
              onPointerDown={() => keysRef.current.add("ArrowLeft")}
              onPointerUp={() => keysRef.current.delete("ArrowLeft")}
              onPointerLeave={() => keysRef.current.delete("ArrowLeft")}
            ><ChevronLeft className="w-5 h-5 text-foreground" /></button>
            <button
              className="touch-none w-12 h-12 md:w-14 md:h-14 rounded-full bg-muted/60 border border-primary/30 flex items-center justify-center active:bg-primary/30"
              onPointerDown={() => keysRef.current.add("ArrowRight")}
              onPointerUp={() => keysRef.current.delete("ArrowRight")}
              onPointerLeave={() => keysRef.current.delete("ArrowRight")}
            ><ChevronRight className="w-5 h-5 text-foreground" /></button>
          </div>
          <div className="flex gap-2">
            <button
              className="touch-none w-12 h-12 md:w-14 md:h-14 rounded-full bg-muted/60 border border-accent/30 flex items-center justify-center active:bg-accent/30"
              onPointerDown={() => keysRef.current.add("ArrowUp")}
              onPointerUp={() => keysRef.current.delete("ArrowUp")}
              onPointerLeave={() => keysRef.current.delete("ArrowUp")}
            ><ChevronUp className="w-5 h-5 text-foreground" /></button>
            <button
              className="touch-none w-12 h-12 md:w-14 md:h-14 rounded-full bg-destructive/60 border border-destructive/30 flex items-center justify-center active:bg-destructive/40"
              onPointerDown={() => keysRef.current.add(" ")}
              onPointerUp={() => keysRef.current.delete(" ")}
              onPointerLeave={() => keysRef.current.delete(" ")}
            ><Circle className="w-4 h-4 text-foreground fill-foreground" /></button>
          </div>
        </div>
      )}
      {gameOver && (
        <GameOverScreen gameId="asteroids" score={score} onRestart={restart} skipSave />
      )}
    </div>
  );
}
