import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";

const SUITS = ["♠","♥","♦","♣"] as const;
const RANKS = ["A","2","3","4","5","6","7","8","9","10","J","Q","K"];
type Card = { suit:string; rank:string; red:boolean; faceUp:boolean; };

function createDeck():Card[] {
  const deck:Card[]=[];
  SUITS.forEach(s=>RANKS.forEach(r=>deck.push({suit:s,rank:r,red:s==="♥"||s==="♦",faceUp:false})));
  for(let i=deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]];}
  return deck;
}

function rankVal(r:string):number{return RANKS.indexOf(r);}

export default function SolitaireGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef=useRef(Date.now());
  const savedRef=useRef(false);
  const [started,setStarted]=useState(false);
  const [columns,setColumns]=useState<Card[][]>([]);
  const [stock,setStock]=useState<Card[]>([]);
  const [waste,setWaste]=useState<Card[]>([]);
  const [foundations,setFoundations]=useState<Card[][]>([[],[],[],[]]);
  const [selected,setSelected]=useState<{from:string;col?:number;idx?:number}|null>(null);
  const [moves,setMoves]=useState(0);

  const deal=()=>{
    const deck=createDeck();
    const cols:Card[][]=Array.from({length:7},()=>[]);
    let di=0;
    for(let c=0;c<7;c++)for(let r=0;r<=c;r++){deck[di].faceUp=r===c;cols[c].push(deck[di]);di++;}
    setColumns(cols);setStock(deck.slice(di));setWaste([]);setFoundations([[],[],[],[]]);setMoves(0);setStarted(true);
  };

  const drawCard=()=>{
    if(stock.length===0){setStock([...waste].reverse().map(c=>({...c,faceUp:false})));setWaste([]);return;}
    const card={...stock[stock.length-1],faceUp:true};
    setStock(stock.slice(0,-1));setWaste([...waste,card]);
  };

  const canStack=(card:Card,target:Card|undefined,toFoundation:boolean):boolean=>{
    if(toFoundation){
      if(!target)return card.rank==="A";
      return card.suit===target.suit&&rankVal(card.rank)===rankVal(target.rank)+1;
    }
    if(!target)return card.rank==="K";
    return card.red!==target.red&&rankVal(card.rank)===rankVal(target.rank)-1;
  };

  const handleColumnClick=(colIdx:number,cardIdx:number)=>{
    const col=columns[colIdx];
    if(cardIdx<col.length-1&&!col[cardIdx].faceUp)return;
    if(selected){
      // Try to move
      let cards:Card[]=[];
      if(selected.from==="waste"){cards=[waste[waste.length-1]];}
      else if(selected.from==="column"){cards=columns[selected.col!].slice(selected.idx!);}
      if(cards.length>0){
        const target=col.length>0?col[col.length-1]:undefined;
        if(canStack(cards[0],target,false)){
          const newCols=columns.map(c=>[...c]);
          newCols[colIdx].push(...cards);
          if(selected.from==="waste")setWaste(waste.slice(0,-1));
          else if(selected.from==="column"){newCols[selected.col!]=newCols[selected.col!].slice(0,selected.idx!);if(newCols[selected.col!].length>0)newCols[selected.col!][newCols[selected.col!].length-1].faceUp=true;}
          setColumns(newCols);setMoves(m=>m+1);setSelected(null);return;
        }
      }
      setSelected(null);
    } else {
      if(col[cardIdx]?.faceUp) setSelected({from:"column",col:colIdx,idx:cardIdx});
    }
  };

  const handleFoundationClick=(fIdx:number)=>{
    if(!selected)return;
    let card:Card|undefined;
    if(selected.from==="waste")card=waste[waste.length-1];
    else if(selected.from==="column"){const col=columns[selected.col!];card=col[col.length-1];if(selected.idx!<col.length-1){setSelected(null);return;}}
    if(!card){setSelected(null);return;}
    const top=foundations[fIdx].length>0?foundations[fIdx][foundations[fIdx].length-1]:undefined;
    if(canStack(card,top,true)){
      const newF=foundations.map(f=>[...f]);newF[fIdx].push(card);setFoundations(newF);
      if(selected.from==="waste")setWaste(waste.slice(0,-1));
      else{const newCols=columns.map(c=>[...c]);newCols[selected.col!].pop();if(newCols[selected.col!].length>0)newCols[selected.col!][newCols[selected.col!].length-1].faceUp=true;setColumns(newCols);}
      setMoves(m=>m+1);
    }
    setSelected(null);
  };

  const won=foundations.every(f=>f.length===13);
  useEffect(()=>{
    if(won&&!savedRef.current){savedRef.current=true;onGameOver(1000-moves*2,Math.round((Date.now()-startRef.current)/1000));}
  },[won,moves,onGameOver]);

  if(!started){
    return(
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">🃏</p>
        <p className="font-display text-4xl text-foreground">NEON SOLITAIRE</p>
        <p className="text-sm text-muted-foreground">Classic Klondike solitaire. Stack cards to win!</p>
        <button onClick={deal} className="rounded-lg bg-neon-green px-6 py-2 font-display text-sm text-background tracking-wider hover:opacity-90">DEAL</button>
      </div>
    );
  }

  return(
    <div className="space-y-2">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-3 py-1.5 text-xs">
        <span className="font-display text-primary">Moves: {moves}</span>
        <div className="flex gap-1">
          {foundations.map((f,i)=>(
            <div key={i} onClick={()=>handleFoundationClick(i)} className="w-8 h-10 rounded border border-primary/30 flex items-center justify-center text-xs cursor-pointer hover:border-primary/60">
              {f.length>0?<span className={f[f.length-1].red?"text-destructive":"text-foreground"}>{f[f.length-1].rank}{f[f.length-1].suit}</span>:SUITS[i]}
            </div>
          ))}
        </div>
      </div>
      <div className="flex gap-1 mb-2">
        <div onClick={drawCard} className="w-8 h-10 rounded bg-primary/20 border border-primary/30 flex items-center justify-center text-xs cursor-pointer hover:bg-primary/30">
          {stock.length>0?"🂠":<span className="text-muted-foreground text-[8px]">⟳</span>}
        </div>
        <div onClick={()=>waste.length>0&&setSelected({from:"waste"})} className={`w-8 h-10 rounded border flex items-center justify-center text-xs cursor-pointer ${selected?.from==="waste"?"border-neon-yellow":"border-border/30"}`}>
          {waste.length>0?<span className={waste[waste.length-1].red?"text-destructive":"text-foreground"}>{waste[waste.length-1].rank}{waste[waste.length-1].suit}</span>:""}
        </div>
      </div>
      <div className="flex gap-1">
        {columns.map((col,ci)=>(
          <div key={ci} className="flex-1 min-w-0">
            {col.length===0?(
              <div onClick={()=>handleColumnClick(ci,0)} className="h-10 rounded border border-border/20 cursor-pointer" />
            ):col.map((card,idx)=>(
              <div key={idx} onClick={()=>handleColumnClick(ci,idx)}
                className={`h-7 -mt-4 first:mt-0 rounded-t border text-[9px] flex items-start justify-center pt-0.5 cursor-pointer select-none ${
                  card.faceUp?(selected?.from==="column"&&selected.col===ci&&selected.idx!<=idx?"border-neon-yellow bg-neon-yellow/10":"border-border/30 bg-muted/40"):"border-border/20 bg-primary/10"
                } ${card.faceUp&&card.red?"text-destructive":"text-foreground"}`}
              >
                {card.faceUp?`${card.rank}${card.suit}`:""}
              </div>
            ))}
          </div>
        ))}
      </div>
      {won&&(
        <motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3 pt-2">
          <p className="font-display text-xl text-neon-green">YOU WIN! 🎉</p>
          <button onClick={()=>{savedRef.current=false;deal();}} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">NEW GAME</button>
        </motion.div>
      )}
    </div>
  );
}
