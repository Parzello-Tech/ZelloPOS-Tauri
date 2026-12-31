import { loadFont as loadSpaceGrotesk } from "@remotion/google-fonts/SpaceGrotesk";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";

const spaceGrotesk = loadSpaceGrotesk("normal", {
  weights: ["400", "500", "600", "700"],
  subsets: ["latin"],
});

const inter = loadInter("normal", {
  weights: ["400", "500", "600", "700"],
  subsets: ["latin"],
});

export const FONTS = {
  sans: `${spaceGrotesk.fontFamily}, ${inter.fontFamily}, sans-serif`,
  body: `${inter.fontFamily}, ${spaceGrotesk.fontFamily}, sans-serif`,
};

export const COLORS = {
  // Exact ZelloPOS design tokens from src/App.css & public/zellopos-icon.svg
  lime: "#9de500",
  limeBright: "#a3e635",
  limeMid: "#84cc16",
  limeDark: "#65a30d",
  limeInk: "#35530e",
  limeSoft: "#f1fcd4",
  limeGlow: "rgba(157, 229, 0, 0.35)",

  bgLight: "#fcfcfa",
  surface: "#ffffff",
  sidebar: "#fafaf9",
  muted: "#f5f5f4",
  border: "#e7e5e4",
  ink: "#1c1917",
  inkMuted: "#78716c",
  inkSubtle: "#a8a29e",

  // Dark showcase backdrop (reference dark-purple mood adapted to ZelloPOS dark olive-emerald)
  bgDark: "#0c0f0a",
  bgDarkCard: "#171c14",
  emerald: "#10b981",

  // Dashboard Quick Access exact pastel tile colors
  tileTxBg: "#E6F7F0",
  tileTxFg: "#0E9F72",
  tileProdBg: "#ECF3FF",
  tileProdFg: "#3B82F6",
  tileStockBg: "#FFF4DF",
  tileStockFg: "#D48A00",
  tileCatBg: "#FDECF3",
  tileCatFg: "#DB4D88",
  tilePrintBg: "#E6F8FC",
  tilePrintFg: "#0891B2",
  tileProfitBg: "#F2ECFD",
  tileProfitFg: "#8B5CF6",
};
