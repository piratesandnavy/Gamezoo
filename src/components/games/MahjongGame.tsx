import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playFlip, playMatch, playMismatch, playVictory } from "@/lib/game-sounds";

const TILES = ["🀄","🎴","🌸","🎋","🎍","🌊","⛰️","🏮","🐉","🦊","🎎","🗾","🌙","🔮","🎭","🍵","🎪","🏯"];
function createBoard() {
  const pairs = [...TILES,...TILES];
  for(let i=pairs.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pairs[i],pairs[j]]=[pairs[j],pairs[i]];}
  return pairs.map((emoji,i)=>({id:i,emoji,matched:false}));
}

export default function MahjongGame({gameId,onGameOver}:GameComponentProps){
  const startRef=useRef(Date.now());const savedRef=useRef(false);
  const [started,setStarted]=useState(false);
  const [tiles,setTiles]=useState(createBoard);
  const [flipped,setFlipped]=useState<number[]>([]);
  const [moves,setMoves]=useState(0);
  const [matches,setMatches]=useState(0);
  const locked=useRef(false);

  const handleClick=(id:number)=>{
    if(locked.current||tiles[id].matched||flipped.includes(id))return;
    playFlip();
    const nf=[...flipped,id];setFlipped(nf);
    if(nf.length===2){
      setMoves(m=>m+1);locked.current=true;
      if(tiles[nf[0]].emoji===tiles[nf[1]].emoji){
        setTimeout(()=>{
          setTiles(prev=>prev.map(t=>t.id===nf[0]||t.id===nf[1]?{...t,matched:true}:t));
          setMatches(m=>m+1);setFlipped([]);locked.current=false;
          playMatch();
        },400);
      } else {
        setTimeout(()=>{
          playMismatch();
          setFlipped([]);locked.current=false;
        },800);
      }
    }
  };

  const won=matches===TILES.length;
  useEffect(()=>{
    if(won&&!savedRef.current){
      savedRef.current=true;
      playVictory();
      onGameOver(Math.max(100,1000-moves*10),Math.round((Date.now()-startRef.current)/1000));
    }
  },[won,moves,onGameOver]);

  if(!started)return(
    <div className="text-center space-y-4 py-8">
      <p className="text-[11rem] leading-none animate-float">🀄</p>
      <p className="font-display text-4xl text-foreground">TILE MATCH</p>
      <p className="text-sm text-muted-foreground">Find matching pairs of tiles. Fewer moves = higher score!</p>
      <button onClick={()=>{setTiles(createBoard());setFlipped([]);setMoves(0);setMatches(0);setStarted(true);}} className="rounded-lg bg-neon-yellow px-6 py-2 font-display text-sm text-background tracking-wider hover:opacity-90">MATCH!</button>
    </div>
  );

  return(
    <div className="flex flex-col h-full w-full gap-2">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0">
        <span className="font-display text-neon-yellow">Moves: {moves}</span>
        <span className="font-display text-neon-green">Pairs: {matches}/{TILES.length}</span>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center">
        <div className="grid grid-cols-6 gap-1.5" style={{aspectRatio:'1/1',height:'100%',maxWidth:'100%'}}>
          {tiles.map(t=>(
            <div key={t.id} onClick={()=>handleClick(t.id)} className={`aspect-square rounded-lg flex items-center justify-center text-xl cursor-pointer transition-all ${t.matched?"opacity-20 scale-90":flipped.includes(t.id)?"bg-neon-yellow/20 border border-neon-yellow/40":"bg-muted hover:bg-muted/70 border border-border/30"}`}>
              {(flipped.includes(t.id)||t.matched)?t.emoji:"?"}
            </div>
          ))}
        </div>
      </div>
      {won&&<motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3"><p className="font-display text-xl text-neon-green">ALL MATCHED! 🎉</p><p className="text-muted-foreground">Moves: {moves}</p><button onClick={()=>{savedRef.current=false;setTiles(createBoard());setFlipped([]);setMoves(0);setMatches(0);}} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">PLAY AGAIN</button></motion.div>}
    </div>
  );
}
