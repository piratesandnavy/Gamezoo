import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playFlip, playMatch, playMismatch, playVictory } from "@/lib/game-sounds";

// 18 tile faces drawn as procedural pixel art (kind index 0-17)
const TILE_KINDS = 18;

function createBoard() {
  const ids = Array.from({length: TILE_KINDS}, (_,i) => i);
  const pairs = [...ids, ...ids];
  for(let i=pairs.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pairs[i],pairs[j]]=[pairs[j],pairs[i]];}
  return pairs.map((kind,i)=>({id:i,kind,matched:false}));
}

// Draw a beveled tile face with a pixel-art symbol based on kind
function drawTileFace(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, kind: number, state: "hidden" | "revealed" | "matched") {
  const u = size / 16;
  // outer bevel — highlight top, body, shadow bottom
  if (state === "matched") {
    ctx.fillStyle = "#1a3a1a";
    ctx.fillRect(x, y, size, size);
    ctx.globalAlpha = 0.35;
  } else if (state === "hidden") {
    // back of tile — bamboo-green back
    ctx.fillStyle = "#1a4a3a";
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = "#2a6a5a";
    ctx.fillRect(x + 1*u, y + 1*u, size - 2*u, 2*u);
    ctx.fillStyle = "#0a2a1a";
    ctx.fillRect(x + 1*u, y + size - 3*u, size - 2*u, 2*u);
    // back motif
    ctx.fillStyle = "#0a3a2a";
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(x + 4*u + i*2*u, y + 5*u, 1*u, 6*u);
    }
    return;
  } else {
    // revealed face — ivory bevel
    ctx.fillStyle = "#fff8e0";
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = "#fffef0";
    ctx.fillRect(x, y, size, 2*u);
    ctx.fillStyle = "#d4c890";
    ctx.fillRect(x, y + size - 2*u, size, 2*u);
    ctx.fillRect(x + size - 2*u, y, 2*u, size);
  }

  // symbol
  ctx.fillStyle = state === "matched" ? "#88ff88" : kind < 6 ? "#1a6a1a" : kind < 12 ? "#a01010" : "#1a3a8a";
  const symbolKind = kind % 6;
  const cx = x + size/2;
  const cy = y + size/2;

  if (kind < 6) {
    // BAMBOO — vertical sticks (1-6)
    const sticks = symbolKind + 1;
    const sw = 1.5*u;
    for (let i = 0; i < sticks; i++) {
      const cols = Math.min(2, sticks);
      const col = i % cols;
      const row = Math.floor(i / cols);
      const totalCols = Math.min(cols, sticks);
      const totalRows = Math.ceil(sticks / cols);
      const gx = cx - (totalCols * 3*u)/2 + col * 3*u + 0.5*u;
      const gy = cy - (totalRows * 4*u)/2 + row * 4*u;
      ctx.fillRect(gx, gy, sw, 3.5*u);
    }
  } else if (kind < 12) {
    // DOTS — circles (1-6)
    const dots = symbolKind + 1;
    const r = 1.5*u;
    const positions: [number, number][] = [];
    if (dots === 1) positions.push([0, 0]);
    else if (dots === 2) { positions.push([-2*u, 0], [2*u, 0]); }
    else if (dots === 3) { positions.push([-2.5*u, -2.5*u], [0, 0], [2.5*u, 2.5*u]); }
    else if (dots === 4) { positions.push([-2.5*u, -2.5*u], [2.5*u, -2.5*u], [-2.5*u, 2.5*u], [2.5*u, 2.5*u]); }
    else if (dots === 5) { positions.push([-3*u, -3*u], [3*u, -3*u], [0, 0], [-3*u, 3*u], [3*u, 3*u]); }
    else { positions.push([-2.5*u, -3*u], [2.5*u, -3*u], [-2.5*u, 0], [2.5*u, 0], [-2.5*u, 3*u], [2.5*u, 3*u]); }
    positions.forEach(([dx, dy]) => {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
      ctx.fill();
    });
  } else {
    // CHARACTERS — geometric glyphs
    const glyph = symbolKind;
    ctx.lineWidth = 1.5*u;
    if (glyph === 0) {
      // 一 horizontal bar
      ctx.fillRect(cx - 4*u, cy - u, 8*u, 2*u);
    } else if (glyph === 1) {
      // 二 two bars
      ctx.fillRect(cx - 4*u, cy - 3*u, 8*u, 1.5*u);
      ctx.fillRect(cx - 4*u, cy + 1.5*u, 8*u, 1.5*u);
    } else if (glyph === 2) {
      // 三 three bars
      ctx.fillRect(cx - 4*u, cy - 4*u, 8*u, 1.5*u);
      ctx.fillRect(cx - 4*u, cy - 0.75*u, 8*u, 1.5*u);
      ctx.fillRect(cx - 4*u, cy + 2.5*u, 8*u, 1.5*u);
    } else if (glyph === 3) {
      // cross
      ctx.fillRect(cx - 1*u, cy - 4*u, 2*u, 8*u);
      ctx.fillRect(cx - 4*u, cy - 1*u, 8*u, 2*u);
    } else if (glyph === 4) {
      // diamond
      ctx.beginPath();
      ctx.moveTo(cx, cy - 4*u);
      ctx.lineTo(cx + 4*u, cy);
      ctx.lineTo(cx, cy + 4*u);
      ctx.lineTo(cx - 4*u, cy);
      ctx.closePath();
      ctx.fill();
    } else {
      // dragon — solid block with notches
      ctx.fillRect(cx - 4*u, cy - 4*u, 8*u, 8*u);
      ctx.fillStyle = "#fff8e0";
      ctx.fillRect(cx - 2*u, cy - 2*u, 4*u, 4*u);
    }
  }

  if (state === "matched") ctx.globalAlpha = 1;
}

export default function MahjongGame({gameId,onGameOver}:GameComponentProps){
  const startRef=useRef(Date.now());
  const savedRef=useRef(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [started,setStarted]=useState(false);
  const [tiles,setTiles]=useState(createBoard);
  const [flipped,setFlipped]=useState<number[]>([]);
  const [moves,setMoves]=useState(0);
  const [matches,setMatches]=useState(0);
  const [shake, setShake] = useState<number[]>([]);
  const [particles, setParticles] = useState<Array<{x:number,y:number,vx:number,vy:number,life:number}>>([]);
  const locked=useRef(false);

  const handleClick=(id:number)=>{
    if(locked.current||tiles[id].matched||flipped.includes(id))return;
    playFlip();
    const nf=[...flipped,id];setFlipped(nf);
    if(nf.length===2){
      setMoves(m=>m+1);locked.current=true;
      if(tiles[nf[0]].kind===tiles[nf[1]].kind){
        setTimeout(()=>{
          setTiles(prev=>prev.map(t=>t.id===nf[0]||t.id===nf[1]?{...t,matched:true}:t));
          setMatches(m=>m+1);setFlipped([]);locked.current=false;
          playMatch();
          // gold particle burst from each matched tile
          const canvas = canvasRef.current;
          if (canvas) {
            const w = canvas.width / 6;
            const h = canvas.height / 6;
            const burst: Array<{x:number,y:number,vx:number,vy:number,life:number}> = [];
            nf.forEach(idx => {
              const r = Math.floor(idx / 6), c = idx % 6;
              for (let i = 0; i < 12; i++) {
                burst.push({
                  x: c*w + w/2,
                  y: r*h + h/2,
                  vx: (Math.random()-0.5) * 8,
                  vy: (Math.random()-0.5) * 8,
                  life: 30,
                });
              }
            });
            setParticles(p => [...p, ...burst]);
          }
        },400);
      } else {
        setShake(nf);
        setTimeout(()=>{
          playMismatch();
          setFlipped([]);
          setShake([]);
          locked.current=false;
        },800);
      }
    }
  };

  // Particle update
  useEffect(() => {
    if (particles.length === 0) return;
    const id = setInterval(() => {
      setParticles(p => p.map(pt => ({...pt, x: pt.x + pt.vx, y: pt.y + pt.vy, vy: pt.vy + 0.3, life: pt.life - 1})).filter(pt => pt.life > 0));
    }, 33);
    return () => clearInterval(id);
  }, [particles.length]);

  // Canvas renderer
  useEffect(() => {
    if (!started) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const W = canvas.width, H = canvas.height;
    ctx.imageSmoothingEnabled = false;

    // bg
    ctx.fillStyle = "#0a1a14";
    ctx.fillRect(0, 0, W, H);

    const cols = 6, rows = 6;
    const cellW = W / cols, cellH = H / rows;
    const pad = 4;

    tiles.forEach(t => {
      const r = Math.floor(t.id / cols), c = t.id % cols;
      const x = c * cellW + pad;
      const y = r * cellH + pad;
      const size = Math.min(cellW, cellH) - pad*2;
      const isShaking = shake.includes(t.id);
      const offsetX = isShaking ? Math.sin(Date.now() / 30) * 3 : 0;
      const state: "hidden" | "revealed" | "matched" =
        t.matched ? "matched" : flipped.includes(t.id) ? "revealed" : "hidden";
      drawTileFace(ctx, x + offsetX, y, size, t.kind, state);
      if (isShaking) {
        ctx.strokeStyle = "rgba(255, 60, 60, 0.8)";
        ctx.lineWidth = 2;
        ctx.strokeRect(x + offsetX, y, size, size);
      }
    });

    // particles overlay
    particles.forEach(p => {
      ctx.fillStyle = `rgba(255, 215, 0, ${p.life / 30})`;
      ctx.fillRect(p.x, p.y, 3, 3);
    });
  }, [started, tiles, flipped, shake, particles]);

  // Re-render at 60fps when shaking or particles active
  useEffect(() => {
    if (shake.length === 0 && particles.length === 0) return;
    let raf: number;
    const tick = () => {
      // Force re-render via a state nudge. But we already have particles state cycling.
      // For shake, we redraw on shake change which animates Date.now()-based offset.
      // To smooth shake, force redraw every frame:
      const canvas = canvasRef.current;
      if (canvas && shake.length > 0) {
        // Trigger the tiles useEffect by mutating particles state slightly is wasteful;
        // simpler: re-run draw inline here
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [shake.length, particles.length]);

  const won = matches === TILE_KINDS;
  useEffect(()=>{
    if(won&&!savedRef.current){
      savedRef.current=true;
      playVictory();
      onGameOver(Math.max(100,1000-moves*10),Math.round((Date.now()-startRef.current)/1000),true);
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
        <span className="font-display text-neon-green">Pairs: {matches}/{TILE_KINDS}</span>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center">
        <div className="relative" style={{aspectRatio:'1/1',height:'100%',maxWidth:'100%'}}>
          <canvas
            ref={canvasRef}
            width={480}
            height={480}
            className="rounded-lg neon-border w-full h-full"
            style={{ imageRendering: 'pixelated' }}
          />
          <div className="absolute inset-0 grid grid-cols-6 grid-rows-6">
            {tiles.map(t => (
              <div
                key={t.id}
                onClick={() => handleClick(t.id)}
                className="cursor-pointer"
                aria-label={`Tile ${t.id}`}
              />
            ))}
          </div>
        </div>
      </div>
      {won&&<motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3"><p className="font-display text-xl text-neon-green">ALL MATCHED! 🎉</p><p className="text-muted-foreground">Moves: {moves}</p><button onClick={()=>{savedRef.current=false;setTiles(createBoard());setFlipped([]);setMoves(0);setMatches(0);}} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">PLAY AGAIN</button></motion.div>}
    </div>
  );
}
