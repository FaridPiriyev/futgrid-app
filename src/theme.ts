/**
 * Same tokens as the site's dark theme (futgrid_app/src/colors.css): brand navy neutrals,
 * the logo's electric blue and gold. Fonts: Fira Sans Extra Condensed for headings and
 * labels, Onest for reading, Tektur only for numbers.
 */
export const color = {
  page: "#05060a",
  page2: "#0a0d16",
  surface: "#0b0e14",
  deep: "#121a2b",
  cell: "#0c1422",
  cellHi: "#101a2c",
  navy: "#0d1530",
  ink: "#ffffff",
  inkSoft: "#e8ecf6",
  soft: "#d6dcec",
  muted: "#a6b0cc",
  faint: "#7c87a6",
  dim: "#5a6482",
  line: "rgba(255,255,255,0.08)",
  lineStrong: "rgba(255,255,255,0.16)",
  accent: "#3d6bff",
  accentHi: "#7396ff",
  accentLo: "#2a55f5",
  accentSoft: "rgba(61,107,255,0.16)",
  gold: "#ffc23d",
  goldHi: "#ffd36e",
  goldSoft: "rgba(255,194,61,0.14)",
  onGold: "#0b1430",
  good: "#34d399",
  goodSoft: "rgba(52,211,153,0.16)",
  bad: "#f87171",
  badSoft: "rgba(248,113,113,0.14)",
} as const;

export const font = {
  display: "FiraSansExtraCondensed_700Bold",
  displaySemi: "FiraSansExtraCondensed_600SemiBold",
  displayHeavy: "FiraSansExtraCondensed_800ExtraBold",
  displayBlack: "FiraSansExtraCondensed_900Black",
  body: "Onest_400Regular",
  bodyMedium: "Onest_500Medium",
  bodySemi: "Onest_600SemiBold",
  bodyBold: "Onest_700Bold",
  num: "Tektur_700Bold",
  numSemi: "Tektur_600SemiBold",
} as const;

export const fontFiles = {
  FiraSansExtraCondensed_600SemiBold: require("../assets/fonts/FiraSansExtraCondensed_600SemiBold.ttf"),
  FiraSansExtraCondensed_700Bold: require("../assets/fonts/FiraSansExtraCondensed_700Bold.ttf"),
  FiraSansExtraCondensed_800ExtraBold: require("../assets/fonts/FiraSansExtraCondensed_800ExtraBold.ttf"),
  FiraSansExtraCondensed_900Black: require("../assets/fonts/FiraSansExtraCondensed_900Black.ttf"),
  Onest_400Regular: require("../assets/fonts/Onest_400Regular.ttf"),
  Onest_500Medium: require("../assets/fonts/Onest_500Medium.ttf"),
  Onest_600SemiBold: require("../assets/fonts/Onest_600SemiBold.ttf"),
  Onest_700Bold: require("../assets/fonts/Onest_700Bold.ttf"),
  Tektur_600SemiBold: require("../assets/fonts/Tektur_600SemiBold.ttf"),
  Tektur_700Bold: require("../assets/fonts/Tektur_700Bold.ttf"),
};

export const radius = { sm: 10, md: 14, lg: 18, xl: 24, pill: 999 } as const;
export const space = (n: number) => n * 4;
