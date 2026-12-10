import { ImageResponse } from "next/og";
import { AGENTS, getAgent, getNiche } from "@/lib/agents";
import { OG, OG_SIZE, OgMasthead, ogFonts } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Proofwork agent: a help-wanted clipping with the agent's name and job";

export function generateStaticParams() {
  return AGENTS.map((a) => ({ id: a.id }));
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const agent = getAgent(id) ?? AGENTS[0]!;
  const niche = getNiche(agent.niche);
  const nameSize = agent.name.length > 18 ? 96 : 120;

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
      <OgMasthead right="Help wanted" />
      <div
        style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", padding: "30px 80px 40px" }}
      >
        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            width: "100%",
            background: "#fff",
            padding: "34px 44px 30px",
            transform: "rotate(-1.2deg)",
            boxShadow: "0 18px 36px -20px rgba(0,0,0,.5)",
          }}
        >
          <div
            style={{
              position: "absolute",
              top: -16,
              left: 480,
              width: 120,
              height: 32,
              background: "rgba(255,225,77,.85)",
              transform: "rotate(-3deg)",
            }}
          />
          <div
            style={{
              display: "flex",
              fontFamily: "Archivo",
              fontWeight: 800,
              fontSize: 24,
              letterSpacing: 2,
              textTransform: "uppercase",
              color: OG.redInk,
            }}
          >
            {`Wanted by ${niche.short}`}
          </div>
          <div
            style={{
              display: "flex",
              fontFamily: "Archivo Condensed",
              fontSize: nameSize,
              lineHeight: 0.9,
              textTransform: "uppercase",
              marginTop: 8,
            }}
          >
            {agent.name}
          </div>
          <div
            style={{
              display: "flex",
              fontFamily: "Archivo",
              fontWeight: 500,
              fontSize: 32,
              lineHeight: 1.3,
              marginTop: 14,
            }}
          >
            {agent.job}
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginTop: 22,
              paddingTop: 16,
              borderTop: `3px dashed ${OG.ink}`,
              fontFamily: "Archivo",
              fontWeight: 800,
              fontSize: 24,
              textTransform: "uppercase",
            }}
          >
            <span>{`~${agent.hrs}h a week back`}</span>
            <span
              style={{
                fontFamily: "Permanent Marker",
                fontWeight: 400,
                fontSize: 34,
                color: OG.red,
                textTransform: "none",
                transform: "rotate(-4deg)",
              }}
            >
              Proof first!
            </span>
          </div>
        </div>
      </div>
    </div>,
    { ...size, fonts: await ogFonts() },
  );
}
