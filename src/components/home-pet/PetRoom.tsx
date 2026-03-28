import { useMemo, useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import PetAvatar from './PetAvatar';
import { SPECIES } from './species-config';
import type { HomePetState } from './useHomePet';

interface PetRoomProps {
  pet: HomePetState;
  activeItemAnim: string | null;
  onStatTap: (stat: 'nourishment' | 'cleanliness' | 'happiness' | 'rest') => void;
}

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night';
type IdleRoutine = 'meditate' | 'brew-tea' | 'read' | 'watch-sunset';

const IDLE_POOLS: Record<TimeOfDay, { routine: IdleRoutine; weight: number }[]> = {
  morning:   [{ routine: 'read', weight: 40 }, { routine: 'brew-tea', weight: 40 }, { routine: 'meditate', weight: 20 }],
  afternoon: [{ routine: 'read', weight: 30 }, { routine: 'brew-tea', weight: 20 }, { routine: 'meditate', weight: 30 }, { routine: 'watch-sunset', weight: 20 }],
  evening:   [{ routine: 'watch-sunset', weight: 50 }, { routine: 'meditate', weight: 30 }, { routine: 'brew-tea', weight: 20 }],
  night:     [{ routine: 'meditate', weight: 50 }, { routine: 'read', weight: 30 }, { routine: 'brew-tea', weight: 20 }],
};

function pickIdleRoutine(time: TimeOfDay): IdleRoutine {
  const pool = IDLE_POOLS[time];
  const total = pool.reduce((s, p) => s + p.weight, 0);
  let r = Math.random() * total;
  for (const entry of pool) {
    r -= entry.weight;
    if (r <= 0) return entry.routine;
  }
  return pool[0].routine;
}

const IDLE_POSITIONS: Record<IdleRoutine, Record<string, number | string>> = {
  meditate:      { bottom: 260, right: 80 },
  'brew-tea':    { bottom: 260, right: 50 },
  read:          { bottom: 270, left: 350, transform: 'translateX(-50%)' },
  'watch-sunset': { bottom: 280, left: 322, transform: 'translateX(-50%)' },
};

const IDLE_EMOJI: Record<IdleRoutine, string> = {
  meditate: '🧘',
  'brew-tea': '🍵',
  read: '📖',
  'watch-sunset': '🌅',
};

export function getTimeOfDay(): TimeOfDay {
  const h = new Date().getHours();
  if (h >= 6 && h < 12) return 'morning';
  if (h < 18) return 'afternoon';
  if (h < 22) return 'evening';
  return 'night';
}

/* ====== TIME PALETTE — extracted from the 3 HTML files ====== */
interface TimePalette {
  scene: string;
  wall: string;
  wallGlow: string;
  lightBeam: { bg: string; clip: string; extra?: { bg: string; clip: string } };
  floor: string;
  floorGlow: string;
  floorLineAlpha: number;
  moteColor: string;
  // Window/sky
  skyLayers: string[];
  celestial: 'sun' | 'sunset' | 'moon';
  curtain: { base: string; highlight: string };
  curtainRod: string;
  frameColor: string;
  sillColor: string;
  barColor: string;
  // City
  buildingBase: string;
  buildingColors: string[];
  windowLitColor: string;
  streetColor: string;
  treeFill: string;
  // Neon / lights
  neonOpacity: number;
  neonGlow: string;
  bulbAnim: string;
  bulbGlowR: number;
  stringWire: string;
  // Bookshelf
  shelfBg: string;
  shelfBorder: string;
  shelfPlank: string;
  bookMul: number; // brightness multiplier
  arcadeScreen: string;
  arcadeGlow: boolean;
  // Collectibles
  trophyBase: string;
  trophyCup: string;
  potionBase: string;
  diamondGrad: string;
  ghostColor: string;
  starColor: string;
  scrollColor: string;
  scrollRod: string;
  snowGlobeBg: string;
  snowGlobeHouse: string;
  // Armchair
  chairOuter: string;
  chairInner: string;
  blanketColors: [string, string, string];
  chairLeg: string;
  // Rug
  rugOuter: string;
  rugBorder: string;
  rugInner: string;
  rugCenter: string;
  // Cushion
  cushionTop: string;
  cushionBot: string;
  cushionMat: string;
  // Side table
  tableTop: string;
  tableLeg: string;
  // Candle
  candleBody: string;
  candlePlate: string;
  candleGlowSize: number;
  // Tea
  teaCup: string;
  teaBorder: string;
  teaSaucer: string;
  teaSurface: string;
  steamColor: string;
  steamOpacity: number;
  // Incense
  incenseHolder: string;
  incenseStick: string;
  incenseSmokeColor: string;
  // Book
  bookPageColor: string;
  bookBorder: string;
  bookOpen: boolean;
  // Plant
  potColor: string;
  leafColors: [string, string];
  leafHighlight: string;
  // Print
  printFrame: string;
  printBg: string;
  printSkyGrad: string;
  printMoon: string;
  printMtnFront: string;
  printMtnBack: string;
  // Wall shadows
  shadowAlpha: number;
  // Sill items
  sillSucculentPot: string;
  sillLeaf1: string;
  sillLeaf2: string;
  crystalColor: string;
  zenSand: string;
  zenStone: string;
  // Mood pill
  moodBg: string;
  moodBorder: string;
  moodColor: string;
}

export const PALETTES: Record<TimeOfDay, TimePalette> = {
  morning: {
    scene: '#1c1008', wall: '#2a1e0f',
    wallGlow: 'radial-gradient(ellipse 60% 40% at 50% 30%,rgba(255,180,60,0.06) 0%,transparent 70%),radial-gradient(ellipse 30% 50% at 20% 60%,rgba(255,140,40,0.04) 0%,transparent 60%)',
    lightBeam: { bg: 'rgba(255,200,80,0.04)', clip: 'polygon(80px 0,210px 0,440px 100%,-80px 100%)' },
    floor: 'repeating-linear-gradient(90deg,#7a4e1e 0px,#7a4e1e 119px,#6e4418 120px,#6e4418 239px,#825422 240px,#825422 359px,#704820 360px,#704820 479px,#7c5020 480px,#7c5020 599px,#6a4216 600px,#6a4216 719px)',
    floorGlow: 'linear-gradient(180deg,rgba(255,200,100,0.12) 0%,transparent 40%)',
    floorLineAlpha: 0.25, moteColor: 'rgba(255,220,130,0.8)',
    skyLayers: ['#87ceeb','linear-gradient(180deg,#4a90c8 0%,#87ceeb 100%)','linear-gradient(180deg,#87ceeb 0%,#b0d8f0 100%)'],
    celestial: 'sun',
    curtain: { base: 'linear-gradient(90deg,#b8843a,#c89048,#b07830)', highlight: 'rgba(255,255,255,0.08)' },
    curtainRod: 'linear-gradient(180deg,#6a3818,#4a2810)', frameColor: '#3d2510', sillColor: '#4a2e14', barColor: '#4a2e14',
    buildingBase: '#8090a0', buildingColors: ['#7a8a9a','#8a9aaa','#7a8898','#6a7888','#7a8a9a','#8a9aaa','#6a7888','#7a8a9a','#8a9aaa','#5a6878','#7a8a9a','#6a7888'],
    windowLitColor: 'rgba(255,240,180,0.4)', streetColor: '#5a6050', treeFill: '#3a7a30',
    neonOpacity: 1, neonGlow: '0 0 4px #ff6eb0,0 0 10px #ff3090,0 0 20px #ff3090',
    bulbAnim: 'pr-bulbpulse 3s infinite', bulbGlowR: 9, stringWire: '#2a1808',
    shelfBg: '#2a1a0c', shelfBorder: '#3a2410', shelfPlank: 'linear-gradient(180deg,#5a3818,#4a2e14)', bookMul: 1,
    arcadeScreen: 'linear-gradient(135deg,#00ff88,#0088ff)', arcadeGlow: false,
    trophyBase: '#8b6010', trophyCup: '#d4a020', potionBase: '#6a2a9a', diamondGrad: 'linear-gradient(135deg,#80d8ff,#40b8f0)',
    ghostColor: '#c8d8f0', starColor: '#f0c820', scrollColor: '#e8d8a0', scrollRod: '#c8a870', snowGlobeBg: 'rgba(180,220,255,0.25)', snowGlobeHouse: '#e8d8b0',
    chairOuter: '#1e1630', chairInner: '#28204a', blanketColors: ['#8b3a20','#a04828','#b05830'], chairLeg: '#0e0a14',
    rugOuter: '#3a1a48', rugBorder: '#5a2a6a', rugInner: '#6a3a7a', rugCenter: '#2a1038',
    cushionTop: 'linear-gradient(180deg,#c84040,#a02828)', cushionBot: '#882020', cushionMat: '#8a2020',
    tableTop: 'linear-gradient(180deg,#5a3818,#4a2e14)', tableLeg: '#2a1808',
    candleBody: 'linear-gradient(90deg,#f5ecd0,#ede0bc,#f0e8d0)', candlePlate: '#c8a870', candleGlowSize: 36,
    teaCup: '#d4956a', teaBorder: '#b07040', teaSaucer: '#b07040', teaSurface: 'rgba(100,60,20,0.5)', steamColor: 'rgba(255,255,255,0.18)', steamOpacity: 1,
    incenseHolder: '#4a3018', incenseStick: '#c8a070', incenseSmokeColor: 'rgba(200,180,150,0.5)',
    bookPageColor: '#f0e8d0', bookBorder: '#c8a870', bookOpen: true,
    potColor: 'linear-gradient(180deg,#6a3a18,#5a2e10)', leafColors: ['#2a7020','#368030'], leafHighlight: 'rgba(255,210,80,0.12)',
    printFrame: '#4a2e14', printBg: '#e8f0f8', printSkyGrad: 'linear-gradient(180deg,#c8d8f0,#e8eff8)', printMoon: '#f8f0d0', printMtnFront: '#4a5a6a', printMtnBack: '#6a7a8a',
    shadowAlpha: 0.08,
    sillSucculentPot: '#7a4a20', sillLeaf1: '#3a7a2a', sillLeaf2: '#4a8a38', crystalColor: 'rgba(160,210,255,0.7)', zenSand: '#c8b890', zenStone: '#9a8860',
    moodBg: 'rgba(20,12,4,0.8)', moodBorder: '#4a2e14', moodColor: '#c8a060',
  },
  afternoon: {
    scene: '#1c1008', wall: '#2a1e0f',
    wallGlow: 'radial-gradient(ellipse 60% 40% at 50% 30%,rgba(255,180,60,0.06) 0%,transparent 70%),radial-gradient(ellipse 30% 50% at 20% 60%,rgba(255,140,40,0.04) 0%,transparent 60%)',
    lightBeam: { bg: 'rgba(255,200,80,0.04)', clip: 'polygon(80px 0,210px 0,440px 100%,-80px 100%)' },
    floor: 'repeating-linear-gradient(90deg,#7a4e1e 0px,#7a4e1e 119px,#6e4418 120px,#6e4418 239px,#825422 240px,#825422 359px,#704820 360px,#704820 479px,#7c5020 480px,#7c5020 599px,#6a4216 600px,#6a4216 719px)',
    floorGlow: 'linear-gradient(180deg,rgba(255,200,100,0.12) 0%,transparent 40%)',
    floorLineAlpha: 0.25, moteColor: 'rgba(255,220,130,0.8)',
    skyLayers: ['#87ceeb','linear-gradient(180deg,#4a90c8 0%,#87ceeb 100%)','linear-gradient(180deg,#87ceeb 0%,#b0d8f0 100%)'],
    celestial: 'sun',
    curtain: { base: 'linear-gradient(90deg,#b8843a,#c89048,#b07830)', highlight: 'rgba(255,255,255,0.08)' },
    curtainRod: 'linear-gradient(180deg,#6a3818,#4a2810)', frameColor: '#3d2510', sillColor: '#4a2e14', barColor: '#4a2e14',
    buildingBase: '#8090a0', buildingColors: ['#7a8a9a','#8a9aaa','#7a8898','#6a7888','#7a8a9a','#8a9aaa','#6a7888','#7a8a9a','#8a9aaa','#5a6878','#7a8a9a','#6a7888'],
    windowLitColor: 'rgba(255,240,180,0.4)', streetColor: '#5a6050', treeFill: '#3a7a30',
    neonOpacity: 1, neonGlow: '0 0 4px #ff6eb0,0 0 10px #ff3090,0 0 20px #ff3090',
    bulbAnim: 'pr-bulbpulse 3s infinite', bulbGlowR: 9, stringWire: '#2a1808',
    shelfBg: '#2a1a0c', shelfBorder: '#3a2410', shelfPlank: 'linear-gradient(180deg,#5a3818,#4a2e14)', bookMul: 1,
    arcadeScreen: 'linear-gradient(135deg,#00ff88,#0088ff)', arcadeGlow: false,
    trophyBase: '#8b6010', trophyCup: '#d4a020', potionBase: '#6a2a9a', diamondGrad: 'linear-gradient(135deg,#80d8ff,#40b8f0)',
    ghostColor: '#c8d8f0', starColor: '#f0c820', scrollColor: '#e8d8a0', scrollRod: '#c8a870', snowGlobeBg: 'rgba(180,220,255,0.25)', snowGlobeHouse: '#e8d8b0',
    chairOuter: '#1e1630', chairInner: '#28204a', blanketColors: ['#8b3a20','#a04828','#b05830'], chairLeg: '#0e0a14',
    rugOuter: '#3a1a48', rugBorder: '#5a2a6a', rugInner: '#6a3a7a', rugCenter: '#2a1038',
    cushionTop: 'linear-gradient(180deg,#c84040,#a02828)', cushionBot: '#882020', cushionMat: '#8a2020',
    tableTop: 'linear-gradient(180deg,#5a3818,#4a2e14)', tableLeg: '#2a1808',
    candleBody: 'linear-gradient(90deg,#f5ecd0,#ede0bc,#f0e8d0)', candlePlate: '#c8a870', candleGlowSize: 36,
    teaCup: '#d4956a', teaBorder: '#b07040', teaSaucer: '#b07040', teaSurface: 'rgba(100,60,20,0.5)', steamColor: 'rgba(255,255,255,0.18)', steamOpacity: 1,
    incenseHolder: '#4a3018', incenseStick: '#c8a070', incenseSmokeColor: 'rgba(200,180,150,0.5)',
    bookPageColor: '#f0e8d0', bookBorder: '#c8a870', bookOpen: true,
    potColor: 'linear-gradient(180deg,#6a3a18,#5a2e10)', leafColors: ['#2a7020','#368030'], leafHighlight: 'rgba(255,210,80,0.12)',
    printFrame: '#4a2e14', printBg: '#e8f0f8', printSkyGrad: 'linear-gradient(180deg,#c8d8f0,#e8eff8)', printMoon: '#f8f0d0', printMtnFront: '#4a5a6a', printMtnBack: '#6a7a8a',
    shadowAlpha: 0.08,
    sillSucculentPot: '#7a4a20', sillLeaf1: '#3a7a2a', sillLeaf2: '#4a8a38', crystalColor: 'rgba(160,210,255,0.7)', zenSand: '#c8b890', zenStone: '#9a8860',
    moodBg: 'rgba(20,12,4,0.8)', moodBorder: '#4a2e14', moodColor: '#c8a060',
  },
  evening: {
    scene: '#1a0e06', wall: '#1e1008',
    wallGlow: 'radial-gradient(ellipse 70% 60% at 50% 20%,rgba(255,120,30,0.13) 0%,transparent 70%),radial-gradient(ellipse 40% 50% at 15% 50%,rgba(255,80,20,0.07) 0%,transparent 60%),radial-gradient(ellipse 40% 50% at 85% 50%,rgba(255,80,20,0.05) 0%,transparent 60%)',
    lightBeam: { bg: 'rgba(255,140,40,0.07)', clip: 'polygon(60px 0,220px 0,480px 100%,-80px 100%)', extra: { bg: 'rgba(255,100,20,0.04)', clip: 'polygon(40px 0,160px 0,280px 100%,-60px 100%)' } },
    floor: 'repeating-linear-gradient(90deg,#5a3010 0px,#5a3010 119px,#4e2808 120px,#4e2808 239px,#623418 240px,#623418 359px,#502a0e 360px,#502a0e 479px,#5c3010 480px,#5c3010 599px,#4a2606 600px,#4a2606 719px)',
    floorGlow: 'linear-gradient(180deg,rgba(255,120,40,0.2) 0%,rgba(180,60,0,0.08) 40%,transparent 70%)',
    floorLineAlpha: 0.3, moteColor: 'rgba(255,160,60,0.9)',
    skyLayers: ['#1a0830','linear-gradient(180deg,#1a0830 0%,#4a1040 100%)','linear-gradient(180deg,#4a1040 0%,#c03818 100%)','linear-gradient(180deg,#c03818 0%,#e86020 100%)','linear-gradient(180deg,#e86020 0%,#f8a030 100%)','linear-gradient(180deg,#f8a030 0%,#ffd060 100%)'],
    celestial: 'sunset',
    curtain: { base: 'linear-gradient(90deg,#8a4010,#c06020,#a04818)', highlight: 'rgba(255,200,100,0.1)' },
    curtainRod: 'linear-gradient(180deg,#5a3010,#3a1e08)', frameColor: '#2a1608', sillColor: '#3a2010', barColor: '#3a2010',
    buildingBase: '#0d0808', buildingColors: ['#0d0808','#0d0808','#0d0808','#080606','#0d0808','#0d0808','#080606','#0d0808','#0d0808','#060404','#0d0808','#0d0808'],
    windowLitColor: '#ffd060', streetColor: '#1a0c06', treeFill: 'transparent',
    neonOpacity: 1, neonGlow: '0 0 6px #ff6eb0,0 0 14px #ff3090',
    bulbAnim: 'pr-bulbglow 2.5s infinite', bulbGlowR: 12, stringWire: '#2a1808',
    shelfBg: '#180e06', shelfBorder: '#281808', shelfPlank: 'linear-gradient(180deg,#3a2010,#2a1608)', bookMul: 0.7,
    arcadeScreen: 'linear-gradient(135deg,#ff6020,#ff2080)', arcadeGlow: false,
    trophyBase: '#604808', trophyCup: '#b07808', potionBase: '#501878', diamondGrad: 'linear-gradient(135deg,#60c8f8,#30a8e0)',
    ghostColor: '#a0b0c8', starColor: '#d8a010', scrollColor: '#c8b880', scrollRod: '#a08860', snowGlobeBg: 'rgba(120,180,220,0.2)', snowGlobeHouse: '#c0a870',
    chairOuter: '#160e28', chairInner: '#201638', blanketColors: ['#6a2810','#8a3818','#a04820'], chairLeg: '#080410',
    rugOuter: '#2a1038', rugBorder: '#401850', rugInner: '#502060', rugCenter: '#1a0828',
    cushionTop: 'linear-gradient(180deg,#b83030,#881818)', cushionBot: '#701818', cushionMat: '#701818',
    tableTop: 'linear-gradient(180deg,#3a2010,#2a1608)', tableLeg: '#160c04',
    candleBody: 'linear-gradient(90deg,#e8d8b8,#d8c8a0,#e0d0b0)', candlePlate: '#b89860', candleGlowSize: 40,
    teaCup: '#b87848', teaBorder: '#906030', teaSaucer: '#906030', teaSurface: 'rgba(80,40,10,0.6)', steamColor: 'rgba(255,220,180,0.25)', steamOpacity: 1,
    incenseHolder: '#382010', incenseStick: '#a07840', incenseSmokeColor: 'rgba(255,180,100,0.4)',
    bookPageColor: '#e8d8c0', bookBorder: '#b89860', bookOpen: true,
    potColor: 'linear-gradient(180deg,#4a2808,#3a1e06)', leafColors: ['#1e5010','#286018'], leafHighlight: 'rgba(255,120,30,0.25)',
    printFrame: '#3a2010', printBg: '#e84010', printSkyGrad: 'linear-gradient(180deg,#c02840 0%,#e86020 60%,#f8a030 100%)', printMoon: '#fde060', printMtnFront: '#060404', printMtnBack: '#0a0808',
    shadowAlpha: 0.12,
    sillSucculentPot: '#5a3010', sillLeaf1: '#2a6020', sillLeaf2: '#387028', crystalColor: 'rgba(140,200,255,0.6)', zenSand: '#b8a878', zenStone: '#8a7848',
    moodBg: 'rgba(15,8,2,0.85)', moodBorder: '#6a3010', moodColor: '#e8903a',
  },
  night: {
    scene: '#060408', wall: 'linear-gradient(180deg,#080510 0%,#0a0710 60%,#080510 100%)',
    wallGlow: 'radial-gradient(ellipse 60% 40% at 50% 20%,rgba(100,80,200,0.06) 0%,transparent 70%),radial-gradient(ellipse 30% 40% at 15% 50%,rgba(80,60,160,0.04) 0%,transparent 60%),radial-gradient(ellipse 30% 40% at 85% 50%,rgba(80,60,160,0.03) 0%,transparent 60%)',
    lightBeam: { bg: 'rgba(140,160,255,0.04)', clip: 'polygon(70px 0,210px 0,400px 100%,-60px 100%)' },
    floor: 'repeating-linear-gradient(90deg,#1a0e06 0px,#1a0e06 119px,#150b04 120px,#150b04 239px,#1c1008 240px,#1c1008 359px,#160c06 360px,#160c06 479px,#1a0e06 480px,#1a0e06 599px,#140a04 600px,#140a04 719px)',
    floorGlow: 'linear-gradient(180deg,rgba(100,120,255,0.06) 0%,transparent 40%)',
    floorLineAlpha: 0.4, moteColor: 'rgba(140,160,255,0.5)',
    skyLayers: ['#040210','linear-gradient(180deg,#020108 0%,#080418 60%,#0c0828 100%)','linear-gradient(180deg,#0c0828 0%,#140c2a 100%)'],
    celestial: 'moon',
    curtain: { base: 'linear-gradient(90deg,#0c1028,#182040,#0e1430)', highlight: 'rgba(100,120,255,0.06)' },
    curtainRod: 'linear-gradient(180deg,#2a1408,#180c04)', frameColor: '#0e0808', sillColor: '#180e06', barColor: '#200e06',
    buildingBase: '#0a0608', buildingColors: ['#0a0608','#080406','#0a0608','#060204','#0a0608','#0a0608','#060204','#0a0608','#080406','#040204','#0a0608','#080406'],
    windowLitColor: '#ffd060', streetColor: '#0c0808', treeFill: 'transparent',
    neonOpacity: 1, neonGlow: '0 0 6px #ff6eb0,0 0 14px #ff3090,0 0 28px rgba(255,30,120,0.5)',
    bulbAnim: 'pr-bulbnight 2s infinite', bulbGlowR: 14, stringWire: '#1a0c04',
    shelfBg: '#06040a', shelfBorder: '#100a10', shelfPlank: 'linear-gradient(180deg,#1a0e08,#120a04)', bookMul: 0.35,
    arcadeScreen: 'linear-gradient(135deg,#00ff88,#0088ff)', arcadeGlow: true,
    trophyBase: '#281808', trophyCup: '#483008', potionBase: '#200a38', diamondGrad: 'linear-gradient(135deg,#204060,#102840)',
    ghostColor: '#404858', starColor: '#484010', scrollColor: '#483c20', scrollRod: '#342c18', snowGlobeBg: 'rgba(80,100,140,0.15)', snowGlobeHouse: '#504030',
    chairOuter: '#0c0818', chairInner: '#100c20', blanketColors: ['#3a1008','#4a1408','#581a08'], chairLeg: '#040308',
    rugOuter: '#140820', rugBorder: '#200c30', rugInner: '#280e38', rugCenter: '#0c0418',
    cushionTop: 'linear-gradient(180deg,#6a1818,#480c0c)', cushionBot: '#380808', cushionMat: '#380808',
    tableTop: 'linear-gradient(180deg,#1a0e06,#100804)', tableLeg: '#080402',
    candleBody: 'linear-gradient(90deg,#d8c8a0,#c8b888,#d0c098)', candlePlate: '#806040', candleGlowSize: 96,
    teaCup: '#6a3818', teaBorder: '#4a2810', teaSaucer: '#4a2810', teaSurface: 'rgba(40,18,6,0.7)', steamColor: 'transparent', steamOpacity: 0,
    incenseHolder: '#1c0e06', incenseStick: '#604020', incenseSmokeColor: 'rgba(180,140,100,0.3)',
    bookPageColor: '#280c08', bookBorder: '#180604', bookOpen: false,
    potColor: 'linear-gradient(180deg,#180a04,#100604)', leafColors: ['#0c1c08','#101e0c'], leafHighlight: 'rgba(160,180,255,0.2)',
    printFrame: '#1a0e08', printBg: '#060414', printSkyGrad: 'linear-gradient(180deg,#04020c 0%,#0c0828 60%,#181040 100%)', printMoon: '#d0d8f0', printMtnFront: '#040208', printMtnBack: '#06040a',
    shadowAlpha: 0.15,
    sillSucculentPot: '#281408', sillLeaf1: '#1a3a10', sillLeaf2: '#204818', crystalColor: 'rgba(100,180,255,0.5)', zenSand: '#6a5a38', zenStone: '#4a3a20',
    moodBg: 'rgba(4,2,10,0.9)', moodBorder: '#1a0e30', moodColor: '#8080c0',
  },
};

/* Building layout — same positions across all times */
const BUILDINGS = [
  { left: 0, width: 24, height: 46 }, { left: 20, width: 32, height: 62 },
  { left: 48, width: 20, height: 50 }, { left: 64, width: 38, height: 76 },
  { left: 98, width: 24, height: 55 }, { left: 118, width: 18, height: 48 },
  { left: 132, width: 42, height: 70 }, { left: 170, width: 22, height: 52 },
  { left: 188, width: 30, height: 66 }, { left: 214, width: 44, height: 80 },
  { left: 254, width: 20, height: 54 }, { left: 270, width: 26, height: 60 },
];

const CITY_WINDOWS = [
  { left: 70, bottom: '45%' }, { left: 80, bottom: '55%' },
  { left: 138, bottom: '50%' }, { left: 152, bottom: '60%' },
  { left: 220, bottom: '52%' }, { left: 232, bottom: '64%' },
];

const NIGHT_CITY_WINDOWS = [
  { left: 22, bottom: '60%', dur: 3 }, { left: 30, bottom: '52%', dur: 4 },
  { left: 22, bottom: '44%', dur: 2.5 }, { left: 66, bottom: '68%', dur: 3.5 },
  { left: 74, bottom: '58%', dur: 2.8 }, { left: 82, bottom: '50%', dur: 4 },
  { left: 66, bottom: '42%', dur: 3.2 }, { left: 100, bottom: '52%', dur: 2.6 },
  { left: 134, bottom: '64%', dur: 3.8 }, { left: 148, bottom: '56%', dur: 2.4 },
  { left: 156, bottom: '48%', dur: 4.2 }, { left: 134, bottom: '40%', dur: 3 },
  { left: 216, bottom: '70%', dur: 2.8 }, { left: 228, bottom: '60%', dur: 3.4 },
  { left: 240, bottom: '52%', dur: 2.2 }, { left: 228, bottom: '44%', dur: 4.5 },
];

const BULBS = [
  { cx: 80, cy: 14, color: '#fde878', delay: 0 },
  { cx: 200, cy: 13, color: '#ff9060', delay: 0.7 },
  { cx: 310, cy: 16, color: '#fde878', delay: 1.1 },
  { cx: 400, cy: 15, color: '#a0d8ff', delay: 0.4 },
  { cx: 500, cy: 13, color: '#fde878', delay: 1.8 },
  { cx: 610, cy: 14, color: '#ff9060', delay: 0.9 },
];

const BOOKS_TOP = [
  { w: 11, h: 68, c: '#8b2020' }, { w: 9, h: 60, c: '#1e5c8b' }, { w: 13, h: 65, c: '#3a7a3a' },
  { w: 10, h: 72, c: '#6b3a8b' }, { w: 11, h: 58, c: '#8b6020' }, { w: 8, h: 66, c: '#5a1e1e' },
  { w: 12, h: 62, c: '#1e4a6b' }, { w: 10, h: 70, c: '#7a4a20' }, { w: 9, h: 55, c: '#2a6a4a' },
];
const BOOKS_BOTTOM = [
  { w: 12, h: 56, c: '#a03828' }, { w: 10, h: 48, c: '#284a8b' }, { w: 13, h: 54, c: '#3a6a2a' },
  null, // snow globe slot
  { w: 11, h: 52, c: '#8b5020' }, { w: 9, h: 44, c: '#6a1e6a' }, { w: 12, h: 50, c: '#1e6a6a' },
];

const MOTES = [
  { left: '41%', top: 140, dur: 7, delay: 0 }, { left: '44%', top: 200, dur: 9, delay: 2 },
  { left: '38%', top: 240, dur: 6, delay: 4 }, { left: '46%', top: 170, dur: 8, delay: 1 },
  { left: '42%', top: 310, dur: 10, delay: 3 }, { left: '49%', top: 260, dur: 7, delay: 5 },
];

const STARS = [
  { top: 8, left: 12, s: 2, dur: 2, d: 0 }, { top: 20, left: 40, s: 1.5, dur: 3, d: 0.5 },
  { top: 14, left: 70, s: 2, dur: 2.5, d: 1 }, { top: 6, left: 110, s: 1.5, dur: 3.5, d: 0.2 },
  { top: 30, left: 150, s: 2, dur: 2, d: 1.5 }, { top: 18, left: 180, s: 1.5, dur: 4, d: 0.8 },
  { top: 10, left: 210, s: 2, dur: 2.8, d: 0.3 }, { top: 38, left: 80, s: 1.5, dur: 3.2, d: 2 },
  { top: 42, left: 130, s: 2, dur: 2.4, d: 0.7 }, { top: 22, left: 240, s: 1.5, dur: 3.8, d: 1.2 },
];

export const STAT_RING_META = [
  { key: 'nourishment' as const, emoji: '🍗', label: 'Feed', color: 'hsl(25 80% 55%)' },
  { key: 'happiness' as const, emoji: '🎾', label: 'Play', color: 'hsl(45 80% 55%)' },
  { key: 'cleanliness' as const, emoji: '🛁', label: 'Bathe', color: 'hsl(195 70% 55%)' },
  { key: 'rest' as const, emoji: '💤', label: 'Rest', color: 'hsl(270 50% 60%)' },
];

/* ====== SUB-COMPONENTS ====== */

export function StatRing({ value, emoji, color, onTap, label }: {
  value: number; emoji: string; color: string; onTap: () => void; label: string;
}) {
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(100, value));
  const offset = circumference - (pct / 100) * circumference;
  const ringColor = pct < 25 ? 'hsl(0 70% 55%)' : pct < 50 ? 'hsl(45 80% 55%)' : color;
  return (
    <motion.button whileTap={{ scale: 0.9 }} onClick={onTap} className="flex flex-col items-center gap-0.5 cursor-pointer" title={label}>
      <svg width="68" height="68" viewBox="0 0 68 68">
        <circle cx="34" cy="34" r={radius} fill="none" stroke="hsl(220 15% 15%)" strokeWidth="5" />
        <circle cx="34" cy="34" r={radius} fill="none" stroke={ringColor} strokeWidth="5" strokeLinecap="round"
          strokeDasharray={circumference} strokeDashoffset={offset} transform="rotate(-90 34 34)"
          style={{ transition: 'stroke-dashoffset 0.8s ease, stroke 0.3s', filter: `drop-shadow(0 0 3px ${ringColor})` }} />
        <text x="34" y="38" textAnchor="middle" fontSize="20">{emoji}</text>
      </svg>
      <span className="text-[9px] font-display tracking-wider text-muted-foreground/70">{Math.round(pct)}%</span>
    </motion.button>
  );
}

function ItemAnimation({ type, species }: { type: string; species: string }) {
  const speciesCfg = SPECIES[species] || SPECIES.dog;

  if (type === 'food') {
    const foodEmoji = speciesCfg.foodEmoji || '🍗';
    return (
      <div className="absolute inset-0 z-20 pointer-events-none overflow-hidden">
        {/* Bowl slides in from left → center */}
        <motion.div
          className="absolute text-4xl"
          style={{ bottom: '30%', left: '50%', marginLeft: -20 }}
          initial={{ x: -200, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 200, opacity: 0 }}
          transition={{ duration: 0.4 }}
        >
          🥣
        </motion.div>
        {/* Three food items eaten one by one */}
        {[0, 1, 2].map(i => (
          <motion.div
            key={i}
            className="absolute text-2xl"
            style={{ bottom: `${36 + i * 4}%`, left: `${42 + i * 8}%` }}
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: [0, 1, 1, 0], scale: [0.5, 1, 1, 0.3] }}
            transition={{ duration: 2.4, times: [0, 0.15, 0.3 + i * 0.2, 0.4 + i * 0.2], ease: 'easeInOut' }}
          >
            {foodEmoji}
          </motion.div>
        ))}
      </div>
    );
  }

  if (type === 'bath') {
    return (
      <div className="absolute inset-0 z-20 pointer-events-none overflow-hidden">
        {/* Oversized bathtub slides in from left → center, stays, slides out right */}
        <motion.div
          className="absolute text-6xl"
          style={{ bottom: '28%', left: '50%', marginLeft: -30 }}
          initial={{ x: -250 }}
          animate={{ x: [- 250, 0, 0, 250] }}
          transition={{ duration: 10, times: [0, 0.05, 0.92, 1], ease: 'easeInOut' }}
        >
          🛁
        </motion.div>
        {/* Bubbles clustered around the tub */}
        {[0, 1, 2, 3, 4, 5, 6].map(i => (
          <motion.div
            key={i}
            className="absolute text-lg"
            style={{ bottom: `${34 + (i % 3) * 4}%`, left: `${40 + i * 4}%` }}
            initial={{ y: 0, opacity: 0 }}
            animate={{ y: [-5, -40 - i * 12], opacity: [0, 0.9, 0] }}
            transition={{ duration: 2.5, delay: 0.5 + i * 0.8, repeat: 3, ease: 'easeOut' }}
          >
            🫧
          </motion.div>
        ))}
      </div>
    );
  }

  if (type === 'sleep') {
    return (
      <>
        {['Z', 'z', 'Z'].map((z, i) => (
          <motion.span
            key={i}
            className="absolute font-display text-muted-foreground/60 z-20"
            style={{ top: `${25 - i * 4}%`, left: `${54 + i * 3}%`, fontSize: `${14 + i * 4}px` }}
            initial={{ opacity: 0, y: 0 }}
            animate={{ opacity: [0, 0.8, 0], y: -20 }}
            transition={{ duration: 2, delay: i * 0.5, repeat: Infinity }}
          >
            {z}
          </motion.span>
        ))}
      </>
    );
  }

  if (type === 'play') {
    return (
      <div className="absolute inset-0 z-20 pointer-events-none overflow-hidden">
        <motion.div
          className="absolute text-2xl"
          style={{ bottom: '34%' }}
          initial={{ left: '50%', bottom: '80%' }}
          animate={{
            left: ['50%', '50%', '65%', '75%', '85%', '100%'],
            bottom: ['80%', '34%', '50%', '34%', '45%', '34%'],
          }}
          transition={{
            duration: 2.5,
            times: [0, 0.2, 0.4, 0.55, 0.7, 1],
            ease: 'easeIn',
          }}
        >
          🎾
        </motion.div>
      </div>
    );
  }

  return null;
}

function DormantView({ pet }: { pet: HomePetState }) {
  return (
    <div className="absolute left-1/2 -translate-x-1/2" style={{ top: '35%' }}>
      <motion.div className="relative flex items-center justify-center" style={{ width: 120, height: 120 }}>
        <motion.span className="text-6xl" style={{ filter: 'grayscale(0.8) brightness(0.6)' }} animate={{ scale: [1,1.02,1] }} transition={{ duration:4, repeat:Infinity, ease:'easeInOut' }}>{pet.emoji}</motion.span>
        <motion.span className="absolute -top-3 right-0 text-sm text-muted-foreground/40" animate={{ opacity:[0.3,0.6,0.3] }} transition={{ duration:3, repeat:Infinity }}>💤</motion.span>
      </motion.div>
      <p className="text-center text-[10px] text-muted-foreground/50 font-display tracking-widest mt-2">DORMANT — Play 3 games to awaken</p>
    </div>
  );
}

function HibernationView({ pet, onWake }: { pet: HomePetState; onWake: () => void }) {
  return (
    <div className="absolute left-1/2 -translate-x-1/2" style={{ top: '30%' }}>
      <motion.div className="relative flex items-center justify-center" style={{ width: 140, height: 140 }}>
        <motion.div className="text-7xl" animate={{ scale:[1,1.03,1], rotate:[0,1,-1,0] }} transition={{ duration:6, repeat:Infinity }}>🥚</motion.div>
        <motion.span className="absolute bottom-0 text-xs text-muted-foreground/50" animate={{ opacity:[0.3,0.7,0.3] }} transition={{ duration:2, repeat:Infinity }}>✨</motion.span>
      </motion.div>
      <p className="text-center text-[10px] text-muted-foreground/50 font-display tracking-widest mt-2">HIBERNATING</p>
      <motion.button className="mt-3 mx-auto block px-4 py-1.5 rounded-full text-[10px] font-display tracking-widest bg-primary/10 text-primary border border-primary/20" whileTap={{ scale: 0.95 }} onClick={onWake}>WAKE UP</motion.button>
    </div>
  );
}

function mulColor(hex: string, mul: number): string {
  if (mul >= 0.95) return hex;
  const m = hex.match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return hex;
  const r = Math.round(parseInt(m[1],16) * mul);
  const g = Math.round(parseInt(m[2],16) * mul);
  const b = Math.round(parseInt(m[3],16) * mul);
  return `#${r.toString(16).padStart(2,'0')}${g.toString(16).padStart(2,'0')}${b.toString(16).padStart(2,'0')}`;
}

/* ====== MAIN COMPONENT ====== */
export default function PetRoom({ pet, activeItemAnim, onStatTap }: PetRoomProps) {
  const timeOfDay = useMemo(() => getTimeOfDay(), []);
  const p = PALETTES[timeOfDay];

  const isHibernating = !!pet.hibernationStart;
  const isDormant = pet.stage === 'dormant';
  const showStats = !isDormant && !isHibernating;
  const avgStat = (pet.nourishmentValue + pet.happinessValue + pet.cleanlinessValue + pet.restValue) / 4;
  const healthFilter = avgStat < 30 ? 'brightness(0.85) saturate(0.7)' : avgStat < 60 ? 'brightness(0.95)' : '';
  const isNight = timeOfDay === 'night';
  const isEvening = timeOfDay === 'evening';
  const showTrees = !isNight && !isEvening;

  // ====== IDLE ROUTINE SYSTEM ======
  const [idleRoutine, setIdleRoutine] = useState<IdleRoutine | null>(null);
  const canIdle = !isDormant && !isHibernating && !activeItemAnim;

  useEffect(() => {
    if (!canIdle) { setIdleRoutine(null); return; }
    // Start first routine after 5s gap
    const startTimeout = setTimeout(() => {
      setIdleRoutine(pickIdleRoutine(timeOfDay));
    }, 5000);

    const interval = setInterval(() => {
      // 5s gap then new routine
      setIdleRoutine(null);
      setTimeout(() => {
        setIdleRoutine(pickIdleRoutine(timeOfDay));
      }, 5000);
    }, 20000); // 15s routine + 5s gap

    return () => { clearTimeout(startTimeout); clearInterval(interval); };
  }, [canIdle, timeOfDay]);

  return (
    <motion.div className="relative w-full max-w-md mx-auto overflow-hidden select-none" style={{ filter: healthFilter }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.5 }}>
      {/* Wrapper that preserves the 700×640 design ratio */}
      <div className="relative w-full" style={{ paddingBottom: `${(640/700)*100}%` }}>
        <div className="absolute inset-0 overflow-hidden rounded-xl" style={{ background: p.scene }}>

          {/* WALL */}
          <div className="absolute inset-0" style={{ background: p.wall }} />
          <div className="absolute inset-0" style={{ background: p.wallGlow }} />

          {/* Sunset wash */}
          {isEvening && <div className="absolute inset-0 pointer-events-none z-[2]" style={{ background: 'radial-gradient(ellipse 80% 50% at 50% 0%,rgba(255,120,40,0.18) 0%,transparent 65%)' }} />}

          {/* Night candle glow orbs */}
          {isNight && <>
            <div className="absolute pointer-events-none" style={{ right: -10, bottom: 160, width: 280, height: 280, borderRadius: '50%', background: 'radial-gradient(circle,rgba(255,160,40,0.22) 0%,rgba(255,100,20,0.08) 50%,transparent 70%)', animation: 'pr-candleglow 1.8s ease-in-out infinite' }} />
            <div className="absolute pointer-events-none" style={{ right: 20, bottom: 140, width: 160, height: 160, borderRadius: '50%', background: 'radial-gradient(circle,rgba(255,160,40,0.15) 0%,transparent 70%)', animation: 'pr-candleglow 1.8s ease-in-out infinite' }} />
          </>}

          {/* LIGHT BEAM */}
          <div className="absolute pointer-events-none z-[1]" style={{ top: 50, left: '50%', transform: 'translateX(-20px)', width: 400, height: 580, background: p.lightBeam.bg, clipPath: p.lightBeam.clip }} />
          {p.lightBeam.extra && <div className="absolute pointer-events-none z-[1]" style={{ top: 50, left: '50%', transform: 'translateX(10px)', width: 300, height: 590, background: p.lightBeam.extra.bg, clipPath: p.lightBeam.extra.clip }} />}

          {/* DUST MOTES */}
          {MOTES.map((m, i) => <div key={i} className="absolute rounded-full" style={{ width: 3, height: 3, left: m.left, top: m.top, background: p.moteColor, animation: `pr-mote ${m.dur}s ease-out infinite ${m.delay}s` }} />)}

          {/* STRING LIGHTS */}
          <svg className="absolute z-[12]" style={{ top: 16, left: 0, width: '100%', height: 36 }} viewBox="0 0 700 36" preserveAspectRatio="none">
            <path d="M-10 10 Q100 24 200 12 Q300 0 400 14 Q500 26 600 12 Q680 2 710 10" fill="none" stroke={p.stringWire} strokeWidth="1.5" />
            {isNight && BULBS.map((b, i) => <ellipse key={`cg${i}`} cx={b.cx} cy={4} rx={22} ry={8} fill={b.color} opacity={0.07} />)}
            {BULBS.map((b, i) => (
              <g key={i}>
                {(isEvening || isNight) && <rect x={b.cx - 6} y={b.cy - 4} width={12} height={16} rx={3} fill={isNight ? '#2a1408' : '#3a2010'} />}
                <ellipse cx={b.cx} cy={b.cy} rx={isEvening || isNight ? 5 : 4} ry={isEvening || isNight ? 6 : 5} fill={b.color} style={{ animation: `${p.bulbAnim} ${b.delay}s` }} />
                <circle cx={b.cx} cy={b.cy} r={p.bulbGlowR} fill={b.color} opacity={isNight ? 0.16 : 0.08} />
              </g>
            ))}
          </svg>

          {/* NEON SIGN */}
          <div className="absolute z-[14]" style={{
            top: 36, right: 46, fontSize: 11, letterSpacing: 3, color: '#ff6eb0',
            border: '1px solid rgba(255,110,176,0.6)', padding: '5px 12px', borderRadius: 3,
            fontFamily: 'monospace', opacity: p.neonOpacity,
            animation: 'pr-neonflicker 8s ease-in-out infinite', textShadow: p.neonGlow,
          }}>GAME ZONE</div>
          {isNight && <div className="absolute pointer-events-none z-[3]" style={{ top: 20, right: 30, width: 140, height: 80, borderRadius: '50%', background: 'rgba(255,30,120,0.04)', animation: 'pr-neonflicker 7s ease-in-out infinite' }} />}

          {/* ====== WINDOW ====== */}
          <div className="absolute z-[2]" style={{ top: 34, left: '50%', transform: 'translateX(-50%)', width: 300, height: 260 }}>
            {/* Outer frame */}
            <div className="absolute" style={{ inset: -10, background: p.frameColor, borderRadius: 6, boxShadow: `inset 0 0 0 3px ${mulColor(p.frameColor, 0.7)}, 4px 4px 0 ${mulColor(p.frameColor, 0.5)}` }} />
            {/* Glass */}
            <div className="absolute overflow-hidden" style={{ inset: 5, borderRadius: 2 }}>
              {/* Sky layers */}
              {p.skyLayers.map((s, i) => {
                if (i === 0) return <div key={i} className="absolute inset-0" style={{ background: s }} />;
                const heights = timeOfDay === 'evening' ? [35, 30, 25, 20, 12] : [55, 50];
                const tops = timeOfDay === 'evening' ? [0, 25, 45, 60, 68] : [0, 50];
                const idx = i - 1;
                return <div key={i} className="absolute left-0 right-0" style={{ top: `${tops[idx] || 0}%`, height: `${heights[idx] || 50}%`, background: s }} />;
              })}

              {/* Sun / Moon / Sunset */}
              {p.celestial === 'sun' && (
                <div className="absolute" style={{ top: 14, right: 28, animation: 'pr-sunglow 5s ease-in-out infinite' }}>
                  <div className="absolute" style={{ top: -14, left: -14, width: 68, height: 68, background: 'rgba(255,240,100,0.2)', borderRadius: '50%' }} />
                  <div style={{ width: 40, height: 40, background: '#fff9a0', borderRadius: '50%', position: 'relative' }}>
                    <div className="absolute" style={{ top: 8, left: 8, width: 24, height: 24, background: '#fffce0', borderRadius: '50%' }} />
                  </div>
                </div>
              )}
              {p.celestial === 'sunset' && (
                <div className="absolute" style={{ bottom: '29%', left: '50%', transform: 'translateX(-50%)' }}>
                  <div className="absolute" style={{ top: -20, left: -20, width: 76, height: 76, borderRadius: '50%', background: 'rgba(255,210,60,0.18)', animation: 'pr-sunglow 4s ease-in-out infinite' }} />
                  <div className="absolute" style={{ top: -10, left: -10, width: 56, height: 56, borderRadius: '50%', background: 'rgba(255,180,40,0.25)' }} />
                  <div style={{ width: 36, height: 36, background: '#ffe060', borderRadius: '50%', position: 'relative' }}>
                    <div className="absolute" style={{ top: 6, left: 6, width: 20, height: 20, background: '#fff4a0', borderRadius: '50%' }} />
                  </div>
                </div>
              )}
              {p.celestial === 'moon' && (
                <div className="absolute" style={{ top: 12, right: 24, animation: 'pr-moonpulse 6s ease-in-out infinite' }}>
                  <div className="absolute" style={{ top: -10, left: -10, width: 50, height: 50, borderRadius: '50%', background: 'rgba(200,220,255,0.08)' }} />
                  <div className="absolute" style={{ top: -5, left: -5, width: 40, height: 40, borderRadius: '50%', background: 'rgba(200,220,255,0.1)' }} />
                  <div style={{ width: 30, height: 30, background: '#e8eeff', borderRadius: '50%', position: 'relative' }}>
                    <div className="absolute" style={{ top: 5, left: 5, width: 18, height: 18, background: '#f4f6ff', borderRadius: '50%' }} />
                    <div className="absolute" style={{ top: 8, right: 5, width: 5, height: 5, background: 'rgba(180,190,220,0.6)', borderRadius: '50%' }} />
                    <div className="absolute" style={{ bottom: 6, left: 6, width: 3, height: 3, background: 'rgba(180,190,220,0.4)', borderRadius: '50%' }} />
                  </div>
                </div>
              )}

              {/* Stars (night only) */}
              {isNight && STARS.map((s, i) => <div key={i} className="absolute rounded-full" style={{ top: s.top, left: s.left, width: s.s, height: s.s, background: i % 3 === 0 ? '#d0d8ff' : 'white', animation: `pr-twinkle ${s.dur}s infinite ${s.d}s` }} />)}

              {/* Clouds (day/morning only) */}
              {!isNight && !isEvening && <>
                <div className="absolute" style={{ top: 28, left: 8, animation: 'pr-cloudmove 9s ease-in-out infinite alternate' }}>
                  <div className="absolute" style={{ width: 70, height: 22, bottom: 0, left: 0, background: 'rgba(255,255,255,0.92)', borderRadius: '50%' }} />
                  <div className="absolute" style={{ width: 34, height: 30, bottom: 14, left: 8, background: 'rgba(255,255,255,0.92)', borderRadius: '50%' }} />
                  <div className="absolute" style={{ width: 26, height: 24, bottom: 14, left: 32, background: 'rgba(255,255,255,0.92)', borderRadius: '50%' }} />
                </div>
                <div className="absolute" style={{ top: 48, left: 130, animation: 'pr-cloudmove 12s ease-in-out infinite alternate 2s' }}>
                  <div className="absolute" style={{ width: 48, height: 16, bottom: 0, left: 0, background: 'rgba(255,255,255,0.92)', borderRadius: '50%' }} />
                  <div className="absolute" style={{ width: 24, height: 22, bottom: 10, left: 6, background: 'rgba(255,255,255,0.92)', borderRadius: '50%' }} />
                </div>
              </>}

              {/* Horizon glow (sunset) */}
              {isEvening && <div className="absolute left-0 right-0" style={{ bottom: '30%', height: '6%', background: 'rgba(255,220,80,0.35)' }} />}
              {isNight && <div className="absolute left-0 right-0" style={{ bottom: '30%', height: '8%', background: 'rgba(160,180,255,0.08)' }} />}

              {/* CITYSCAPE */}
              <div className="absolute left-0 right-0" style={{ bottom: 0, height: '42%' }}>
                {BUILDINGS.map((b, i) => (
                  <div key={i} className="absolute" style={{ bottom: 0, left: b.left, width: b.width, height: `${b.height}%`, background: p.buildingColors[i] || p.buildingBase }}>
                    <div className="absolute top-0 left-0 right-0" style={{ height: 4, background: 'rgba(255,255,255,0.15)' }} />
                  </div>
                ))}
                {/* Windows */}
                {(isNight ? NIGHT_CITY_WINDOWS : (isEvening ? NIGHT_CITY_WINDOWS.slice(0, 7) : CITY_WINDOWS)).map((w, i) => (
                  <div key={i} className="absolute" style={{
                    left: w.left, bottom: w.bottom, width: 5, height: 4,
                    background: p.windowLitColor,
                    animation: (isNight || isEvening) ? `pr-citywin ${('dur' in w ? w.dur : 3)}s infinite ${i * 0.3}s` : undefined,
                  }} />
                ))}
                {/* Street */}
                <div className="absolute left-0 right-0" style={{ bottom: 0, height: '14%', background: p.streetColor }} />
                {(isEvening || isNight) && <div className="absolute left-0 right-0" style={{ bottom: '12%', height: '3%', background: isNight ? 'rgba(255,160,40,0.15)' : 'rgba(255,140,40,0.3)' }} />}
                {/* Street trees */}
                {showTrees && [18, 90, 178].map((x, i) => (
                  <div key={i} className="absolute" style={{ bottom: '14%', left: x }}>
                    <div style={{ width: i === 1 ? 16 : 18, height: i === 1 ? 20 : 22, background: p.treeFill || '#3a7a30', borderRadius: '50% 50% 40% 40%' }} />
                    <div style={{ width: 4, height: 8, background: '#5a3a18', borderRadius: 2, margin: '0 auto' }} />
                  </div>
                ))}
                {/* Night street lamps */}
                {isNight && [18, 88, 180].map((x, i) => <div key={i} className="absolute" style={{ bottom: '10%', left: x, width: 20, height: 8, background: 'rgba(255,180,60,0.3)', borderRadius: '50%' }} />)}
              </div>
            </div>

            {/* Window bars */}
            <div className="absolute pointer-events-none z-[5]" style={{ inset: 5 }}>
              <div className="absolute left-0 right-0" style={{ top: '50%', height: 5, background: p.barColor, transform: 'translateY(-50%)' }} />
              <div className="absolute top-0 bottom-0" style={{ left: '50%', width: 5, background: p.barColor, transform: 'translateX(-50%)' }} />
            </div>
            {/* Inner frame */}
            <div className="absolute pointer-events-none z-[6]" style={{ inset: 0, border: `5px solid ${mulColor(p.barColor, isNight ? 0.8 : 1.1)}`, borderRadius: 4 }} />
            {/* Night glass glaze */}
            {isNight && <div className="absolute pointer-events-none z-[4]" style={{ inset: 5, background: 'rgba(160,180,255,0.03)', borderRadius: 2 }} />}

            {/* Curtain rod */}
            <div className="absolute z-[7]" style={{ top: -16, left: -58, right: -58, height: 7, background: p.curtainRod, borderRadius: 4 }}>
              <div className="absolute" style={{ top: -4, left: -6, width: 14, height: 14, background: mulColor(p.barColor, 0.6), borderRadius: '50%' }} />
              <div className="absolute" style={{ top: -4, right: -6, width: 14, height: 14, background: mulColor(p.barColor, 0.6), borderRadius: '50%' }} />
            </div>
            {/* Curtains */}
            {['left', 'right'].map(side => (
              <div key={side} className="absolute z-[6]" style={{
                top: -12, [side === 'left' ? 'left' : 'right']: -54, width: 52, height: 288,
                background: side === 'left' ? p.curtain.base : p.curtain.base.replace('90deg', '270deg'),
                borderRadius: 4, animation: `pr-curtainwave ${isNight ? 8 : 7}s ease-in-out infinite ${side === 'right' ? (isNight ? '1.5s' : '1.2s') : '0s'}`,
                transformOrigin: 'top center',
              }}>
                <div className="absolute top-0 bottom-0" style={{ [side === 'left' ? 'left' : 'right']: 8, width: 3, background: p.curtain.highlight, borderRadius: 2 }} />
                <div className="absolute top-0 bottom-0" style={{ [side === 'left' ? 'left' : 'right']: 20, width: 2, background: 'rgba(0,0,0,0.08)', borderRadius: 2 }} />
              </div>
            ))}
          </div>

          {/* SILL */}
          <div className="absolute z-[8]" style={{ top: 300, left: '50%', transform: 'translateX(-50%)', width: 340, height: 16, background: p.sillColor, borderRadius: 3, boxShadow: `0 4px 0 ${mulColor(p.sillColor, 0.6)}` }}>
            {/* Succulent */}
            <div className="absolute" style={{ bottom: 16, right: 16 }}>
              <div style={{ width: 22, height: 16, background: p.sillSucculentPot, borderRadius: '0 0 5px 5px' }} />
              <div className="absolute" style={{ bottom: 12, left: 1, width: 10, height: 14, background: p.sillLeaf1, borderRadius: '50% 50% 30% 30%', transform: 'rotate(-20deg)', animation: 'pr-sway 4s ease-in-out infinite' }} />
              <div className="absolute" style={{ bottom: 14, left: 8, width: 12, height: 16, background: p.sillLeaf2, borderRadius: '50% 50% 30% 30%', animation: 'pr-sway 4s ease-in-out infinite 0.5s' }} />
            </div>
            {/* Crystal */}
            <div className="absolute" style={{ bottom: 16, left: 20, width: 14, height: 20, background: p.crystalColor, clipPath: 'polygon(50% 0%,100% 40%,80% 100%,20% 100%,0% 40%)' }} />
            {/* Zen garden */}
            <div className="absolute" style={{ bottom: 16, left: '50%', transform: 'translateX(-50%)' }}>
              <div style={{ width: 44, height: 16, background: p.zenSand, borderRadius: 3, position: 'relative' }}>
                {[4, 7, 10].map(t => <div key={t} className="absolute" style={{ top: t, left: 4, right: 4, height: 1, background: `rgba(0,0,0,${0.2 - t * 0.01})` }} />)}
                <div className="absolute" style={{ top: 2, left: '50%', transform: 'translateX(-50%)', width: 8, height: 8, background: p.zenStone, borderRadius: '50%' }} />
              </div>
            </div>
          </div>

          {/* ====== BOOKSHELF LEFT ====== */}
          <div className="absolute" style={{ left: 18, top: 60, width: 148 }}>
            <div className="absolute" style={{ inset: 0, background: p.shelfBg, borderRadius: 4, border: `3px solid ${p.shelfBorder}` }} />
            {/* Top shelf: books */}
            <div style={{ padding: '0 6px', position: 'relative', zIndex: 2 }}>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, padding: '2px 4px', height: 78 }}>
                {BOOKS_TOP.map((b, i) => <div key={i} style={{ width: b.w, height: b.h, background: mulColor(b.c, p.bookMul), borderRadius: '2px 2px 0 0', flexShrink: 0 }} />)}
                {/* Cactus */}
                <div style={{ position: 'relative', marginLeft: 4, flexShrink: 0, width: 16, height: 40 }}>
                  <div className="absolute" style={{ bottom: 0, left: 0, width: 16, height: 12, background: mulColor('#7a4a20', p.bookMul), borderRadius: '0 0 4px 4px' }} />
                  <div className="absolute" style={{ bottom: 12, left: 3, width: 10, height: 28, background: mulColor('#3a6a20', p.bookMul), borderRadius: '4px 4px 2px 2px' }} />
                  <div className="absolute" style={{ bottom: 24, left: -4, width: 6, height: 14, background: mulColor('#3a6a20', p.bookMul), borderRadius: 3, transform: 'rotate(-25deg)', transformOrigin: 'bottom right' }} />
                  <div className="absolute" style={{ bottom: 22, right: -3, width: 6, height: 14, background: mulColor('#3a6a20', p.bookMul), borderRadius: 3, transform: 'rotate(25deg)', transformOrigin: 'bottom left' }} />
                </div>
              </div>
            </div>
            <div style={{ width: '100%', height: 9, background: p.shelfPlank, borderRadius: 2, boxShadow: '0 4px 0 rgba(0,0,0,0.4)', position: 'relative', zIndex: 3 }} />

            {/* Middle shelf: collectibles */}
            <div style={{ padding: '0 8px', display: 'flex', alignItems: 'flex-end', gap: 6, height: 64, marginTop: 4, position: 'relative', zIndex: 2 }}>
              {/* Arcade cabinet */}
              <div style={{ width: 34, height: 54, background: mulColor('#1a2a5a', p.bookMul), borderRadius: '4px 4px 2px 2px', position: 'relative', flexShrink: 0 }}>
                <div className="absolute" style={{ top: 4, left: 3, right: 3, height: 22, background: mulColor('#2a4aae', p.bookMul), borderRadius: 2 }} />
                <div className="absolute" style={{ top: 6, left: 5, right: 5, height: 18, background: mulColor('#1a1a3a', p.bookMul), borderRadius: 1 }}>
                  <div className="absolute" style={{ inset: 2, background: p.arcadeScreen, borderRadius: 1, opacity: isNight ? 0.9 : 0.8, animation: p.arcadeGlow ? 'pr-screenflicker 4s ease-in-out infinite' : undefined, boxShadow: p.arcadeGlow ? '0 0 8px rgba(0,200,255,0.5)' : undefined }} />
                </div>
                {p.arcadeGlow && <div className="absolute" style={{ top: 6, left: -6, width: 46, height: 20, borderRadius: '50%', background: 'rgba(0,180,255,0.06)' }} />}
                <div className="absolute" style={{ top: 30, left: 6, width: 8, height: 8, background: mulColor('#e03030', p.bookMul), borderRadius: '50%' }} />
              </div>
              {/* Trophy */}
              <div style={{ flexShrink: 0, position: 'relative', width: 24, height: 46 }}>
                <div className="absolute" style={{ bottom: 0, width: 24, height: 6, background: p.trophyBase, borderRadius: 2 }} />
                <div className="absolute" style={{ bottom: 6, left: 7, width: 10, height: 10, background: mulColor(p.trophyBase, 1.2), borderRadius: 2 }} />
                <div className="absolute" style={{ bottom: 14, left: 2, width: 20, height: 24, background: p.trophyCup, borderRadius: '10px 10px 4px 4px' }}>
                  <div className="absolute" style={{ top: 4, left: '50%', transform: 'translateX(-50%)', width: 10, height: 10, background: mulColor(p.trophyCup, 1.2), borderRadius: '50%' }} />
                </div>
                <div className="absolute" style={{ bottom: 18, left: -4, width: 6, height: 14, border: `3px solid ${mulColor(p.trophyCup, 0.9)}`, borderRight: 'none', borderRadius: '6px 0 0 6px' }} />
                <div className="absolute" style={{ bottom: 18, right: -4, width: 6, height: 14, border: `3px solid ${mulColor(p.trophyCup, 0.9)}`, borderLeft: 'none', borderRadius: '0 6px 6px 0' }} />
              </div>
              {/* Potion */}
              <div style={{ flexShrink: 0, position: 'relative', width: 20, height: 50 }}>
                <div className="absolute" style={{ bottom: 0, left: 2, width: 16, height: 36, background: p.potionBase, borderRadius: '4px 4px 8px 8px' }}>
                  <div className="absolute" style={{ top: 8, left: 3, right: 3, height: 16, background: mulColor(p.potionBase, 1.3), borderRadius: 3, opacity: 0.7 }} />
                </div>
                <div className="absolute" style={{ bottom: 34, left: 5, width: 10, height: 8, background: mulColor(p.potionBase, 0.85), borderRadius: '2px 2px 0 0' }} />
                <div className="absolute" style={{ bottom: 40, left: 7, width: 6, height: 6, background: mulColor(p.potionBase, 1.2), borderRadius: '2px 2px 0 0' }} />
              </div>
              {/* Diamond */}
              <div style={{ flexShrink: 0, width: 26, height: 26, background: p.diamondGrad, clipPath: 'polygon(50% 0%,100% 35%,80% 100%,20% 100%,0% 35%)', animation: 'pr-float 3s ease-in-out infinite' }} />
            </div>
            <div style={{ width: '100%', height: 9, background: p.shelfPlank, borderRadius: 2, boxShadow: '0 4px 0 rgba(0,0,0,0.5)', position: 'relative', zIndex: 3 }} />

            {/* Bottom shelf: books + snow globe */}
            <div style={{ padding: '0 6px', display: 'flex', alignItems: 'flex-end', gap: 2, height: 60, marginTop: 4, position: 'relative', zIndex: 2 }}>
              {BOOKS_BOTTOM.map((b, i) => {
                if (!b) return (
                  <div key={i} style={{ position: 'relative', margin: '0 4px', flexShrink: 0 }}>
                    <div style={{ width: 30, height: 10, background: mulColor('#5a3a18', p.bookMul), borderRadius: '2px 2px 6px 6px' }} />
                    <div className="absolute" style={{ bottom: 8, left: '50%', transform: 'translateX(-50%)', width: 34, height: 34, background: p.snowGlobeBg, borderRadius: '50%', border: '2px solid rgba(200,230,255,0.4)' }}>
                      <div className="absolute" style={{ bottom: 4, left: '50%', transform: 'translateX(-50%)', width: 16, height: 12, background: p.snowGlobeHouse, borderRadius: '3px 3px 2px 2px' }} />
                      <div className="absolute" style={{ bottom: 14, left: '50%', transform: 'translateX(-50%)', width: 10, height: 10, background: mulColor('#3a6a2a', p.bookMul), borderRadius: '50% 50% 30% 30%' }} />
                    </div>
                  </div>
                );
                return <div key={i} style={{ width: b.w, height: b.h, background: mulColor(b.c, p.bookMul), borderRadius: '2px 2px 0 0', flexShrink: 0 }} />;
              })}
            </div>
            <div style={{ width: '100%', height: 9, background: p.shelfPlank, borderRadius: 2, boxShadow: '0 4px 0 rgba(0,0,0,0.5)', position: 'relative', zIndex: 3 }} />
          </div>

          {/* ====== RIGHT SHELF ====== */}
          <div className="absolute" style={{ right: 18, top: 60, width: 120 }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, padding: '0 4px', height: 58 }}>
              {/* Ghost */}
              <div style={{ position: 'relative', flexShrink: 0, width: 26, height: 44 }}>
                <div className="absolute" style={{ top: 0, width: 26, height: 26, background: p.ghostColor, borderRadius: '50% 50% 0 0' }} />
                <div className="absolute" style={{ top: 20, left: 0, right: 0, height: 24, background: p.ghostColor, clipPath: 'polygon(0 0,100% 0,100% 60%,83% 100%,66% 60%,50% 100%,33% 60%,17% 100%,0 60%)' }} />
                <div className="absolute" style={{ top: 8, left: 6, width: 5, height: 5, background: isNight ? '#080810' : '#1a1a3a', borderRadius: '50%' }} />
                <div className="absolute" style={{ top: 8, right: 6, width: 5, height: 5, background: isNight ? '#080810' : '#1a1a3a', borderRadius: '50%' }} />
              </div>
              {/* Star */}
              <div style={{ width: 22, height: 22, background: p.starColor, clipPath: 'polygon(50% 0%,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)', animation: 'pr-float 3s ease-in-out infinite', flexShrink: 0 }} />
              {/* Scroll */}
              <div style={{ flexShrink: 0, position: 'relative', width: 20, height: 42 }}>
                <div className="absolute" style={{ bottom: 6, width: 20, height: 36, background: p.scrollColor, borderRadius: 3 }}>
                  {[6, 10, 14].map(t => <div key={t} className="absolute" style={{ top: t, left: 3, right: 3, height: 1.5, background: 'rgba(0,0,0,0.2)' }} />)}
                </div>
                <div className="absolute" style={{ top: 0, left: 0, right: 0, height: 8, background: p.scrollRod, borderRadius: 4 }} />
                <div className="absolute" style={{ bottom: 0, left: 0, right: 0, height: 8, background: p.scrollRod, borderRadius: 4 }} />
              </div>
            </div>
            <div style={{ width: '100%', height: 8, background: p.shelfPlank, borderRadius: 2, boxShadow: '0 3px 0 rgba(0,0,0,0.4)' }} />

            {/* Mountain print */}
            <div style={{ marginTop: 18, width: 110, height: 90, border: `4px solid ${p.printFrame}`, borderRadius: 4, overflow: 'hidden', position: 'relative' }}>
              <div className="absolute" style={{ inset: 0, background: p.printBg }} />
              <div className="absolute left-0 right-0" style={{ top: 0, height: isNight ? '65%' : isEvening ? '60%' : '50%', background: p.printSkyGrad }} />
              <div className="absolute" style={{ top: 8, right: isNight ? 10 : 12, width: isNight ? 18 : 18, height: isNight ? 18 : 18, background: p.printMoon, borderRadius: '50%', opacity: isNight ? 0.9 : 1 }} />
              {isNight && STARS.slice(0, 3).map((s, i) => <div key={i} className="absolute" style={{ top: 10 + i * 4, left: 10 + i * 20, width: 1.5, height: 1.5, background: 'white', borderRadius: '50%' }} />)}
              <div className="absolute left-0 right-0" style={{ bottom: 0, height: '55%', background: p.printMtnBack, clipPath: 'polygon(0 100%,0 40%,25% 0,50% 30%,75% 5%,100% 35%,100% 100%)' }} />
              <div className="absolute left-0 right-0" style={{ bottom: 0, height: '40%', background: p.printMtnFront, clipPath: 'polygon(0 100%,0 50%,30% 10%,60% 40%,100% 15%,100% 100%)' }} />
              <div className="absolute pointer-events-none" style={{ inset: 4, border: `1px solid rgba(100,120,140,${isNight ? 0.15 : 0.3})`, borderRadius: 1 }} />
            </div>
          </div>

          {/* ====== FLOOR ====== */}
          <div className="absolute left-0 right-0" style={{ bottom: 0, height: 200, background: p.floor }}>
            <div className="absolute" style={{ inset: 0, background: p.floorGlow }} />
            <div className="absolute" style={{ inset: 0, background: `repeating-linear-gradient(90deg,transparent 0px,transparent 119px,rgba(0,0,0,${p.floorLineAlpha}) 119px,rgba(0,0,0,${p.floorLineAlpha}) 121px)` }} />
            {/* Floor light reflection */}
            {!isNight && <div className="absolute" style={{ top: 0, left: '28%', width: 280, height: '100%', background: isEvening ? 'rgba(255,120,30,0.12)' : 'rgba(255,210,100,0.07)', clipPath: 'polygon(50px 0,180px 0,320px 100%,-40px 100%)' }} />}
            {isNight && <div className="absolute" style={{ top: 0, left: '24%', width: 320, height: '100%', background: 'rgba(140,160,255,0.06)', clipPath: 'polygon(50px 0,190px 0,340px 100%,-50px 100%)' }} />}
          </div>

          {/* ====== RUG ====== */}
          <div className="absolute" style={{ bottom: 196, left: '50%', transform: 'translateX(-50%)', width: 440, height: 100 }}>
            <div className="absolute" style={{ inset: 0, background: p.rugOuter, borderRadius: '50%' }} />
            <div className="absolute" style={{ top: 8, left: 24, right: 24, bottom: 8, borderRadius: '50%', border: `3px solid ${p.rugBorder}` }} />
            <div className="absolute" style={{ top: 18, left: 50, right: 50, bottom: 18, borderRadius: '50%', border: `1px solid ${p.rugInner}` }} />
            <div className="absolute" style={{ top: 34, left: '50%', transform: 'translateX(-50%)', width: 80, height: 32, background: p.rugCenter, borderRadius: '50%' }} />
          </div>

          {/* ====== ARMCHAIR ====== */}
          <div className="absolute" style={{ bottom: 196, left: '50%', transform: 'translateX(-180px)' }}>
            <div style={{ width: 150 }}>
              {/* Chair back */}
              <div style={{ width: 134, height: 92, margin: '0 auto', background: p.chairOuter, borderRadius: '14px 14px 0 0', position: 'relative' }}>
                <div className="absolute" style={{ inset: '7px 9px 0', background: p.chairInner, borderRadius: '10px 10px 0 0' }} />
                {/* Tufting */}
                {[[18, 28], [18, -28], [44, 40], [44, -40]].map(([t, l], i) => (
                  <div key={i} className="absolute" style={{ top: t, [l > 0 ? 'left' : 'right']: Math.abs(l), width: 7, height: 7, background: mulColor(p.chairOuter, 0.7), borderRadius: '50%' }} />
                ))}
                {/* Throw blanket */}
                <div className="absolute" style={{ top: 20, right: -14, width: 26, height: 70, background: p.blanketColors[0], borderRadius: 6, transform: 'rotate(4deg)', opacity: 0.9 }} />
                <div className="absolute" style={{ top: 20, right: -12, width: 22, height: 66, background: p.blanketColors[1], borderRadius: 6, transform: 'rotate(4deg)' }} />
                <div className="absolute" style={{ top: 20, right: -8, width: 18, height: 30, background: p.blanketColors[2], borderRadius: 6, transform: 'rotate(2deg)' }} />
              </div>
              {/* Seat */}
              <div style={{ position: 'relative', width: 158, marginLeft: -12 }}>
                <div style={{ height: 34, background: p.chairOuter, borderRadius: '0 0 8px 8px' }}>
                  <div style={{ margin: '4px 10px', height: 22, background: p.chairInner, borderRadius: 4 }} />
                </div>
                {/* Arms */}
                <div className="absolute" style={{ top: -28, left: 0, width: 16, height: 64, background: mulColor(p.chairOuter, 0.85), borderRadius: 8 }} />
                <div className="absolute" style={{ top: -28, right: 0, width: 16, height: 64, background: mulColor(p.chairOuter, 0.85), borderRadius: 8 }} />
                {/* Legs */}
                <div className="absolute" style={{ bottom: -36, left: 14, width: 9, height: 36, background: p.chairLeg, borderRadius: 3 }} />
                <div className="absolute" style={{ bottom: -36, right: 14, width: 9, height: 36, background: p.chairLeg, borderRadius: 3 }} />
              </div>
            </div>
          </div>

          {/* ====== MEDITATION CUSHION ====== */}
          <div className="absolute" style={{ bottom: 196, right: 76 }}>
            <div style={{ width: 64, height: 24, background: p.cushionTop, borderRadius: '50%', position: 'relative' }}>
              <div className="absolute" style={{ top: 3, left: 8, right: 8, height: 8, background: mulColor(p.cushionBot, 1.3), borderRadius: '50%', opacity: 0.5 }} />
              <div className="absolute" style={{ top: '50%', left: 0, right: 0, height: 5, background: p.cushionBot, transform: 'translateY(-50%)', borderRadius: 3 }} />
            </div>
            <div className="absolute" style={{ bottom: -6, left: -10, width: 84, height: 12, background: p.cushionMat, borderRadius: 4, opacity: 0.7 }} />

            {/* Book */}
            <div className="absolute" style={{ bottom: 24, right: -56, animation: p.bookOpen ? 'pr-pagefloat 5s ease-in-out infinite' : undefined }}>
              <div style={{ width: p.bookOpen ? 56 : 44, height: p.bookOpen ? 40 : 32, background: p.bookPageColor, borderRadius: 3, border: `1px solid ${p.bookBorder}`, position: 'relative', transform: p.bookOpen ? 'rotate(-8deg)' : 'rotate(-4deg)' }}>
                <div className="absolute" style={{ top: 0, bottom: 0, left: '50%', width: 1, background: p.bookBorder }} />
                {p.bookOpen && <>
                  {[5, 9, 13, 17].map(t => <div key={t} className="absolute" style={{ top: t, left: 3, width: t === 17 ? 12 : 20, height: 1.5, background: mulColor(p.bookPageColor, 0.85), borderRadius: 1 }} />)}
                  {[5, 9, 13].map(t => <div key={t} className="absolute" style={{ top: t, right: 3, width: t === 9 ? 14 : 20, height: 1.5, background: mulColor(p.bookPageColor, 0.85), borderRadius: 1 }} />)}
                  <div className="absolute" style={{ top: 20, right: 4, width: 18, height: 14, background: isEvening ? '#906848' : '#b0c8a0', borderRadius: 2, opacity: 0.7 }} />
                </>}
                <div className="absolute" style={{ top: -6, right: 8, width: 5, height: 12, background: isNight ? '#600808' : '#e03030', borderRadius: 1, clipPath: 'polygon(0 0,100% 0,100% 100%,50% 80%,0 100%)' }} />
              </div>
            </div>

            {/* Incense */}
            <div className="absolute" style={{ bottom: 24, left: -44 }}>
              <div style={{ width: 32, height: 6, background: p.incenseHolder, borderRadius: 3, position: 'relative' }}>
                <div className="absolute" style={{ top: -28, left: '50%', transform: 'translateX(-50%)', width: 2, height: 30, background: p.incenseStick, borderRadius: 1, opacity: isNight ? 0.7 : 1 }} />
                <div className="absolute" style={{ bottom: 34, left: '50%', transform: 'translateX(-50%)', width: 1, height: isNight ? 18 : 16, background: p.incenseSmokeColor, borderRadius: 1, animation: `${isNight ? 'pr-incensesmoke' : 'pr-steam'} ${isNight ? 4 : 3}s ease-out infinite` }} />
                <div className="absolute" style={{ bottom: 34, left: 'calc(50% + 3px)', width: 1, height: isNight ? 14 : 12, background: p.incenseSmokeColor.replace(/[\d.]+\)$/, m => `${parseFloat(m) * 0.7})`), borderRadius: 1, animation: `${isNight ? 'pr-incensesmoke' : 'pr-steam'} ${isNight ? 4 : 3}s ease-out infinite ${isNight ? 1.3 : 1}s` }} />
                {isNight && <div className="absolute" style={{ top: -30, left: '50%', transform: 'translateX(-50%)', width: 4, height: 4, background: 'rgba(255,100,20,0.6)', borderRadius: '50%' }} />}
              </div>
            </div>
          </div>

          {/* ====== SIDE TABLE ====== */}
          <div className="absolute" style={{ bottom: 196, right: 36, width: 76 }}>
            <div style={{ position: 'relative' }}>
              <div style={{ height: 11, background: p.tableTop, borderRadius: 6, boxShadow: `0 3px 0 ${p.tableLeg}` }} />
              <div className="absolute" style={{ bottom: -46, left: 10, width: 8, height: 46, background: p.tableLeg, borderRadius: 3 }} />
              <div className="absolute" style={{ bottom: -46, right: 10, width: 8, height: 46, background: p.tableLeg, borderRadius: 3 }} />

              {/* Candle */}
              <div className="absolute" style={{ bottom: 14, left: 10, zIndex: isNight ? 5 : undefined }}>
                {isNight && <div className="absolute" style={{ top: -40, left: -40, width: 96, height: 96, borderRadius: '50%', background: 'radial-gradient(circle,rgba(255,160,40,0.28) 0%,rgba(255,100,20,0.1) 40%,transparent 70%)', animation: 'pr-candleglow 1.8s ease-in-out infinite', pointerEvents: 'none' }} />}
                <div style={{ width: 12, height: 32, background: p.candleBody, borderRadius: 2, margin: '0 auto', position: 'relative' }}>
                  {isNight && <div className="absolute" style={{ top: 4, right: -2, width: 4, height: 10, background: mulColor('#c8b880', p.bookMul), borderRadius: '0 0 3px 3px', opacity: 0.7 }} />}
                </div>
                <div style={{ width: isNight ? 14 : 12, height: isNight ? 22 : 18, background: '#f8a020', borderRadius: '50% 50% 30% 30%', margin: '0 auto', marginTop: -3, animation: `pr-flame ${isNight ? 0.65 : 0.75}s ease-in-out infinite`, transformOrigin: 'bottom center', position: 'relative' }}>
                  <div className="absolute" style={{ top: 3, left: 2, right: 2, bottom: 4, background: '#fce060', borderRadius: '50% 50% 30% 30%' }} />
                  <div className="absolute" style={{ top: 5, left: 3, right: 3, bottom: 6, background: '#fff8a0', borderRadius: '50%', opacity: isNight ? 0.8 : 0.6 }} />
                </div>
                <div className="absolute pointer-events-none" style={{ top: -8, left: -12, width: p.candleGlowSize, height: p.candleGlowSize, borderRadius: '50%', background: `rgba(255,160,32,${isNight ? 0.15 : 0.1})` }} />
                <div style={{ width: 22, height: 4, background: p.candlePlate, borderRadius: '50%', marginLeft: -5 }} />
              </div>

              {/* Tea */}
              <div className="absolute" style={{ bottom: 14, right: 8 }}>
                <div style={{ width: 26, height: 22, background: p.teaCup, borderRadius: '4px 4px 6px 6px', position: 'relative', border: `1px solid ${p.teaBorder}` }}>
                  <div className="absolute" style={{ right: -8, top: 4, width: 9, height: 12, border: `2px solid ${mulColor(p.teaBorder, 0.85)}`, borderLeft: 'none', borderRadius: '0 7px 7px 0' }} />
                  <div className="absolute" style={{ top: 4, left: 2, right: 2, height: 7, background: p.teaSurface, borderRadius: 2 }} />
                  {!isNight && <div className="absolute" style={{ top: 4, left: 3, width: 8, height: 2, background: 'rgba(255,255,255,0.15)', borderRadius: 1 }} />}
                </div>
                <div style={{ width: 32, height: 5, background: p.teaSaucer, borderRadius: 3, marginLeft: -3, marginTop: 2 }} />
                {p.steamOpacity > 0 && <>
                  <div className="absolute" style={{ bottom: 30, left: 6, width: 2, height: 14, background: p.steamColor, borderRadius: 2, animation: 'pr-steam 2.5s ease-out infinite' }} />
                  <div className="absolute" style={{ bottom: 30, left: 13, width: 2, height: 11, background: p.steamColor, borderRadius: 2, animation: 'pr-steam 2.5s ease-out infinite 0.9s' }} />
                </>}
              </div>
            </div>
          </div>

          {/* ====== FLOOR PLANT ====== */}
          <div className="absolute" style={{ bottom: 196, left: 32 }}>
            <div style={{ width: 38, height: 48, background: p.potColor, borderRadius: '0 0 8px 8px', position: 'relative' }}>
              {!isNight && <div className="absolute" style={{ top: 8, left: 5, right: 5, height: 22, background: 'rgba(60,100,60,0.3)', borderRadius: 2 }} />}
              {!isEvening && !isNight && <div className="absolute" style={{ top: 0, left: 0, right: 0, height: 6, background: '#7a4a20', borderRadius: 2 }} />}
            </div>
            {/* Leaves */}
            {[
              { bottom: 44, left: -18, w: 32, h: 32, radius: '50% 0 50% 0', rot: '-35deg', origin: 'bottom right', d: 0 },
              { bottom: 54, left: 22, w: 36, h: 36, radius: '0 50% 0 50%', rot: '25deg', origin: 'bottom left', d: 0.7 },
              { bottom: 72, left: -6, w: 28, h: 28, radius: '50%', rot: undefined, origin: 'bottom center', d: 1.2 },
              { bottom: 86, left: 14, w: 32, h: 32, radius: '50% 0 50% 0', rot: '-20deg', origin: 'bottom right', d: 0.3 },
              { bottom: 100, left: -4, w: 24, h: 24, radius: '0 50% 0 50%', rot: '30deg', origin: 'bottom left', d: 1.8 },
            ].map((l, i) => (
              <div key={i} className="absolute" style={{ bottom: l.bottom, left: l.left, width: l.w, height: l.h, background: p.leafColors[i % 2], borderRadius: l.radius, transform: l.rot ? `rotate(${l.rot})` : undefined, animation: `pr-sway 4s ease-in-out infinite ${l.d}s`, transformOrigin: l.origin }} />
            ))}
            {/* Leaf highlight */}
            <div className="absolute" style={{ bottom: 68, left: isNight ? -14 : 10, width: isNight ? 10 : 14, height: isNight ? 4 : 14, background: p.leafHighlight, borderRadius: '50%' }} />
          </div>

          {/* WALL SHADOWS */}
          <div className="absolute pointer-events-none" style={{ top: 60, left: 160, width: 20, height: 260, background: `rgba(0,0,0,${p.shadowAlpha})`, borderRadius: '0 4px 4px 0' }} />
          <div className="absolute pointer-events-none" style={{ top: 60, right: 132, width: 16, height: 200, background: `rgba(0,0,0,${p.shadowAlpha * 0.8})`, borderRadius: '4px 0 0 4px' }} />

          {/* ====== PET + OVERLAYS ====== */}
          <AnimatePresence>{activeItemAnim && <ItemAnimation type={activeItemAnim} species={pet.species} />}</AnimatePresence>

          {isHibernating ? (
            <HibernationView pet={pet} onWake={() => {}} />
          ) : isDormant ? (
            <DormantView pet={pet} />
          ) : (
            <>
              {/* Pet — shifts position based on idle routine */}
              <motion.div
                className="absolute z-[16]"
                style={idleRoutine ? {
                  ...IDLE_POSITIONS[idleRoutine],
                  ...(IDLE_POSITIONS[idleRoutine].left === '50%' || IDLE_POSITIONS[idleRoutine].left === '46%' ? { transform: 'translateX(-50%)' } : {}),
                } : { bottom: '32%', left: '50%', transform: 'translateX(-50%)' }}
                animate={{ y: idleRoutine ? [0, -3, 0] : 0 }}
                transition={idleRoutine ? { duration: 3, repeat: Infinity, ease: 'easeInOut' } : {}}
                key={idleRoutine || 'idle'}
                initial={{ opacity: 0, scale: 0.95 }}
                exit={{ opacity: 0 }}
              >
                <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6 }}>
                  <PetAvatar species={pet.species} emoji={pet.emoji} rarity={pet.rarity} size={120} dominantMood={pet.dominantMood} />
                </motion.div>

                {/* Idle routine overlay */}
                <AnimatePresence>
                  {idleRoutine && (
                    <motion.div
                      className="absolute -top-6 left-1/2 -translate-x-1/2 flex items-center gap-1 z-[17]"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.4 }}
                    >
                      <span className="text-lg">{IDLE_EMOJI[idleRoutine]}</span>
                      {idleRoutine === 'read' && (
                        <motion.span className="text-[10px] text-muted-foreground/60 font-mono"
                          animate={{ opacity: [0.3, 0.8, 0.3] }}
                          transition={{ duration: 2, repeat: Infinity }}>...</motion.span>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Meditation zen rings */}
                {idleRoutine === 'meditate' && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    {[0, 0.6, 1.2].map((delay, i) => (
                      <div key={i} className="absolute rounded-full border border-primary/20"
                        style={{
                          width: 80 + i * 20, height: 80 + i * 20,
                          animation: `pr-zen-pulse 3s ease-out infinite ${delay}s`,
                        }} />
                    ))}
                  </div>
                )}

                {/* Brew tea extra steam */}
                {idleRoutine === 'brew-tea' && (
                  <div className="absolute -top-2 right-0 pointer-events-none">
                    {[0, 0.5, 1].map((d, i) => (
                      <div key={i} className="absolute rounded-full"
                        style={{
                          width: 2, height: 10,
                          right: i * 6, top: -4 - i * 3,
                          background: p.steamColor,
                          animation: `pr-steam 2s ease-out infinite ${d}s`,
                        }} />
                    ))}
                  </div>
                )}

                {/* Watch sunset warm glow */}
                {idleRoutine === 'watch-sunset' && (
                  <div className="absolute inset-0 rounded-full pointer-events-none"
                    style={{
                      background: 'radial-gradient(circle, rgba(255,180,60,0.15) 0%, transparent 70%)',
                      animation: 'pr-idle-float 4s ease-in-out infinite',
                    }} />
                )}
              </motion.div>
            </>
          )}

          {/* Pet name */}
          {pet.name && !isDormant && !isHibernating && (
            <motion.p className="absolute left-1/2 -translate-x-1/2 font-display text-xs tracking-widest z-[15]"
              style={{ top: '26%', color: p.moodColor, textShadow: `0 0 10px ${p.moodColor}40` }}
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}>
              {pet.name}
            </motion.p>
          )}

          {/* Stage badge */}
          {!isDormant && !isHibernating && (
            <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[8px] font-display tracking-widest border z-[15]"
              style={{ background: `${p.moodBg}`, borderColor: p.moodBorder, color: p.moodColor }}>
              {pet.stage.toUpperCase()}
              {pet.dominantMood && <span className="ml-1 opacity-60">• {pet.dominantMood.toUpperCase()}</span>}
            </div>
          )}

          {/* Progression Tracker */}
          {!isHibernating && (() => {
            const stage = pet.stage;
            const interacted = pet.allStatsInteracted || {};
            const careKeys = ['nourishment', 'happiness', 'cleanliness', 'rest'];
            const careDone = careKeys.filter(k => interacted[k]).length;

            let label = '';
            let progress = 0;
            let total = 1;
            let icon = '✨';

            if (stage === 'dormant') {
              label = `Play ${pet.gamesPlayedCount}/3 games to awaken`;
              progress = Math.min(pet.gamesPlayedCount, 3);
              total = 3;
              icon = '💤';
            } else if (stage === 'awake') {
              label = `Use ${careDone}/4 care actions → Playful`;
              progress = careDone;
              total = 4;
              icon = '🌱';
            } else if (stage === 'playful') {
              label = `${pet.currentStreak}/7 day streak → Bonded`;
              progress = Math.min(pet.currentStreak, 7);
              total = 7;
              icon = '🔥';
            } else {
              label = 'Max bond achieved';
              progress = 1;
              total = 1;
              icon = '✨';
            }

            const pct = Math.round((progress / total) * 100);

            return (
              <div className="absolute bottom-2 left-2 right-2 z-[18] flex items-center gap-2 px-2.5 py-1.5 rounded-lg backdrop-blur-sm"
                style={{ background: p.moodBg, border: `1px solid ${p.moodBorder}` }}>
                <span className="text-sm">{icon}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-[9px] font-display tracking-wide truncate" style={{ color: p.moodColor }}>{label}</p>
                  <div className="w-full h-1 rounded-full mt-0.5" style={{ background: `${p.moodBorder}` }}>
                    <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: p.moodColor }} />
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Stat rings moved to HomePet.tsx below the pet window */}

        </div>
      </div>
    </motion.div>
  );
}
