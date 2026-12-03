import { Linking } from "react-native";
import { SITE_URL } from "./catalog";

/** Same contact and social accounts as the site (futgrid_app/src/lib/contact.js, socials.js). */
export const CONTACT_EMAIL = "futgrid.az@gmail.com";

export const SOCIALS = [
  { key: "instagram", label: "Instagram", url: "https://www.instagram.com/futgrid.az" },
  { key: "tiktok", label: "TikTok", url: "https://www.tiktok.com/@futgrid.az" },
  { key: "youtube", label: "YouTube", url: "https://www.youtube.com/@futgridaz" },
] as const;

export function openUrl(url: string) {
  void Linking.openURL(url).catch(() => {});
}

/** Opens a page of futgrid.az in the browser, e.g. openSite("/oyunlar/futbol-x0x"). */
export function openSite(path = "/") {
  openUrl(`${SITE_URL}${path}`);
}

export function writeToUs() {
  openUrl(`mailto:${CONTACT_EMAIL}`);
}
