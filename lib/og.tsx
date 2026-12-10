import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { MASTHEAD } from "@/lib/site";

type OgFont = { name: string; data: Buffer; weight: 400 | 500 | 800 | 900; style: "normal" };

/**
 * Fonts for next/og images, read once per build worker. Static cuts in assets/fonts, made
 * from the Archivo variable font (OFL) and Permanent Marker (Apache 2.0): satori can't
 * use a variable font's width axis.
 */
let cache: Promise<OgFont[]> | null = null;

export function ogFonts() {
  cache ??= (async () => {
    const dir = join(process.cwd(), "assets/fonts");
    const [black, medium, bold, marker] = await Promise.all([
      readFile(join(dir, "Archivo-CondensedBlack.ttf")),
      readFile(join(dir, "Archivo-Medium.ttf")),
      readFile(join(dir, "Archivo-Bold.ttf")),
      readFile(join(dir, "PermanentMarker-Regular.ttf")),
    ]);
    return [
      { name: "Archivo Condensed", data: black, weight: 900 as const, style: "normal" as const },
      { name: "Archivo", data: medium, weight: 500 as const, style: "normal" as const },
      { name: "Archivo", data: bold, weight: 800 as const, style: "normal" as const },
      { name: "Permanent Marker", data: marker, weight: 400 as const, style: "normal" as const },
    ];
  })();
  return cache;
}

export const OG_SIZE = { width: 1200, height: 630 };

export const OG = {
  paper: "#F3EFE6",
  ink: "#111111",
  red: "#FF3B1F",
  redInk: "#D0250C",
  yellow: "#FFE14D",
  grey: "#555555",
};

/** Red masthead strip with the black ticker under it, as on the site. */
export function OgMasthead({ right }: { right: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: OG.redInk,
          color: "#fff",
          padding: "18px 56px 12px",
        }}
      >
        <div style={{ fontFamily: "Archivo Condensed", fontSize: 84, lineHeight: 0.9, textTransform: "uppercase" }}>
          {`${MASTHEAD}.`}
        </div>
        <div
          style={{ fontFamily: "Archivo", fontWeight: 800, fontSize: 22, textTransform: "uppercase", letterSpacing: 1 }}
        >
          {right}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          background: OG.ink,
          color: OG.yellow,
          padding: "10px 56px",
          fontFamily: "Archivo",
          fontWeight: 800,
          fontSize: 18,
          textTransform: "uppercase",
          letterSpacing: 1.2,
          gap: 28,
        }}
      >
        {["Free proof inside", "No proof, no pay", "Approval on every action", "Made in Kerala"].map((t) => (
          <span key={t} style={{ display: "flex", alignItems: "center", gap: 8, whiteSpace: "nowrap", flexShrink: 0 }}>
            <OgStar />
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

/** ★ drawn as a shape: Archivo has no star glyph and satori has no fallback font. */
function OgStar() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24">
      <path fill={OG.yellow} d="M12 1.5l3.1 6.9 7.4.7-5.6 5 1.7 7.4L12 17.6l-6.6 3.9 1.7-7.4-5.6-5 7.4-.7z" />
    </svg>
  );
}
