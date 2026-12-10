import { Instrument_Serif, Manrope, Space_Mono } from "next/font/google";

// Self-hosted by next/font at build time: no request to Google from the visitor's browser.

/** Headings and italic emphasis. */
export const serif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-serif",
});

/** Body text. Variable font, covers 400–800. */
export const sans = Manrope({
  // latin-ext carries ₹ (U+20B9).
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-sans",
});

/** Labels, eyebrows, the stamp. */
export const mono = Space_Mono({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "700"],
  display: "swap",
  variable: "--font-mono",
});

export const fontVariables = `${serif.variable} ${sans.variable} ${mono.variable}`;
