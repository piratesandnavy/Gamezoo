import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playSelect, playScore, playVictory } from "@/lib/game-sounds";

const PUZZLES = [{
  size: 8,
  grid: [
    [" ","R","E","A","C","T"," "," "],
    [" "," "," "," ","O"," "," "," "],
    ["G","A","M","E","D","E","V"," "],
    [" "," "," "," ","E"," ","I"," "],
    [" ","P","I","X","E","L"," "," "],
    [" "," "," "," "," "," ","D"," "],
    [" ","N","E","O","N"," ","E"," "],
    [" "," "," "," "," "," ","O"," "],
  ],
  clues: {
    across: ["1A: UI library (5)","3A: Making games (6)","5A: Tiny screen dot (5)","7A: Bright glow (4)"],
    down: ["1D: Programming output (4)","3D: Retro style (5)"],
  },
}];

export default function CrosswordGame({gameId,onGameOver}:GameComponentProps){
  const startRef=useRef(Date.now());const savedRef=useRef(false);
  const puzzle=PUZZLES[0];
  const [started,setStarted]=useState(false);
  const [userGrid,setUserGrid]=useState<string[][]>(puzzle.grid.map(r=>r.map(c=>c===" "?" ":"")));
  const [selected,setSelected]=useState<[number,number]|null>(null);
  const [won,setWon]=useState(false);

  const handleInput=(key:string)=>{
    if(!selected)return;const [r,c]=selected;
    if(puzzle.grid[r][c]===" ")return;
    const letter=key.toUpperCase();
    if(letter.length===1&&letter>="A"&&letter<="Z"){
      const ng=userGrid.map(r=>[...r]);ng[r][c]=letter;setUserGrid(ng);
      if(letter===puzzle.grid[r][c]) playScore(); else playSelect();
      if(c<puzzle.size-1&&puzzle.grid[r][c+1]!==" ")setSelected([r,c+1]);
      if(ng.every((row,ri)=>row.every((cell,ci)=>puzzle.grid[ri][ci]===" "||cell===puzzle.grid[ri][ci]))){playVictory();setWon(true);}
    }
  };

  useEffect(()=>{if(!started)return;
    const handler=(e:KeyboardEvent)=>{if(e.key.length===1)handleInput(e.key);if(e.key==="Backspace"&&selected){const ng=userGrid.map(r=>[...r]);ng[selected[0]][selected[1]]="";setUserGrid(ng);}};
    window.addEventListener("keydown",handler);return()=>window.removeEventListener("keydown",handler);
  },[started,selected,userGrid]);

  useEffect(()=>{if(won&&!savedRef.current){savedRef.current=true;onGameOver(500,Math.round((Date.now()-startRef.current)/1000),true);}},[won,onGameOver]);

  if(!started)return(<div className="text-center space-y-4 py-8"><p className="text-[11rem] leading-none animate-float">✏️</p><p className="font-display text-4xl text-foreground">CROSS PUZZLE</p><p className="text-sm text-muted-foreground">Fill in the crossword! Click a cell and type letters.</p><button onClick={()=>setStarted(true)} className="rounded-lg bg-neon-yellow px-6 py-2 font-display text-sm text-background tracking-wider hover:opacity-90">SOLVE</button></div>);

  return(<div className="flex flex-col h-full w-full gap-2">
    <div className="flex-1 min-h-0 flex items-center justify-center">
      <div className="grid gap-0 border border-neon-yellow/30 rounded-lg overflow-hidden" style={{gridTemplateColumns:`repeat(${puzzle.size},1fr)`,aspectRatio:'10/10',height:'100%',maxWidth:'100%'}}>
        {puzzle.grid.map((row,r)=>row.map((cell,c)=>{
          const isEmpty=cell===" ";const isSel=selected?.[0]===r&&selected?.[1]===c;const isCorrect=userGrid[r][c]===cell&&cell!==" ";
          return <div key={`${r}-${c}`} onClick={()=>!isEmpty&&setSelected([r,c])} className={`aspect-square flex items-center justify-center text-sm font-bold border border-border/20 ${isEmpty?"bg-muted-foreground/20":isSel?"bg-neon-yellow/20":"bg-muted/10"} ${isCorrect?"text-neon-green":"text-foreground"} ${isEmpty?"":"cursor-pointer"}`}>
            {isEmpty?"":userGrid[r][c]}
          </div>;
        }))}
      </div>
    </div>
    <div className="grid grid-cols-2 gap-2 text-xs">
      <div><p className="font-display text-[10px] text-muted-foreground mb-1">ACROSS</p>{puzzle.clues.across.map((c,i)=><p key={i} className="text-muted-foreground">{c}</p>)}</div>
      <div><p className="font-display text-[10px] text-muted-foreground mb-1">DOWN</p>{puzzle.clues.down.map((c,i)=><p key={i} className="text-muted-foreground">{c}</p>)}</div>
    </div>
    <div className="flex-1 min-h-0 flex items-center justify-center">
      <div className="grid grid-cols-9 gap-1 flex-shrink-0" style={{maxWidth:320}}>
        {"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map(l=><button key={l} onClick={()=>handleInput(l)} className="rounded bg-muted py-1.5 text-xs font-bold text-foreground active:bg-primary/20">{l}</button>)}
      </div>
    </div>
    {won&&<motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3"><p className="font-display text-xl text-neon-green">SOLVED! 🎉</p></motion.div>}
  </div>);
}
