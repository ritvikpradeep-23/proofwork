import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { Button, Button2 } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="page">
      <div className="sky" aria-hidden="true" />
      <Header />
      <main id="main" className="wrap" style={{ padding: "80px 0 120px", display: "flex", flexDirection: "column", gap: 22, alignItems: "flex-start" }}>
        <p className="eyebrow">404</p>
        <h1 className="serif h-section">
          Nothing here. <em>Yet.</em>
        </h1>
        <p className="lead">That page doesn&apos;t exist. The agent you&apos;re after may be in the catalogue.</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Button href="/#agents">Browse the agents</Button>
          <Button2 href="/">Home</Button2>
        </div>
      </main>
      <Footer />
    </div>
  );
}
