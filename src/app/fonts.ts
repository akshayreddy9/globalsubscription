import { Geist_Mono, Manrope } from "next/font/google";

/* Manrope is the SureSubs brand typeface: ExtraBold (800) for headings and the wordmark. */
export const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap", weight: ["400", "500", "600", "700", "800"] });
export const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });

export const fontVariables = `${manrope.variable} ${geistMono.variable}`;
