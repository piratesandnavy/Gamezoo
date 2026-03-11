import { useState, useEffect } from "react";

const PHRASES = [
  "The VIP Club is an exclusive experience for Ultra subscribers. Daily spins, legendary collectibles, and Ultra-only games await.",
  "The VIP Club is an exclusive experience for Ultra subscribers. Earn exclusive rewards you can't get anywhere else.",
  "The VIP Club is an exclusive experience for Ultra subscribers. Spin the wheel. Collect legendaries. Dominate.",
];

export function useTypewriter(speed = 40, pause = 2000) {
  const [display, setDisplay] = useState("");
  const [phraseIndex, setPhraseIndex] = useState(0);

  useEffect(() => {
    const phrase = PHRASES[phraseIndex];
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
          setPhraseIndex((prev) => (prev + 1) % PHRASES.length);
          return;
        }
        timeout = setTimeout(tick, speed / 2);
      }
    };

    tick();
    return () => clearTimeout(timeout);
  }, [phraseIndex, speed, pause]);

  return display;
}
