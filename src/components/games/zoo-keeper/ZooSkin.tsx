import { ZOO_SKINS, type ZooSkinId } from "@/lib/zoo-keeper/zoo-config";

import PixelIcon, { SKIN_DECOR } from "./PixelIcon";

interface Props {
  skinId: ZooSkinId;
  /** Day/night progress 0..1 (0 = dawn, 0.5 = night, 1 = dawn again). */
  cyclePhase: number;
}

/**
 * Renders the three parallax layers (sky, mid, ground) for the active skin.
 * Pure visual; no game logic.
 */
export default function ZooSkin({ skinId, cyclePhase }: Props) {
  const skin = ZOO_SKINS[skinId] ?? ZOO_SKINS.default;

  // Night tint overlay strength (0..1). Peaks at cyclePhase=0.5.
  const nightStrength = Math.max(0, Math.sin(cyclePhase * Math.PI) - 0.3);

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {/* Sky */}
      <div className="absolute inset-x-0 top-0 h-2/3" style={{ background: skin.sky }} />

      {/* Mid (decor strip) */}
      <div
        className="absolute inset-x-0 bottom-1/3 h-1/3"
        style={{ background: skin.mid }}
      >
        <div className="absolute inset-0 flex items-end justify-around opacity-70 pb-2 text-3xl">
          {(SKIN_DECOR[skin.id] ?? SKIN_DECOR.default).map((d, i) => (
            <PixelIcon key={i} id={d} size={i % 2 ? 40 : 52} style={{ filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.4))" }} />
          ))}
        </div>
      </div>

      {/* Ground */}
      <div className="absolute inset-x-0 bottom-0 h-1/3" style={{ background: skin.ground }} />

      {/* Path stripe */}
      <div
        className="absolute inset-x-0 bottom-[18%] h-[2px] opacity-40"
        style={{ background: "hsl(var(--foreground))" }}
      />

      {/* Day/night overlay */}
      <div
        className="absolute inset-0 transition-opacity duration-1000"
        style={{
          background: "linear-gradient(180deg, hsl(240 60% 8% / 0.6), hsl(260 50% 12% / 0.4))",
          opacity: nightStrength,
        }}
      />

      {/* Sun/moon */}
      <div
        className="absolute text-3xl transition-all"
        style={{
          left: `${cyclePhase * 100}%`,
          top: `${20 + Math.sin(cyclePhase * Math.PI) * -15 + 30}%`,
          transform: "translate(-50%, -50%)",
          filter: "drop-shadow(0 0 12px hsl(45 100% 70% / 0.6))",
        }}
        aria-hidden
      >
        <PixelIcon id={nightStrength > 0.4 ? "moon" : "sun"} size={36} />
      </div>
    </div>
  );
}
