// Generates a retro 8-bit explosion sound using Web Audio API
export const playExplosionSound = () => {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    
    const noiseLength = ctx.sampleRate * 0.3;
    const noiseBuffer = ctx.createBuffer(1, noiseLength, ctx.sampleRate);
    const noiseData = noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseLength; i++) {
      noiseData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / noiseLength, 2);
    }
    
    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.4, ctx.currentTime);
    noiseGain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
    
    const rumble = ctx.createOscillator();
    rumble.type = "square";
    rumble.frequency.setValueAtTime(80, ctx.currentTime);
    rumble.frequency.exponentialRampToValueAtTime(20, ctx.currentTime + 0.4);
    
    const rumbleGain = ctx.createGain();
    rumbleGain.gain.setValueAtTime(0.3, ctx.currentTime);
    rumbleGain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
    
    const crack = ctx.createOscillator();
    crack.type = "square";
    crack.frequency.setValueAtTime(800, ctx.currentTime);
    crack.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.1);
    
    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(0.2, ctx.currentTime);
    crackGain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
    
    noiseSource.connect(noiseGain).connect(ctx.destination);
    rumble.connect(rumbleGain).connect(ctx.destination);
    crack.connect(crackGain).connect(ctx.destination);
    
    noiseSource.start(ctx.currentTime);
    rumble.start(ctx.currentTime);
    crack.start(ctx.currentTime);
    
    noiseSource.stop(ctx.currentTime + 0.3);
    rumble.stop(ctx.currentTime + 0.4);
    crack.stop(ctx.currentTime + 0.1);
    
    setTimeout(() => ctx.close(), 500);
  } catch (e) {
    // Audio not supported, silently fail
  }
};
