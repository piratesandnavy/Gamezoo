import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { playBumper, playFlipper, playBounce, playLoseLife, playGameOver } from "@/lib/game-sounds";

const W=250,H=400,BALL_R=6;
const BUMPERS=[{x:80,y:120,r:15},{x:170,y:120,r:15},{x:125,y:200,r:15},{x:60,y:280,r:12},{x:190,y:280,r:12}];

export default function PinballGame({gameId,onGameOver,controlsPortalRef}:GameComponentProps){
  const startRef=useRef(Date.now());const savedRef=useRef(false);
  const [started,setStarted]=useState(false);const [score,setScore]=useState(0);const [balls,setBalls]=useState(3);const [gameOver,setGameOver]=useState(false);
  const stateRef=useRef({bx:125,by:50,bdx:2,bdy:3,leftFlip:false,rightFlip:false});
  const [,setTick]=useState(0);

  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");

  const boardContainerRef = useRef<HTMLDivElement>(null);
  const [boardScale, setBoardScale] = useState(1);
  const updateScale = useCallback(() => {
    const el = boardContainerRef.current;
    if (!el) return;
    const cw = el.clientWidth, ch = el.clientHeight;
    if (cw > 0 && ch > 0) setBoardScale(Math.min(cw / W, ch / H));
  }, []);
  useEffect(() => { updateScale(); window.addEventListener("resize", updateScale); return () => window.removeEventListener("resize", updateScale); }, [updateScale, started]);

  const difficulty = useDifficulty(score, baseDifficulty);

  useEffect(()=>{if(!started||gameOver)return;
    const kd=(e:KeyboardEvent)=>{if(e.key==="ArrowLeft"||e.key==="z"){stateRef.current.leftFlip=true;playFlipper();}if(e.key==="ArrowRight"||e.key==="/"){stateRef.current.rightFlip=true;playFlipper();}};
    const ku=(e:KeyboardEvent)=>{if(e.key==="ArrowLeft"||e.key==="z")stateRef.current.leftFlip=false;if(e.key==="ArrowRight"||e.key==="/")stateRef.current.rightFlip=false;};
    window.addEventListener("keydown",kd);window.addEventListener("keyup",ku);
    return()=>{window.removeEventListener("keydown",kd);window.removeEventListener("keyup",ku);};
  },[started,gameOver]);

  useEffect(()=>{if(!started||gameOver)return;
    const gravityMult = difficulty.speedMultiplier;
    const interval=setInterval(()=>{
      const s=stateRef.current;
      s.bdy+=0.15 * gravityMult;s.bx+=s.bdx;s.by+=s.bdy;
      if(s.bx<=BALL_R){s.bx=BALL_R;s.bdx=Math.abs(s.bdx);}
      if(s.bx>=W-BALL_R){s.bx=W-BALL_R;s.bdx=-Math.abs(s.bdx);}
      if(s.by<=BALL_R){s.by=BALL_R;s.bdy=Math.abs(s.bdy);}
      BUMPERS.forEach(b=>{const dist=Math.hypot(s.bx-b.x,s.by-b.y);if(dist<b.r+BALL_R){
        const angle=Math.atan2(s.by-b.y,s.bx-b.x);s.bdx=Math.cos(angle)*4;s.bdy=Math.sin(angle)*4;
        playBumper(); setScore(sc=>sc+50);
      }});
      const flipY=H-40;
      if(s.by>=flipY&&s.by<=flipY+10){
        if(s.leftFlip&&s.bx>50&&s.bx<140){playBounce();s.bdy=-6-Math.random()*2;s.bdx=(s.bx-95)/20;setScore(sc=>sc+10);}
        if(s.rightFlip&&s.bx>110&&s.bx<200){playBounce();s.bdy=-6-Math.random()*2;s.bdx=(s.bx-155)/20;setScore(sc=>sc+10);}
      }
      if(s.by>H){
        playLoseLife();
        const livesLeft = Math.max(1, Math.round(3 * difficulty.forgivenessMultiplier));
        if(balls<=1){playGameOver();setGameOver(true);setBalls(0);}
        else{setBalls(b=>b-1);s.bx=125;s.by=50;s.bdx=2;s.bdy=3;}
      }
      const maxSpeed = 6 + difficulty.speedMultiplier;
      s.bdx=Math.max(-maxSpeed,Math.min(maxSpeed,s.bdx));s.bdy=Math.max(-8-difficulty.speedMultiplier,Math.min(8+difficulty.speedMultiplier,s.bdy));
      setTick(t=>t+1);
    },16);return()=>clearInterval(interval);
  },[started,gameOver,balls,difficulty.speedMultiplier,difficulty.forgivenessMultiplier]);

  useEffect(()=>{if(gameOver&&!savedRef.current){savedRef.current=true;onGameOver(score,Math.round((Date.now()-startRef.current)/1000));}},[gameOver,score,onGameOver]);
  const restart=()=>{savedRef.current=false;startRef.current=Date.now();stateRef.current={bx:125,by:50,bdx:2,bdy:3,leftFlip:false,rightFlip:false};setScore(0);setBalls(3);setGameOver(false);setStarted(true);};

  <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
  if(!started)return(<div className="text-center space-y-4 py-8"><p className="text-[11rem] leading-none animate-float">🔮</p><p className="font-display text-4xl text-foreground">CYBER PINBALL</p><p className="text-sm text-muted-foreground">Left/Right arrows or Z/? for flippers. Keep the ball alive!</p><button onClick={restart} className="rounded-lg bg-accent px-6 py-2 font-display text-sm text-accent-foreground tracking-wider hover:bg-accent/90">LAUNCH</button><p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Ball gets faster as you score!</p></div>);

  const s=stateRef.current;
  return(<div className="flex flex-col h-full w-full gap-2">
    <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0"><span>🔮 ×{balls}</span><DifficultyBadge difficulty={difficulty} /><span className="font-display text-neon-yellow">🏆 {score}</span></div>
    <div ref={boardContainerRef} className="flex-1 min-h-0 flex items-center justify-center overflow-hidden">
      <div className="relative rounded-xl border border-accent/30 overflow-hidden bg-background" style={{width:W,height:H,transform:`scale(${boardScale})`,transformOrigin:'center center'}}>
        {BUMPERS.map((b,i)=><div key={i} className="absolute rounded-full bg-accent/30 border border-accent/50" style={{left:b.x-b.r,top:b.y-b.r,width:b.r*2,height:b.r*2}}/>)}
        <div className={`absolute h-2 rounded transition-transform ${s.leftFlip?"bg-primary glow-cyan -rotate-12":"bg-muted rotate-12"}`} style={{left:50,top:H-40,width:80}}/>
        <div className={`absolute h-2 rounded transition-transform ${s.rightFlip?"bg-primary glow-cyan rotate-12":"bg-muted -rotate-12"}`} style={{left:120,top:H-40,width:80}}/>
        <div className="absolute bg-neon-yellow rounded-full glow-cyan" style={{left:s.bx-BALL_R,top:s.by-BALL_R,width:BALL_R*2,height:BALL_R*2}}/>
      </div>
    </div>
    {(() => {
      const controls = (
        <div className="flex gap-2 justify-center flex-shrink-0">
          <button onTouchStart={()=>stateRef.current.leftFlip=true} onTouchEnd={()=>stateRef.current.leftFlip=false} className="flex-1 rounded bg-primary py-4 font-display text-sm text-primary-foreground active:bg-primary/80">LEFT</button>
          <button onTouchStart={()=>stateRef.current.rightFlip=true} onTouchEnd={()=>stateRef.current.rightFlip=false} className="flex-1 rounded bg-primary py-4 font-display text-sm text-primary-foreground active:bg-primary/80">RIGHT</button>
        </div>
      );
      return controlsPortalRef?.current ? createPortal(controls, controlsPortalRef.current) : controls;
    })()}
    {gameOver&&<motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3 flex-shrink-0"><p className="font-display text-xl text-destructive">DRAINED!</p><p className="text-muted-foreground">Score: <span className="text-neon-yellow font-display">{score}</span></p><button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">TRY AGAIN</button></motion.div>}
  </div>);
}
