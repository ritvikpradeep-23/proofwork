import { ImageResponse } from "next/og";
import { OG_SIZE, ogFonts } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Proofwork: hire the agent after it proves itself";

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 80px",
          backgroundColor: "#08090C",
          backgroundImage: "radial-gradient(60% 80% at 78% 0%, rgba(140,165,255,.24), rgba(8,9,12,0) 70%)",
          color: "#EEF0F4",
          fontFamily: "Manrope",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 24, width: 640 }}>
          <div style={{ display: "flex", fontFamily: "Instrument Serif", fontSize: 40 }}>
            Proofwork<span style={{ color: "#A9C1FF", marginLeft: -6 }}>.</span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", fontFamily: "Instrument Serif", fontSize: 88, lineHeight: 1 }}>
            Hire the agent after it proves itself.
          </div>
          <div style={{ fontSize: 28, color: "#C9CDD6", fontWeight: 500, lineHeight: 1.4 }}>
            Small AI agents for Indian teams. Each one proves itself on your own finished work before you pay.
          </div>
        </div>
        <div
          style={{
            width: 400,
            height: 400,
            borderRadius: 400,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            backgroundImage: "radial-gradient(circle at 32% 26%, #6E7486 0%, #2A2E39 22%, #0E1016 54%, #050608 78%)",
            boxShadow: "inset -40px -50px 80px rgba(140,165,255,.24), 0 0 0 2px rgba(220,228,255,.06), 0 60px 120px -30px #000",
          }}
        >
          <svg width="130" height="104" viewBox="0 0 120 96">
            <path d="M14 52l30 30L106 14" fill="none" stroke="#141720" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M14 50l30 30L106 12" fill="none" stroke="rgba(220,230,255,.3)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div style={{ fontFamily: "Instrument Serif", fontSize: 68, color: "#2C313D" }}>
            Proven
          </div>
          <div style={{ fontFamily: "Space Mono", fontSize: 16, color: "#B9C0D0", marginTop: 8 }}>On your own work · before you pay</div>
        </div>
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
