import { useMemo } from "react";
import type { MoodState } from "@/hooks/use-home-pet";

type TimeOfDay = "morning" | "afternoon" | "evening" | "night" | "latenight";

function getTimeOfDay(): TimeOfDay {
  const h = new Date().getHours();
  if (h >= 0 && h < 6) return "latenight";
  if (h < 11) return "morning";
  if (h < 17) return "afternoon";
  if (h < 20) return "evening";
  return "night";
}

const SKY_GRADIENTS: Record<TimeOfDay, string> = {
  morning: "linear-gradient(180deg, #87CEEB 0%, #E0F0FF 100%)",
  afternoon: "linear-gradient(180deg, #5BA3E6 0%, #87CEEB 100%)",
  evening: "linear-gradient(180deg, #FF8C42 0%, #FFB380 50%, #FDE8D0 100%)",
  night: "linear-gradient(180deg, #1a1a3e 0%, #2d2d6b 100%)",
  latenight: "linear-gradient(180deg, #0d0d2b 0%, #1a1a3e 100%)",
};

const ROOM_FILTERS: Record<TimeOfDay, string> = {
  morning: "brightness(1.05)",
  afternoon: "brightness(1)",
  evening: "brightness(1) sepia(0.1)",
  night: "brightness(0.8)",
  latenight: "brightness(0.75)",
};

interface PetRoomProps {
  mood: MoodState;
  children: React.ReactNode;
  dimmed?: boolean;
}

export default function PetRoom({ mood, children, dimmed }: PetRoomProps) {
  const tod = useMemo(getTimeOfDay, []);
  const sky = SKY_GRADIENTS[tod];
  const isNight = tod === "night" || tod === "latenight";

  const moodBrightness = mood === "withdrawn" ? 0.6 : mood === "wanting" ? 0.9 : mood === "thriving" ? 1.05 : 1;
  const finalFilter = dimmed ? "brightness(0.7)" : `${ROOM_FILTERS[tod]} brightness(${moodBrightness})`;

  return (
    <div
      className="relative w-full flex-1 overflow-hidden transition-all duration-800"
      style={{ filter: finalFilter }}
    >
      {/* Room background — warm cream walls */}
      <div
        className="absolute inset-0"
        style={{
          backgroundColor: "hsl(var(--hp-bg))",
          backgroundImage: `repeating-linear-gradient(
            90deg,
            transparent,
            transparent 60px,
            rgba(139,90,60,0.02) 60px,
            rgba(139,90,60,0.02) 61px
          )`,
        }}
      />

      {/* Warm light source — upper right */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: "radial-gradient(ellipse at 65% 35%, rgba(255,240,220,0.6) 0%, transparent 70%)",
        }}
      />

      {/* Window */}
      <div
        className="absolute rounded-2xl border-2 overflow-hidden"
        style={{
          top: "6%",
          right: "8%",
          width: 80,
          height: 100,
          borderColor: "hsl(var(--hp-border))",
          background: sky,
        }}
      >
        {/* Moon or sun */}
        {isNight && (
          <div className="absolute top-3 right-3 text-lg">🌙</div>
        )}
        {tod === "latenight" && (
          <>
            <div className="absolute top-2 left-3 w-1 h-1 rounded-full bg-white/60" />
            <div className="absolute top-5 left-6 w-0.5 h-0.5 rounded-full bg-white/40" />
            <div className="absolute top-3 right-6 w-0.5 h-0.5 rounded-full bg-white/50" />
          </>
        )}
        {/* Window cross */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="absolute w-full h-[1.5px] bg-white/30" />
          <div className="absolute h-full w-[1.5px] bg-white/30" />
        </div>
      </div>

      {/* Floor — wood grain */}
      <div
        className="absolute bottom-0 left-0 right-0"
        style={{
          height: "35%",
          background: `linear-gradient(180deg, hsl(30 30% 82%) 0%, hsl(25 25% 75%) 100%)`,
          backgroundImage: `repeating-linear-gradient(
            0deg,
            transparent,
            transparent 24px,
            rgba(139,90,60,0.06) 24px,
            rgba(139,90,60,0.06) 25px
          )`,
        }}
      />

      {/* Rug under pet */}
      <div
        className="absolute rounded-full"
        style={{
          bottom: "33%",
          left: "50%",
          transform: "translateX(-50%)",
          width: 260,
          height: 40,
          background: "radial-gradient(ellipse, hsl(var(--hp-accent-rose) / 0.2) 0%, transparent 70%)",
        }}
      />

      {/* Lamp */}
      <div className="absolute left-6" style={{ top: "10%" }}>
        <div
          className="w-6 h-10 rounded-lg"
          style={{
            background: "linear-gradient(180deg, rgba(255,240,220,0.9) 0%, rgba(255,220,180,0.7) 100%)",
            boxShadow: "0 0 20px rgba(255,220,180,0.3)",
          }}
        />
        <div
          className="w-1 h-4 mx-auto"
          style={{ background: "hsl(30 20% 60%)" }}
        />
      </div>

      {/* Plants */}
      <div className="absolute bottom-[35%] left-4 text-2xl">🌿</div>
      <div className="absolute bottom-[35%] right-4 text-xl">🌿</div>

      {/* Late night blanket */}
      {(tod === "latenight" || mood === "withdrawn") && (
        <div
          className="absolute text-2xl"
          style={{ bottom: "36%", left: "50%", transform: "translateX(-30%)" }}
        >
          🧣
        </div>
      )}

      {/* Content (pet + UI) */}
      <div className="relative z-10 flex flex-col h-full">
        {children}
      </div>
    </div>
  );
}
