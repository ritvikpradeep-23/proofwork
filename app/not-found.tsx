import Link from "next/link";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";

export default function NotFound() {
  return (
    <div className="page">
      <Header />
      <main
        id="main"
        className="wrap"
        style={{
          padding: "60px var(--gutter) 100px",
          display: "flex",
          flexDirection: "column",
          gap: 22,
          alignItems: "flex-start",
        }}
      >
        <p className="stamp" style={{ transform: "rotate(-3deg)" }}>
          Page 404
        </p>
        <h1 className="tb-x" style={{ fontSize: "clamp(72px, 14vw, 160px)" }}>
          Stop the
          <br />
          <span style={{ color: "var(--red)" }}>presses.</span>
        </h1>
        <p style={{ fontSize: 21, fontWeight: 500, maxWidth: 540 }}>
          That page doesn&apos;t exist. The agent you&apos;re after may be in Help wanted.
        </p>
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
          <Link href="/#wanted" className="btn tb-btn">
            Browse the agents
          </Link>
          <Link href="/" className="btn btn-line tb-btn">
            Front page
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
