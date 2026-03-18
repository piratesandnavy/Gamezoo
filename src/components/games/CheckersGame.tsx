import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playMove, playSelect, playCapture, playInvalid, playVictory, playGameOver, playPromotion } from "@/lib/game-sounds";
import { useTeslaInput } from "@/hooks/use-tesla-input";

type Piece = null|"w"|"b"|"W"|"B";
function initBoard():Piece[][]{
  const b:Piece[][]=Array.from({length:8},()=>Array(8).fill(null));
  for(let r=0;r<3;r++)for(let c=0;c<8;c++)if((r+c)%2===1)b[r][c]="b";
  for(let r=5;r<8;r++)for(let c=0;c<8;c++)if((r+c)%2===1)b[r][c]="w";
  return b;
}

function isOwn(p:Piece,white:boolean){return white?(p==="w"||p==="W"):(p==="b"||p==="B");}
function isEnemy(p:Piece,white:boolean){return p!==null&&!isOwn(p,white);}

export default function CheckersGame({gameId,onGameOver}:GameComponentProps){
  const startRef=useRef(Date.now());const savedRef=useRef(false);
  const [started,setStarted]=useState(false);
  const [board,setBoard]=useState(initBoard);
  const [selected,setSelected]=useState<[number,number]|null>(null);
  const [validMoves,setValidMoves]=useState<Array<{r:number;c:number;jr?:number;jc?:number}>>([]);
  const [whiteTurn,setWhiteTurn]=useState(true);
  const [gameOver,setGameOver]=useState(false);
  const [whiteCount,setWhiteCount]=useState(12);const [blackCount,setBlackCount]=useState(12);

  function getMoves(b:Piece[][],r:number,c:number):Array<{r:number;c:number;jr?:number;jc?:number}>{
    const p=b[r][c];if(!p)return[];
    const isW=p==="w"||p==="W";const isKing=p==="W"||p==="B";
    const dirs=isKing?[-1,1]:(isW?[-1]:[1]);
    const moves:Array<{r:number;c:number;jr?:number;jc?:number}>=[];
    dirs.forEach(dr=>{[-1,1].forEach(dc=>{
      const nr=r+dr,nc=c+dc;
      if(nr<0||nr>=8||nc<0||nc>=8)return;
      if(!b[nr][nc])moves.push({r:nr,c:nc});
      else if(isEnemy(b[nr][nc],isW)){
        const jr=nr+dr,jc=nc+dc;
        if(jr>=0&&jr<8&&jc>=0&&jc<8&&!b[jr][jc])moves.push({r:jr,c:jc,jr:nr,jc:nc});
      }
    });});
    return moves;
  }

  const handleClick=(r:number,c:number)=>{
    if(gameOver||!whiteTurn)return;
    if(selected){
      const move=validMoves.find(m=>m.r===r&&m.c===c);
      if(move){
        const nb=board.map(row=>[...row]);
        nb[r][c]=nb[selected[0]][selected[1]];nb[selected[0]][selected[1]]=null;
        if(move.jr!==undefined){nb[move.jr][move.jc!]=null;setBlackCount(bc=>bc-1);playCapture();}
        else{playMove();}
        const wasKing = nb[r][c] === "W";
        if(r===0&&nb[r][c]==="w"){nb[r][c]="W";if(!wasKing)playPromotion();}
        setBoard(nb);setSelected(null);setValidMoves([]);
        const bc2=nb.flat().filter(p=>p==="b"||p==="B").length;
        if(bc2===0){setGameOver(true);return;}
        setWhiteTurn(false);
        // AI move
        setTimeout(()=>{
          const allMoves:Array<{fr:number;fc:number;r:number;c:number;jr?:number;jc?:number}>=[];
          for(let rr=0;rr<8;rr++)for(let cc=0;cc<8;cc++)if(isOwn(nb[rr][cc],false))getMoves(nb,rr,cc).forEach(m=>allMoves.push({fr:rr,fc:cc,...m}));
          if(allMoves.length===0){setGameOver(true);return;}
          const jumps=allMoves.filter(m=>m.jr!==undefined);
          const pick=(jumps.length>0?jumps:allMoves)[Math.floor(Math.random()*(jumps.length>0?jumps:allMoves).length)];
          const ab=nb.map(row=>[...row]);
          ab[pick.r][pick.c]=ab[pick.fr][pick.fc];ab[pick.fr][pick.fc]=null;
          if(pick.jr!==undefined){ab[pick.jr][pick.jc!]=null;setWhiteCount(wc=>wc-1);playCapture();}
          else{playMove();}
          if(pick.r===7&&ab[pick.r][pick.c]==="b"){ab[pick.r][pick.c]="B";playPromotion();}
          setBoard(ab);
          const wc2=ab.flat().filter(p=>p==="w"||p==="W").length;
          if(wc2===0)setGameOver(true);
          setWhiteTurn(true);
        },400);
        return;
      }
      setSelected(null);setValidMoves([]);
      playInvalid();
    }
    if(isOwn(board[r][c],true)){setSelected([r,c]);setValidMoves(getMoves(board,r,c));playSelect();}
  };

  useEffect(()=>{
    if(gameOver&&!savedRef.current){
      savedRef.current=true;
      const won = whiteCount>0&&blackCount===0;
      if(won) playVictory(); else playGameOver();
      const sc=won?500+whiteCount*20:whiteCount*20;
      onGameOver(sc,Math.round((Date.now()-startRef.current)/1000));
    }
  },[gameOver,whiteCount,blackCount,onGameOver]);

  const restart=()=>{savedRef.current=false;startRef.current=Date.now();setBoard(initBoard());setSelected(null);setValidMoves([]);setWhiteTurn(true);setGameOver(false);setWhiteCount(12);setBlackCount(12);setStarted(true);setCursor([0,0]);};

  // Tesla cursor for grid navigation
  const [cursor,setCursor]=useState<[number,number]>([0,0]);
  useTeslaInput({
    onUp:()=>setCursor(([r,c])=>[Math.max(0,r-1),c]),
    onDown:()=>setCursor(([r,c])=>[Math.min(7,r+1),c]),
    onLeft:()=>setCursor(([r,c])=>[r,Math.max(0,c-1)]),
    onRight:()=>setCursor(([r,c])=>[r,Math.min(7,c+1)]),
    onConfirm:()=>handleClick(cursor[0],cursor[1]),
  },started&&!gameOver&&whiteTurn);

  if(!started)return(
    <div className="text-center space-y-4 py-8">
      <p className="text-[11rem] leading-none animate-float">🔴</p>
      <p className="font-display text-4xl text-foreground">NEON CHECKERS</p>
      <p className="text-sm text-muted-foreground">Jump and capture all opponent pieces. Click to select and move.</p>
      <button onClick={restart} className="rounded-lg bg-secondary px-6 py-2 font-display text-sm text-secondary-foreground tracking-wider hover:bg-secondary/90">PLAY</button>
    </div>
  );

  const validSet=new Set(validMoves.map(m=>`${m.r},${m.c}`));
  return(
    <div className="flex flex-col h-full w-full gap-2">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0">
        <span className="font-display">⬜ {whiteCount} vs ⬛ {blackCount}</span>
        <span className="text-xs text-muted-foreground">{whiteTurn?"Your turn":"AI thinking..."}</span>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center">
        <div className="grid gap-0 rounded-lg overflow-hidden border border-secondary/30" style={{gridTemplateColumns:"repeat(8,1fr)",aspectRatio:'8/8',height:'100%',maxWidth:'100%'}}>
          {board.map((row,r)=>row.map((cell,c)=>{
            const light=(r+c)%2===0;const isSel=selected?.[0]===r&&selected?.[1]===c;const isV=validSet.has(`${r},${c}`);const isCur=cursor[0]===r&&cursor[1]===c;
            return(
              <div key={`${r}-${c}`} onClick={()=>handleClick(r,c)} className={`aspect-square flex items-center justify-center cursor-pointer ${light?"bg-muted/15":"bg-muted/45"} ${isSel?"ring-2 ring-neon-yellow":isCur?"ring-2 ring-primary/60":""} ${isV?"bg-neon-green/20":""}`}>
                {cell&&<span className={`text-xl ${cell==="w"||cell==="W"?"drop-shadow-[0_0_4px_hsl(var(--secondary))]":"drop-shadow-[0_0_4px_hsl(var(--foreground))]"}`}>
                  {cell==="w"?"⚪":cell==="W"?"👑":cell==="b"?"⚫":"🖤"}
                </span>}
              </div>
            );
          }))}
        </div>
      </div>
      {gameOver&&(
        <motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3">
          <p className={`font-display text-xl ${whiteCount>0&&blackCount===0?"text-neon-green":"text-destructive"}`}>
            {whiteCount>0&&blackCount===0?"YOU WIN!":"AI WINS"}
          </p>
          <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">REMATCH</button>
        </motion.div>
      )}
    </div>
  );
}
