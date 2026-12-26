"use client";

import { useEffect, useState } from "react";

interface BulbSpec {
  id: string;
  cx: number;
  cy: number;
  r: number;
  color: string;
  core: string;
  duration: number;
  delay: number;
}

// Coordinates match the 8 foreground string lights in snowy-bg.png (1600x900 space)
const BASE_BULBS: Array<Omit<BulbSpec, "duration" | "delay">> = [
  // Left branch
  { id: "l1", cx: 42, cy: 131, r: 82, color: "#ffd86b", core: "#fff7cc" },
  { id: "l2", cx: 152, cy: 133, r: 84, color: "#ffe07d", core: "#fff9d6" },
  { id: "l3", cx: 274, cy: 95, r: 88, color: "#ff3b30", core: "#ffb4a8" },
  { id: "l4", cx: 382, cy: 25, r: 86, color: "#ffc947", core: "#fff1b8" },
  // Right branch
  { id: "r1", cx: 1266, cy: 50, r: 84, color: "#ffd154", core: "#fff3c4" },
  { id: "r2", cx: 1352, cy: 95, r: 88, color: "#ff3b30", core: "#ffb4a8" },
  { id: "r3", cx: 1450, cy: 131, r: 86, color: "#ffdf75", core: "#fff8d1" },
  { id: "r4", cx: 1562, cy: 133, r: 88, color: "#ff3b30", core: "#ffb4a8" },
];

export function FestiveBackground() {
  const [bulbs, setBulbs] = useState<BulbSpec[]>(() =>
    BASE_BULBS.map((b, i) => ({
      ...b,
      duration: 2.2 + (i % 3) * 0.85,
      delay: -(i * 0.9),
    }))
  );

  // Randomize order/timing on mount so every visit twinkles uniquely
  useEffect(() => {
    setBulbs(
      BASE_BULBS.map((b) => ({
        ...b,
        duration: 1.8 + Math.random() * 2.8,
        delay: -(Math.random() * 4),
      }))
    );
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-20 overflow-hidden bg-slate-950 pointer-events-none"
    >
      <svg
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
      >
        <defs>
          {bulbs.map((b) => (
            <radialGradient key={`grad-${b.id}`} id={`wb-glow-${b.id}`}>
              <stop offset="0%" stopColor={b.core} stopOpacity="0.95" />
              <stop offset="28%" stopColor={b.color} stopOpacity="0.72" />
              <stop offset="62%" stopColor={b.color} stopOpacity="0.22" />
              <stop offset="100%" stopColor={b.color} stopOpacity="0" />
            </radialGradient>
          ))}
        </defs>

        <image
          href="/images/snowy-bg.png"
          x="0"
          y="0"
          width="1600"
          height="900"
          preserveAspectRatio="xMidYMid slice"
        />

        {/* Twinkling light halos locked to the exact bulb coordinates */}
        <g style={{ mixBlendMode: "screen" }}>
          {bulbs.map((b) => (
            <circle
              key={b.id}
              cx={b.cx}
              cy={b.cy}
              r={b.r}
              fill={`url(#wb-glow-${b.id})`}
              className="animate-wb-twinkle"
              style={{
                animationDuration: `${b.duration.toFixed(2)}s`,
                animationDelay: `${b.delay.toFixed(2)}s`,
              }}
            />
          ))}
        </g>
      </svg>
    </div>
  );
}
