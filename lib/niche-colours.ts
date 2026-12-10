/** Coin glow colour per niche: the GC map from design/Signature.dc.html. */
export const NICHE_COLOURS: Record<string, string> = {
  agency: "#E9A6C8",
  saas: "#A9C1FF",
  ecom: "#F6C98B",
  ca: "#9BE8C4",
  hr: "#C9B6FF",
  re: "#F2B39B",
  clinic: "#8FD8E8",
  edu: "#E6DA8F",
  legal: "#C7CCD6",
  hosp: "#F5A8A0",
  logi: "#B5D99A",
  dev: "#9FD0FF",
};

export function nicheColour(nicheId: string): string {
  return NICHE_COLOURS[nicheId] ?? "#A9C1FF";
}
