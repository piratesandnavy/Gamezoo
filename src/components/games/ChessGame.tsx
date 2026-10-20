import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playMove, playSelect, playCapture, playInvalid, playVictory, playGameOver, playPromotion, playCheck } from "@/lib/game-sounds";
import { useTeslaInput } from "@/hooks/use-tesla-input";

const INIT_BOARD = [
  ["♜","♞","♝","♛","♚","♝","♞","♜"],
  ["♟","♟","♟","♟","♟","♟","♟","♟"],
  ["","","","","","","",""],
  ["","","","","","","",""],
  ["","","","","","","",""],
  ["","","","","","","",""],
  ["♙","♙","♙","♙","♙","♙","♙","♙"],
  ["♖","♘","♗","♕","♔","♗","♘","♖"],
];

const WHITE = new Set(["♙","♖","♘","♗","♕","♔"]);
const BLACK = new Set(["♟","♜","♞","♝","♛","♚"]);

function isWhite(p:string){return WHITE.has(p);}
function isBlack(p:string){return BLACK.has(p);}

function getBasicMoves(board:string[][],r:number,c:number):number[][]{
  const p=board[r][c];
  const moves:number[][]=[];
  const add=(nr:number,nc:number)=>{if(nr>=0&&nr<8&&nc>=0&&nc<8)moves.push([nr,nc]);};
  const isOwn=(nr:number,nc:number)=>{
    const t=board[nr]?.[nc];
    if(!t)return false;
    return isWhite(p)?isWhite(t):isBlack(t);
  };
  const slide=(dr:number,dc:number)=>{
    for(let i=1;i<8;i++){
      const nr=r+dr*i,nc=c+dc*i;
      if(nr<0||nr>=8||nc<0||nc>=8)break;
      if(isOwn(nr,nc))break;
      moves.push([nr,nc]);
      if(board[nr][nc])break;
    }
  };
  if(p==="♙"){if(r>0&&!board[r-1][c])add(r-1,c);if(r===6&&!board[5][c]&&!board[4][c])add(4,c);if(r>0&&c>0&&isBlack(board[r-1][c-1]))add(r-1,c-1);if(r>0&&c<7&&isBlack(board[r-1][c+1]))add(r-1,c+1);}
  else if(p==="♟"){if(r<7&&!board[r+1][c])add(r+1,c);if(r===1&&!board[2][c]&&!board[3][c])add(3,c);if(r<7&&c>0&&isWhite(board[r+1][c-1]))add(r+1,c-1);if(r<7&&c<7&&isWhite(board[r+1][c+1]))add(r+1,c+1);}
  else if(p==="♖"||p==="♜"){slide(1,0);slide(-1,0);slide(0,1);slide(0,-1);}
  else if(p==="♗"||p==="♝"){slide(1,1);slide(1,-1);slide(-1,1);slide(-1,-1);}
  else if(p==="♕"||p==="♛"){slide(1,0);slide(-1,0);slide(0,1);slide(0,-1);slide(1,1);slide(1,-1);slide(-1,1);slide(-1,-1);}
  else if(p==="♘"||p==="♞"){[[2,1],[2,-1],[-2,1],[-2,-1],[1,2],[1,-2],[-1,2],[-1,-2]].forEach(([dr,dc])=>{const nr=r+dr,nc=c+dc;if(nr>=0&&nr<8&&nc>=0&&nc<8&&!isOwn(nr,nc))moves.push([nr,nc]);});}
  else if(p==="♔"||p==="♚"){for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++)if(dr||dc){const nr=r+dr,nc=c+dc;if(nr>=0&&nr<8&&nc>=0&&nc<8&&!isOwn(nr,nc))moves.push([nr,nc]);}}
  return moves.filter(([nr,nc])=>!isOwn(nr,nc));
}

export default function ChessGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef=useRef(Date.now());
  const savedRef=useRef(false);
  const [started,setStarted]=useState(false);
  const [board,setBoard]=useState(INIT_BOARD.map(r=>[...r]));
  const [selected,setSelected]=useState<[number,number]|null>(null);
  const [validMoves,setValidMoves]=useState<number[][]>([]);
  const [whiteTurn,setWhiteTurn]=useState(true);
  const [captures,setCaptures]=useState({white:0,black:0});
  const [gameOver,setGameOver]=useState(false);
  const [winner,setWinner]=useState("");

  const handleClick=(r:number,c:number)=>{
    if(gameOver)return;
    if(selected){
      const isValid=validMoves.some(([mr,mc])=>mr===r&&mc===c);
      if(isValid){
        const newBoard=board.map(row=>[...row]);
        const captured=newBoard[r][c];
        newBoard[r][c]=newBoard[selected[0]][selected[1]];
        newBoard[selected[0]][selected[1]]="";
        // Pawn promotion
        const promoted = (newBoard[r][c]==="♙"&&r===0) || (newBoard[r][c]==="♟"&&r===7);
        if(newBoard[r][c]==="♙"&&r===0)newBoard[r][c]="♕";
        if(newBoard[r][c]==="♟"&&r===7)newBoard[r][c]="♛";
        setBoard(newBoard);

        // Sound: capture vs move vs promotion
        if(captured==="♔"){setGameOver(true);setWinner("Black");setCaptures(prev=>({...prev,black:prev.black+1}));playCapture();}
        else if(captured==="♚"){setGameOver(true);setWinner("White");setCaptures(prev=>({...prev,white:prev.white+1}));playCapture();}
        else if(captured){setCaptures(prev=>whiteTurn?{...prev,white:prev.white+1}:{...prev,black:prev.black+1});playCapture();}
        else if(promoted){playPromotion();}
        else{playMove();}

        setWhiteTurn(!whiteTurn);
        setSelected(null);setValidMoves([]);
        // Simple AI (random move) for black
        if(whiteTurn&&!gameOver){
          setTimeout(()=>{
            const allMoves:Array<{fr:number;fc:number;tr:number;tc:number}>=[];
            for(let rr=0;rr<8;rr++)for(let cc=0;cc<8;cc++){
              if(isBlack(newBoard[rr][cc])){
                getBasicMoves(newBoard,rr,cc).forEach(([tr,tc])=>allMoves.push({fr:rr,fc:cc,tr,tc}));
              }
            }
            if(allMoves.length>0){
              const caps=allMoves.filter(m=>newBoard[m.tr][m.tc]&&isWhite(newBoard[m.tr][m.tc]));
              const pick=(caps.length>0?caps:allMoves)[Math.floor(Math.random()*(caps.length>0?caps:allMoves).length)];
              const aiBoard=newBoard.map(row=>[...row]);
              const aiCaptured=aiBoard[pick.tr][pick.tc];
              aiBoard[pick.tr][pick.tc]=aiBoard[pick.fr][pick.fc];
              aiBoard[pick.fr][pick.fc]="";
              if(aiBoard[pick.tr][pick.tc]==="♟"&&pick.tr===7)aiBoard[pick.tr][pick.tc]="♛";
              setBoard(aiBoard);
              if(aiCaptured==="♔"){setGameOver(true);setWinner("Black");playCapture();}
              else if(aiCaptured){setCaptures(prev=>({...prev,black:prev.black+1}));playCapture();}
              else{playMove();}
              setWhiteTurn(true);
            }
          },300);
        }
        return;
      }
      setSelected(null);setValidMoves([]);
      playInvalid();
    }
    const piece=board[r][c];
    if(!piece)return;
    if(whiteTurn&&!isWhite(piece))return;
    if(!whiteTurn&&!isBlack(piece))return;
    setSelected([r,c]);
    setValidMoves(getBasicMoves(board,r,c));
    playSelect();
  };

  useEffect(()=>{
    if(gameOver&&!savedRef.current){
      savedRef.current=true;
      const sc=winner==="White"?500+captures.white*50:captures.white*50;
      if(winner==="White") playVictory(); else playGameOver();
      onGameOver(sc,Math.round((Date.now()-startRef.current)/1000),winner==='White');
    }
  },[gameOver,winner,captures,onGameOver]);

  const restart=()=>{
    savedRef.current=false;startRef.current=Date.now();
    setBoard(INIT_BOARD.map(r=>[...r]));setSelected(null);setValidMoves([]);setWhiteTurn(true);setCaptures({white:0,black:0});setGameOver(false);setWinner("");setStarted(true);setCursor([6,0]);
  };

  // Tesla cursor for grid navigation
  const [cursor,setCursor]=useState<[number,number]>([6,0]);
  useTeslaInput({
    onUp:()=>setCursor(([r,c])=>[Math.max(0,r-1),c]),
    onDown:()=>setCursor(([r,c])=>[Math.min(7,r+1),c]),
    onLeft:()=>setCursor(([r,c])=>[r,Math.max(0,c-1)]),
    onRight:()=>setCursor(([r,c])=>[r,Math.min(7,c+1)]),
    onConfirm:()=>handleClick(cursor[0],cursor[1]),
  },started&&!gameOver&&whiteTurn);

  if(!started){
    return(
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">♔</p>
        <p className="font-display text-4xl text-foreground">CYBER CHESS</p>
        <p className="text-sm text-muted-foreground">Play chess against a basic AI. Click to select and move pieces.</p>
        <button onClick={restart} className="rounded-lg bg-accent px-6 py-2 font-display text-sm text-accent-foreground tracking-wider hover:bg-accent/90">PLAY</button>
      </div>
    );
  }

  const validSet=new Set(validMoves.map(([r,c])=>`${r},${c}`));
  return(
    <div className="flex flex-col h-full w-full gap-2">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0">
        <span className={`font-display ${whiteTurn?"text-foreground":"text-muted-foreground"}`}>
          {whiteTurn?"⬜ Your turn":"⬛ AI thinking..."}
        </span>
        <span className="text-xs text-muted-foreground">♙×{captures.white} ♟×{captures.black}</span>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center overflow-hidden p-3">
        <div className="grid gap-0 rounded-lg overflow-hidden border-2 border-accent/40" style={{gridTemplateColumns:"auto repeat(8,minmax(0,1fr)) auto",maxHeight:'100%',maxWidth:'100%',width:'100%',height:'auto',aspectRatio:'1/1'}}>
          {/* Top border row */}
          <div className="bg-muted/30" />
          {["a","b","c","d","e","f","g","h"].map(l=>(
            <div key={`top-${l}`} className="bg-muted/30 flex items-center justify-center text-[10px] sm:text-xs text-muted-foreground font-display py-1">{l}</div>
          ))}
          <div className="bg-muted/30" />
          {/* Board rows with side labels */}
          {board.map((row,r)=>(
            <>
              <div key={`left-${r}`} className="bg-muted/30 flex items-center justify-center text-[10px] sm:text-xs text-muted-foreground font-display px-1.5">{8-r}</div>
              {row.map((cell,c)=>{
                const isLight=(r+c)%2===0;
                const isSel=selected?.[0]===r&&selected?.[1]===c;
                const isValid=validSet.has(`${r},${c}`);
                const isCur=cursor[0]===r&&cursor[1]===c;
                return(
                  <div key={`${r}-${c}`} onClick={()=>handleClick(r,c)}
                    className={`aspect-square flex items-center justify-center text-xl sm:text-2xl cursor-pointer transition-colors ${
                      isSel?"bg-neon-yellow/30":isValid?"bg-neon-green/20":isLight?"bg-muted/20":"bg-muted/50"
                    } ${isCur?"ring-2 ring-primary/60":""}`}>
                    {cell}
                  </div>
                );
              })}
              <div key={`right-${r}`} className="bg-muted/30 flex items-center justify-center text-[10px] sm:text-xs text-muted-foreground font-display px-1.5">{8-r}</div>
            </>
          ))}
          {/* Bottom border row */}
          <div className="bg-muted/30" />
          {["a","b","c","d","e","f","g","h"].map(l=>(
            <div key={`bot-${l}`} className="bg-muted/30 flex items-center justify-center text-[10px] sm:text-xs text-muted-foreground font-display py-1">{l}</div>
          ))}
          <div className="bg-muted/30" />
        </div>
      </div>
      {gameOver&&(
        <motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3">
          <p className={`font-display text-xl ${winner==="White"?"text-neon-green":"text-destructive"}`}>
            {winner==="White"?"CHECKMATE! YOU WIN!":"CHECKMATE! AI WINS"}
          </p>
          <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">REMATCH</button>
        </motion.div>
      )}
    </div>
  );
}
