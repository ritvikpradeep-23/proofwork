import { ImageResponse } from "next/og";
import { OG, OG_SIZE, OgMasthead, ogFonts } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt =
  "Proofwork: stop doing busywork by hand. AI agents that prove themselves on your own finished work first.";

export default async function Image() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: OG.paper,
        color: OG.ink,
      }}
    >
      <OgMasthead right="60 AI agents · free proof inside" />
      <div style={{ display: "flex", flex: 1, alignItems: "center", padding: "0 56px", gap: 40 }}>
        <div style={{ display: "flex", flexDirection: "column", width: 600 }}>
          <div
            style={{
              display: "flex",
              fontFamily: "Permanent Marker",
              fontSize: 34,
              color: OG.red,
              transform: "rotate(-3deg)",
            }}
          >
            Exclusive!
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontFamily: "Archivo Condensed",
              fontSize: 118,
              lineHeight: 0.86,
              textTransform: "uppercase",
              marginTop: 10,
            }}
          >
            <span>Stop doing</span>
            <span style={{ color: OG.red }}>busywork</span>
            <span>by hand.</span>
          </div>
        </div>
        <div style={{ display: "flex", position: "relative", width: 448, height: 300 }}>
          <div
            style={{
              position: "absolute",
              top: -10,
              left: 30,
              width: 428,
              height: 290,
              background: OG.yellow,
              transform: "rotate(3deg)",
            }}
          />
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: 448,
              height: 300,
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              gap: 18,
              background: "#fff",
              padding: "30px 34px",
              transform: "rotate(-2deg)",
              boxShadow: "0 14px 30px -18px rgba(0,0,0,.45)",
            }}
          >
            <div style={{ display: "flex", fontFamily: "Archivo", fontWeight: 500, fontSize: 28, lineHeight: 1.3 }}>
              Before you pay a rupee, an agent redoes a job your team already finished.
            </div>
            <div style={{ display: "flex" }}>
              <span
                style={{
                  background: OG.yellow,
                  padding: "2px 8px",
                  fontFamily: "Archivo",
                  fontWeight: 800,
                  fontSize: 26,
                }}
              >
                If it doesn&apos;t win, you walk.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>,
    { ...size, fonts: await ogFonts() },
  );
}
