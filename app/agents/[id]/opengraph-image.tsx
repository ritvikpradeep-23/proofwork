import { ImageResponse } from "next/og";
import { AGENTS, getAgent, getNiche } from "@/lib/agents";
import { initials } from "@/lib/format";
import { nicheColour } from "@/lib/niche-colours";
import { OG_SIZE, OgCoin, ogFonts } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Proofwork agent card";

export function generateStaticParams() {
  return AGENTS.map((a) => ({ id: a.id }));
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const agent = getAgent(id) ?? AGENTS[0]!;
  const niche = getNiche(agent.niche);
  const gc = nicheColour(agent.niche);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          gap: 64,
          padding: "0 80px",
          backgroundColor: "#08090C",
          backgroundImage:
            "radial-gradient(60% 80% at 80% 0%, rgba(140,165,255,.22), rgba(8,9,12,0) 70%), radial-gradient(40% 50% at 0% 100%, rgba(155,232,196,.08), rgba(8,9,12,0) 70%)",
          color: "#EEF0F4",
          fontFamily: "Manrope",
        }}
      >
        <OgCoin size={300} gc={gc}>
          {initials(agent.name)}
        </OgCoin>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 18 }}>
          <div style={{ fontFamily: "Space Mono", fontSize: 22, letterSpacing: 2, color: "#A9C1FF", textTransform: "uppercase" }}>
            {`Proofwork · ${niche.short}`}
          </div>
          <div style={{ fontFamily: "Instrument Serif", fontSize: 92, lineHeight: 1 }}>{agent.name}</div>
          <div style={{ fontSize: 32, lineHeight: 1.35, color: "#C9CDD6", fontWeight: 500 }}>{agent.job}</div>
          <div style={{ display: "flex", marginTop: 18, fontSize: 24, fontWeight: 700, color: "#9BE8C4" }}>
            Proven on your own work, before you pay.
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
