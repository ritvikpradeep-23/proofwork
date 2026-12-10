import { Archivo, Permanent_Marker } from "next/font/google";

// Self-hosted by next/font at build time: no request to Google from the visitor's browser.

/**
 * Archivo, variable in weight (100–900) and width (62–125%). Body text uses the normal
 * width; headlines (.tb-x) squeeze it to 62% and set weight 900. latin-ext carries ₹ (U+20B9).
 */
export const sans = Archivo({
  subsets: ["latin", "latin-ext"],
  axes: ["wdth"],
  display: "swap",
  variable: "--font-sans",
});

/** Hand-lettered accents: "Exclusive!", "Hired!", stamps and badges. Latin only, no ₹. */
export const marker = Permanent_Marker({
  subsets: ["latin"],
  weight: "400",
  display: "swap",
  variable: "--font-marker",
});

export const fontVariables = `${sans.variable} ${marker.variable}`;
