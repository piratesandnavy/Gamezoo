import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playMove, playDiceRoll, playCapture, playVictory, playGameOver, playScore } from "@/lib/game-sounds";

// Simplified backgammon: race to move all 5 pieces off the board
type Piece = { pos: number; }; // 0-12 positions, 13 = off

export default function BackgammonGame({gameId,onGameOver}:GameComponentProps){
  const startRef=useRef(Date.now());const savedRef=useRef(false);
  const [started,setStarted]=useState(false);const [score,setScore]=useState(0);const [gameOver,setGameOver]=useState(false);
  const [playerPieces,setPlayerPieces]=useState<Piece[]>(Array.from({length:5},()=>({pos:0})));
  const [aiPieces,setAiPieces]=useState<Piece[]>(Array.from({length:5},()=>({pos:12})));
  const [dice,setDice]=useState([0,0]);const [rolled,setRolled]=useState(false);const [turn,setTurn]=useState<"player"|"ai">("player");
  const [selectedPiece,setSelectedPiece]=useState<number|null>(null);

  const roll=()=>{
    const d=[Math.ceil(Math.random()*6),Math.ceil(Math.random()*6)];
    setDice(d);setRolled(true);
    playDiceRoll();
    return d;
  };

  const movePiece=(idx:number,d:number)=>{
    const np=[...playerPieces];const newPos=Math.min(13,np[idx].pos+d);np[idx]={pos:newPos};
    setPlayerPieces(np);setScore(s=>s+d*10);
    if(newPos >= 13) playScore(); else playMove();
    if(np.every(p=>p.pos>=13)){setGameOver(true);}
    setRolled(false);setSelectedPiece(null);setTurn("ai");
    // AI turn
    setTimeout(()=>{
      const ad=roll();
      setAiPieces(prev=>{
        const ap=[...prev];const movable=ap.filter(p=>p.pos>0);
        if(movable.length>0){
          const pick=movable[Math.floor(Math.random()*movable.length)];
          const idx2=ap.indexOf(pick);
          ap[idx2]={pos:Math.max(0,ap[idx2].pos-(ad[0]+ad[1]))};
          playMove();
        }
        if(ap.every(p=>p.pos<=0)){setGameOver(true);}
        return ap;
      });
      setRolled(false);setTurn("player");
    },1000);
  };

  const handlePieceClick=(idx:number)=>{
    if(turn!=="player"||!rolled)return;
    setSelectedPiece(idx);
    movePiece(idx,dice[0]+dice[1]);
  };

  const won=playerPieces.every(p=>p.pos>=13);
  useEffect(()=>{
    if(gameOver&&!savedRef.current){
      savedRef.current=true;
      if(won) playVictory(); else playGameOver();
      onGameOver(won?500+score:score,Math.round((Date.now()-startRef.current)/1000));
    }
  },[gameOver,won,score,onGameOver]);

  const restart=()=>{savedRef.current=false;startRef.current=Date.now();setPlayerPieces(Array.from({length:5},()=>({pos:0})));setAiPieces(Array.from({length:5},()=>({pos:12})));setDice([0,0]);setRolled(false);setTurn("player");setScore(0);setGameOver(false);setStarted(true);};

  if(!started)return(<div className="text-center space-y-4 py-8"><p className="text-[11rem] leading-none animate-float">🎲</p><p className="font-display text-4xl text-foreground">GLOW GAMMON</p><p className="text-sm text-muted-foreground">Roll dice and race your pieces home before the AI!</p><button onClick={restart} className="rounded-lg bg-neon-yellow px-6 py-2 font-display text-sm text-background tracking-wider hover:opacity-90">ROLL!</button></div>);

  const positions=Array.from({length:14},(_, i)=>i);
  return(<div className="flex flex-col h-full w-full gap-2">
    <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0">
      <span className="font-display text-neon-yellow">🎲 {dice[0]}+{dice[1]}</span>
      <span className="text-xs text-muted-foreground">{turn==="player"?"Your turn":"AI thinking..."}</span>
      <span className="font-display text-neon-yellow">🏆 {score}</span>
    </div>
    {/* Board */}
    <div className="flex-1 min-h-0 flex items-center justify-center">
      <div className="flex gap-0.5 rounded-lg overflow-hidden bg-neon-yellow/5 p-2 border border-neon-yellow/20 max-h-full w-full">
        {positions.map(pos=>(
          <div key={pos} className="flex-1 flex flex-col items-center gap-0.5">
            <span className="text-[8px] text-muted-foreground">{pos<13?pos:"🏠"}</span>
            <div className="min-h-[60px] flex flex-col gap-0.5 items-center justify-end">
              {playerPieces.map((p,i)=>p.pos===pos?<div key={`p${i}`} onClick={()=>handlePieceClick(i)} className="w-4 h-4 rounded-full bg-primary cursor-pointer hover:ring-2 ring-neon-yellow"/>:null)}
              {aiPieces.map((p,i)=>p.pos===pos?<div key={`a${i}`} className="w-4 h-4 rounded-full bg-secondary"/>:null)}
            </div>
          </div>
        ))}
      </div>
    </div>
    {turn==="player"&&!rolled&&!gameOver&&(
      <div className="text-center"><button onClick={()=>roll()} className="rounded-lg bg-neon-yellow px-6 py-2 font-display text-sm text-background tracking-wider hover:opacity-90">🎲 ROLL DICE</button></div>
    )}
    {turn==="player"&&rolled&&!gameOver&&(
      <p className="text-center text-xs text-muted-foreground">Click a piece to move it {dice[0]+dice[1]} spaces</p>
    )}
    {gameOver&&<motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3"><p className={`font-display text-xl ${won?"text-neon-green":"text-destructive"}`}>{won?"YOU WIN!":"AI WINS"}</p><button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">REMATCH</button></motion.div>}
  </div>);
}
