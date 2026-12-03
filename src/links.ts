import { Linking } from "react-native";

/** Contact and social accounts. */
export const CONTACT_EMAIL = "futgrid.az@gmail.com";

export const SOCIALS = [
  { key: "instagram", label: "Instagram", url: "https://www.instagram.com/futgrid.az" },
  { key: "tiktok", label: "TikTok", url: "https://www.tiktok.com/@futgrid.az" },
  { key: "youtube", label: "YouTube", url: "https://www.youtube.com/@futgridaz" },
] as const;

export function openUrl(url: string) {
  void Linking.openURL(url).catch(() => {});
}

export function writeToUs() {
  openUrl(`mailto:${CONTACT_EMAIL}`);
}
