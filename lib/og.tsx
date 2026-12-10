import { readFile } from "node:fs/promises";
import { join } from "node:path";

/** Brand fonts for next/og images (TTF, from assets/fonts, OFL-licensed). Read once per build worker. */
let cache: Promise<{ name: string; data: Buffer; weight: 400 | 500 | 700; style: "normal" }[]> | null = null;

export function ogFonts() {
  cache ??= (async () => {
    const dir = join(process.cwd(), "assets/fonts");
    const [serif, medium, bold, mono] = await Promise.all([
      readFile(join(dir, "InstrumentSerif-Regular.ttf")),
      readFile(join(dir, "Manrope-Medium.ttf")),
      readFile(join(dir, "Manrope-Bold.ttf")),
      readFile(join(dir, "SpaceMono-Regular.ttf")),
    ]);
    return [
      { name: "Instrument Serif", data: serif, weight: 400 as const, style: "normal" as const },
      { name: "Manrope", data: medium, weight: 500 as const, style: "normal" as const },
      { name: "Manrope", data: bold, weight: 700 as const, style: "normal" as const },
      { name: "Space Mono", data: mono, weight: 400 as const, style: "normal" as const },
    ];
  })();
  return cache;
}

export const OG_SIZE = { width: 1200, height: 630 };

/** Graphite coin, as in .coin in globals.css, drawn with the subset of CSS that next/og supports. */
export function OgCoin({ size, gc, children }: { size: number; gc: string; children: React.ReactNode }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundImage: "radial-gradient(circle at 34% 28%, #5E6474 0%, #22262F 24%, #0D0F14 55%, #050608 80%)",
        boxShadow: `inset -${size * 0.06}px -${size * 0.08}px ${size * 0.18}px ${gc}88, 0 0 0 2px rgba(220,228,255,.08), 0 30px 60px -20px #000`,
        fontFamily: "Instrument Serif",
        fontSize: size * 0.42,
        color: gc,
      }}
    >
      {children}
    </div>
  );
}
