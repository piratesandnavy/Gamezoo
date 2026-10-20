import { useState, useRef, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playSelect, playScore, playInvalid, playVictory } from "@/lib/game-sounds";
import { useTeslaInput } from "@/hooks/use-tesla-input";
import { Undo2, Eraser, PenLine, Lightbulb } from "lucide-react";
import ProHistoryButton from "@/components/games/ProHistoryButton";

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

type Notes = Record<string, Set<number>>;

export default function SudokuGame({gameId,onGameOver}:GameComponentProps){
  const startRef=useRef(Date.now());const savedRef=useRef(false);
  const puzzle=PUZZLES[0];
  const [started,setStarted]=useState(false);
  const [grid,setGrid]=useState(puzzle.grid.map(r=>[...r]));
  const [selected,setSelected]=useState<[number,number]|null>(null);
  const [errors,setErrors]=useState<Set<string>>(new Set());
  const [won,setWon]=useState(false);
  const [undoStack,setUndoStack]=useState<{grid:number[][],errors:Set<string>}[]>([]);
  const [notesMode,setNotesMode]=useState(false);
  const [notes,setNotes]=useState<Notes>({});
  const [guessHighlight,setGuessHighlight]=useState<number|null>(null);
  const [teslaDigit,setTeslaDigit]=useState(1);

  // Tesla: scroll to move selection, press to cycle digit and enter
  useTeslaInput({
    onUp:()=>setSelected(prev=>{if(!prev)return [0,0];return [Math.max(0,prev[0]-1),prev[1]];}),
    onDown:()=>setSelected(prev=>{if(!prev)return [0,0];return [Math.min(8,prev[0]+1),prev[1]];}),
    onLeft:()=>setTeslaDigit(d=>d<=1?9:d-1),
    onRight:()=>setTeslaDigit(d=>d>=9?1:d+1),
    onConfirm:()=>handleInput(teslaDigit),
  },started&&!won);

  const pushUndo=useCallback(()=>{
    setUndoStack(prev=>[...prev.slice(-30),{grid:grid.map(r=>[...r]),errors:new Set(errors)}]);
  },[grid,errors]);

  const handleInput=useCallback((n:number)=>{
    if(!selected||won)return;const [r,c]=selected;
    if(puzzle.grid[r][c]!==0)return;

    if(notesMode){
      setNotes(prev=>{
        const key=`${r},${c}`;
        const existing=new Set(prev[key]||[]);
        if(existing.has(n))existing.delete(n);else existing.add(n);
        return {...prev,[key]:existing};
      });
      playSelect();
      return;
    }

    pushUndo();
    const ng=grid.map(r=>[...r]);ng[r][c]=n;setGrid(ng);
    // Clear notes for this cell
    setNotes(prev=>{const next={...prev};delete next[`${r},${c}`];return next;});
    const ne=new Set(errors);
    if(n!==puzzle.solution[r][c]){ne.add(`${r},${c}`);playInvalid();}else{ne.delete(`${r},${c}`);playScore();}
    setErrors(ne);
    if(ng.every((row,ri)=>row.every((cell,ci)=>cell===puzzle.solution[ri][ci]))){playVictory();setWon(true);}
  },[selected,won,puzzle,grid,errors,notesMode,pushUndo]);

  const handleUndo=useCallback(()=>{
    if(undoStack.length===0)return;
    const prev=undoStack[undoStack.length-1];
    setGrid(prev.grid);setErrors(prev.errors);
    setUndoStack(s=>s.slice(0,-1));
    playSelect();
  },[undoStack]);

  const handleErase=useCallback(()=>{
    if(!selected)return;const [r,c]=selected;
    if(puzzle.grid[r][c]!==0)return;
    pushUndo();
    const ng=grid.map(r=>[...r]);ng[r][c]=0;setGrid(ng);
    const ne=new Set(errors);ne.delete(`${r},${c}`);setErrors(ne);
    setNotes(prev=>{const next={...prev};delete next[`${r},${c}`];return next;});
    playSelect();
  },[selected,puzzle,grid,errors,pushUndo]);

  useEffect(()=>{if(!started)return;
    const handler=(e:KeyboardEvent)=>{
      e.preventDefault();
      const n=parseInt(e.key);if(n>=1&&n<=9)handleInput(n);
    };
    window.addEventListener("keydown",handler);return()=>window.removeEventListener("keydown",handler);
  },[started,handleInput]);

  useEffect(()=>{if(won&&!savedRef.current){savedRef.current=true;onGameOver(1000-errors.size*50,Math.round((Date.now()-startRef.current)/1000),true);}},[won,errors,onGameOver]);

  if(!started)return(<div className="text-center space-y-4 py-8"><p className="text-[11rem] leading-none animate-float">9️⃣</p><p className="font-display text-4xl text-foreground">SUDO GRID</p><p className="text-sm text-muted-foreground">Fill the 9×9 grid. Every row, column, and box must have 1-9.</p><button onClick={()=>setStarted(true)} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90 glow-cyan">SOLVE</button></div>);

  return(<div className="flex flex-col h-full w-full gap-2 relative">
    <div className="flex-1 min-h-0 flex items-center justify-center">
      <div className="grid gap-0 border-2 border-primary/30 rounded-lg overflow-hidden" style={{gridTemplateColumns:"repeat(9,1fr)",aspectRatio:'1/1',width:'100%',maxWidth:'100%'}}>
        {grid.map((row,r)=>row.map((cell,c)=>{
          const isFixed=puzzle.grid[r][c]!==0;const isSel=selected?.[0]===r&&selected?.[1]===c;const isErr=errors.has(`${r},${c}`);
          const isHighlighted=guessHighlight!==null&&cell===guessHighlight&&cell!==0;
          const borderR=c===2||c===5?"border-r-2 border-r-primary/40":"";const borderB=r===2||r===5?"border-b-2 border-b-primary/40":"";
          const cellNotes=notes[`${r},${c}`];
          return <div key={`${r}-${c}`} onClick={()=>{if(!isFixed){setSelected([r,c]);playSelect();}}} className={`aspect-square flex items-center justify-center text-base md:text-xl font-bold cursor-pointer border border-border/20 transition-colors ${borderR} ${borderB} ${isSel?"bg-primary/20 ring-1 ring-primary/50":isFixed?"bg-muted/30":"bg-muted/10 hover:bg-muted/20"} ${isErr?"text-destructive":isHighlighted?"text-neon-yellow":isFixed?"text-foreground":"text-primary"}`}>
            {cell ? cell : cellNotes && cellNotes.size > 0 ? (
              <span className="text-[7px] md:text-[9px] text-muted-foreground leading-tight grid grid-cols-3 gap-0 w-full h-full p-px">
                {[1,2,3,4,5,6,7,8,9].map(n=><span key={n} className="flex items-center justify-center">{cellNotes.has(n)?n:""}</span>)}
              </span>
            ) : ""}
          </div>;
        }))}
      </div>
    </div>
    <div className="shrink-0 py-1 space-y-2">
      <div className="grid grid-cols-9 gap-1.5 mx-auto" style={{maxWidth:400}}>
        {[1,2,3,4,5,6,7,8,9].map(n=><button key={n}
          onClick={()=>handleInput(n)}
          onMouseEnter={()=>setGuessHighlight(n)}
          onMouseLeave={()=>setGuessHighlight(null)}
          className="rounded-md bg-muted py-2.5 text-base font-bold text-foreground hover:bg-primary/20 active:bg-primary/30 transition-colors">{n}</button>)}
      </div>
      {/* Control buttons */}
      <div className="flex items-center justify-center gap-3">
        <ProHistoryButton action="Undo" available={undoStack.length>0} icon={Undo2} onActivate={handleUndo} className="gap-1 rounded-md bg-muted px-3 py-2 text-xs font-display tracking-wider text-muted-foreground hover:bg-muted/80 hover:text-foreground disabled:opacity-30" iconClassName="h-3.5 w-3.5" />
        <button onClick={handleErase} className="flex items-center gap-1 rounded-md bg-muted px-3 py-2 text-xs font-display tracking-wider text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors">
          <Eraser className="h-3.5 w-3.5" /> ERASE
        </button>
        <button onClick={()=>setNotesMode(!notesMode)} className={`flex items-center gap-1 rounded-md px-3 py-2 text-xs font-display tracking-wider transition-colors ${notesMode?"bg-primary/20 text-primary":"bg-muted text-muted-foreground hover:text-foreground hover:bg-muted/80"}`}>
          <PenLine className="h-3.5 w-3.5" /> NOTES
        </button>
      </div>
    </div>
    {won&&<motion.div initial={{opacity:0}} animate={{opacity:1}} className="absolute inset-0 flex items-center justify-center bg-background/70 backdrop-blur-sm z-10"><div className="text-center space-y-3"><p className="font-display text-xl text-neon-green">SOLVED! 🎉</p><button onClick={()=>{savedRef.current=false;setGrid(puzzle.grid.map(r=>[...r]));setErrors(new Set());setWon(false);setUndoStack([]);setNotes({});}} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">NEW PUZZLE</button></div></motion.div>}
  </div>);
}
