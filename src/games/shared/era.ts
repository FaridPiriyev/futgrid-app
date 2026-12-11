import { createGameData, type GameData } from "../../core";

const active = new WeakMap<GameData, GameData>();

/** "Aktiv": only players still playing (the site's datasetFor); "all": everyone, legends too. */
export function datasetFor(data: GameData, era: string): GameData {
  if (era === "all") return data;
  let out = active.get(data);
  if (!out) {
    out = createGameData({
      clubs: data.clubs,
      players: data.players.filter((p) => p.is_active !== false),
      trophies: data.trophies,
      countries: data.countries,
      coaches: data.coaches,
      famousMatches: data.famousMatches,
    });
    active.set(data, out);
  }
  return out;
}
