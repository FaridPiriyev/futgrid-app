import { imageUrl } from "../api";
import type { GameData, RawPlayer } from "../core";

/** What the game screens show about a player, from the game data. */

export const POSITION_NAME: Record<string, string> = {
  GK: "Qapıçı",
  DF: "Müdafiəçi",
  MF: "Yarımmüdafiəçi",
  FW: "Hücumçu",
};

export function clubOf(data: GameData, player: RawPlayer): { name: string; logo: string | null } | null {
  const club = player.current_club_id ? data.clubsById.get(player.current_club_id) : undefined;
  if (club) return { name: club.name, logo: imageUrl(club.logo_url) };
  if (player.current_club_name) return { name: player.current_club_name, logo: null };
  return null;
}

export function countryOf(data: GameData, player: RawPlayer): { name: string; flag: string } | null {
  const code = player.nationality_code;
  if (!code) return null;
  const info = data.countriesByCode.get(code);
  return { name: String(info?.name ?? info?.name_en ?? code), flag: String(info?.flag ?? "") };
}

export const photoOf = (player: RawPlayer): string | null =>
  imageUrl(typeof player.photo_url === "string" ? player.photo_url : null);
