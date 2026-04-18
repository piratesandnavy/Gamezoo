import { useState, useEffect, useMemo } from "react";

const VIP_PHRASES = [
  "The VIP Club is an exclusive experience for Ultra subscribers. Daily spins, legendary collectibles, and Ultra-only games await.",
  "The VIP Club is an exclusive experience for Ultra subscribers. Earn exclusive rewards you can't get anywhere else.",
  "The VIP Club is an exclusive experience for Ultra subscribers. Spin the wheel. Collect legendaries. Dominate.",
];

export function useTypewriter(speed = 40, pause = 2000) {
  return useTypewriterPhrases(VIP_PHRASES, speed, pause);
}

export function useTypewriterPhrases(phrases: string[], speed = 40, pause = 2000) {
  // Stabilize phrases by their content so callers can pass an inline array
  // without retriggering the effect every render (which would reset the typewriter).
  const phrasesKey = phrases.join("\u0001");
  const stablePhrases = useMemo(() => phrases, [phrasesKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const [display, setDisplay] = useState("");
  const [phraseIndex, setPhraseIndex] = useState(0);

  useEffect(() => {
    const phrase = stablePhrases[phraseIndex];
    if (!phrase) return;
    let charIndex = 0;
    let deleting = false;
    let timeout: ReturnType<typeof setTimeout>;

    const tick = () => {
      if (!deleting) {
        charIndex++;
        setDisplay(phrase.slice(0, charIndex));
        if (charIndex === phrase.length) {
          timeout = setTimeout(() => { deleting = true; tick(); }, pause);
          return;
        }
        timeout = setTimeout(tick, speed);
      } else {
        charIndex--;
        setDisplay(phrase.slice(0, charIndex));
        if (charIndex === 0) {
          deleting = false;
          setPhraseIndex((prev) => (prev + 1) % stablePhrases.length);
          return;
        }
        timeout = setTimeout(tick, speed / 2);
      }
    };

    tick();
    return () => clearTimeout(timeout);
  }, [phraseIndex, speed, pause, stablePhrases]);

  return display;
}
