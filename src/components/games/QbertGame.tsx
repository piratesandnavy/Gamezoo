import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";

// Simplified Q*bert: 7-row pyramid of cubes
const PYRAMID = [[0],[0,0],[0,0,0],[0,0,0,0],[0,0,0,0,0],[0,0,0,0,0,0],[0,0,0,0,0,0,0]];

export default function QbertGame({gameId,onGameOver}:GameComponentProps){
  const startRef=useRef(Date.now());const savedRef=useRef(false);
  const [started,setStarted]=useState(false);const [score,setScore]=useState(0);const [gameOver,setGameOver]=useState(false);
  const [grid,setGrid]=useState(PYRAMID.map(r=>r.map(()=>0)));
  const [pr,setPr]=useState(0);const [pc,setPc]=useState(0);

  const move=(dr:number,dc:number)=>{
    if(gameOver)return;
    const nr=pr+dr,nc=pc+dc;
    if(nr<0||nr>=grid.length||nc<0||nc>=grid[nr].length){setGameOver(true);return;}
    setPr(nr);setPc(nc);
    setGrid(prev=>{const g=prev.map(r=>[...r]);if(g[nr][nc]===0){g[nr][nc]=1;setScore(s=>s+25);}return g;});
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

  const won=grid.every(r=>r.every(c=>c===1));
  useEffect(()=>{if(won){setScore(s=>s+500);setGameOver(true);}},[won]);
  useEffect(()=>{if(gameOver&&!savedRef.current){savedRef.current=true;onGameOver(score,Math.round((Date.now()-startRef.current)/1000));}},[gameOver,score,onGameOver]);

  const restart=()=>{savedRef.current=false;startRef.current=Date.now();setGrid(PYRAMID.map(r=>r.map(()=>0)));setPr(0);setPc(0);setScore(0);setGameOver(false);setStarted(true);};

  if(!started)return(<div className="text-center space-y-4 py-8"><p className="text-[11rem] leading-none animate-float">🔶</p><p className="font-display text-4xl text-foreground">CUBE HOPPER</p><p className="text-sm text-muted-foreground">Hop on all cubes to change their color. Q/W/A/S or arrows to hop!</p><button onClick={restart} className="rounded-lg bg-accent px-6 py-2 font-display text-sm text-accent-foreground tracking-wider hover:bg-accent/90">HOP!</button></div>);

  return(<div className="space-y-3">
    <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm"><span className="font-display text-accent">🔶 CUBES</span><span className="font-display text-neon-yellow">🏆 {score}</span></div>
    <div className="flex flex-col items-center gap-1 mx-auto">
      {grid.map((row,r)=><div key={r} className="flex gap-1">{row.map((cell,c)=>{
        const isP=r===pr&&c===pc;
        return <div key={c} className={`w-8 h-8 sm:w-10 sm:h-10 rounded flex items-center justify-center text-sm cursor-pointer ${cell?"bg-neon-yellow/40 border border-neon-yellow/60":"bg-accent/20 border border-accent/30"} ${isP?"ring-2 ring-foreground":""}`}
          onClick={()=>{const dr=r-pr,dc=c-pc;if(Math.abs(dr)<=1&&Math.abs(dc)<=1&&(dr||dc))move(dr,dc);}}>
          {isP?"🟠":""}
        </div>;
      })}</div>)}
    </div>
    {gameOver&&<motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3"><p className={`font-display text-xl ${won?"text-neon-green":"text-destructive"}`}>{won?"ALL COLORED!":"FELL OFF!"}</p><button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">TRY AGAIN</button></motion.div>}
  </div>);
}
