import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playSelect, playScore, playInvalid, playVictory } from "@/lib/game-sounds";

const PUZZLES = [
  {grid:[
    [5,3,0,0,7,0,0,0,0],[6,0,0,1,9,5,0,0,0],[0,9,8,0,0,0,0,6,0],
    [8,0,0,0,6,0,0,0,3],[4,0,0,8,0,3,0,0,1],[7,0,0,0,2,0,0,0,6],
    [0,6,0,0,0,0,2,8,0],[0,0,0,4,1,9,0,0,5],[0,0,0,0,8,0,0,7,9],
  ],solution:[
    [5,3,4,6,7,8,9,1,2],[6,7,2,1,9,5,3,4,8],[1,9,8,3,4,2,5,6,7],
    [8,5,9,7,6,1,4,2,3],[4,2,6,8,5,3,7,9,1],[7,1,3,9,2,4,8,5,6],
    [9,6,1,5,3,7,2,8,4],[2,8,7,4,1,9,6,3,5],[3,4,5,2,8,6,1,7,9],
  ]},
];

export default function SudokuGame({gameId,onGameOver}:GameComponentProps){
  const startRef=useRef(Date.now());const savedRef=useRef(false);
  const puzzle=PUZZLES[0];
  const [started,setStarted]=useState(false);
  const [grid,setGrid]=useState(puzzle.grid.map(r=>[...r]));
  const [selected,setSelected]=useState<[number,number]|null>(null);
  const [errors,setErrors]=useState<Set<string>>(new Set());
  const [won,setWon]=useState(false);

  const handleInput=(n:number)=>{
    if(!selected)return;const [r,c]=selected;
    if(puzzle.grid[r][c]!==0)return;
    const ng=grid.map(r=>[...r]);ng[r][c]=n;setGrid(ng);
    const ne=new Set(errors);
    if(n!==puzzle.solution[r][c]){ne.add(`${r},${c}`);playInvalid();}else{ne.delete(`${r},${c}`);playScore();}
    setErrors(ne);
    if(ng.every((row,ri)=>row.every((cell,ci)=>cell===puzzle.solution[ri][ci]))){playVictory();setWon(true);}
  };

  useEffect(()=>{if(!started)return;
    const handler=(e:KeyboardEvent)=>{const n=parseInt(e.key);if(n>=1&&n<=9)handleInput(n);};
    window.addEventListener("keydown",handler);return()=>window.removeEventListener("keydown",handler);
  },[started,selected,grid,errors]);

  useEffect(()=>{if(won&&!savedRef.current){savedRef.current=true;onGameOver(1000-errors.size*50,Math.round((Date.now()-startRef.current)/1000));}},[won,errors,onGameOver]);

  if(!started)return(<div className="text-center space-y-4 py-8"><p className="text-[11rem] leading-none animate-float">9️⃣</p><p className="font-display text-4xl text-foreground">SUDO GRID</p><p className="text-sm text-muted-foreground">Fill the 9×9 grid. Every row, column, and box must have 1-9.</p><button onClick={()=>setStarted(true)} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90 glow-cyan">SOLVE</button></div>);

  return(<div className="flex flex-col h-full w-full gap-2">
    <div className="flex-1 min-h-0 flex items-center justify-center">
      <div className="grid gap-0 border-2 border-primary/30 rounded-lg overflow-hidden" style={{gridTemplateColumns:"repeat(9,1fr)",aspectRatio:'1/1',height:'100%',maxHeight:'100%',maxWidth:'100%'}}>
        {grid.map((row,r)=>row.map((cell,c)=>{
          const isFixed=puzzle.grid[r][c]!==0;const isSel=selected?.[0]===r&&selected?.[1]===c;const isErr=errors.has(`${r},${c}`);
          const borderR=c===2||c===5?"border-r-2 border-r-primary/40":"";const borderB=r===2||r===5?"border-b-2 border-b-primary/40":"";
          return <div key={`${r}-${c}`} onClick={()=>{if(!isFixed){setSelected([r,c]);playSelect();}}} className={`aspect-square flex items-center justify-center text-base md:text-xl font-bold cursor-pointer border border-border/20 transition-colors ${borderR} ${borderB} ${isSel?"bg-primary/20 ring-1 ring-primary/50":isFixed?"bg-muted/30":"bg-muted/10 hover:bg-muted/20"} ${isErr?"text-destructive":isFixed?"text-foreground":"text-primary"}`}>
            {cell||""}
          </div>;
        }))}
      </div>
    </div>
    <div className="shrink-0 py-1">
      <div className="grid grid-cols-9 gap-1.5 mx-auto" style={{maxWidth:400}}>
        {[1,2,3,4,5,6,7,8,9].map(n=><button key={n} onClick={()=>handleInput(n)} className="rounded-md bg-muted py-2.5 text-base font-bold text-foreground hover:bg-primary/20 active:bg-primary/30 transition-colors">{n}</button>)}
      </div>
    </div>
    {won&&<motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3"><p className="font-display text-xl text-neon-green">SOLVED! 🎉</p><button onClick={()=>{savedRef.current=false;setGrid(puzzle.grid.map(r=>[...r]));setErrors(new Set());setWon(false);}} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">NEW PUZZLE</button></motion.div>}
  </div>);
}
