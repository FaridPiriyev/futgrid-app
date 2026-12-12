import { useEffect, useRef, useState } from "react";
import type { FamousMatch } from "../../src/core";
import { useGameData } from "../../src/data/gameData";
import { LineupFilters, LineupGame, MatchList, loadFilter, pickRandom, saveFilter } from "../../src/games/lineups/Game";
import { gamesOf, type Filter, type Side } from "../../src/games/lineups/logic";
import { SetupScreen } from "../../src/games/shared/kit";
import { play } from "../../src/lib/sound";

/** Heyəti xatırla: years and tournaments, then a random match or one from the list. */

type Game = { match: FamousMatch; sides: Side[]; key: string };

export default function HeyetScreen() {
  const gameData = useGameData();
  const [filter, setFilter] = useState<Filter | null>(null);
  const [stage, setStage] = useState<"setup" | "list" | "game">("setup");
  const [game, setGame] = useState<Game | null>(null);
  const [round, setRound] = useState(0);
  const data = gameData.status === "ready" ? gameData.data : null;
  const active = filter ?? (data ? loadFilter(data) : { decades: [], kinds: [] });

  const change = (f: Filter) => {
    setFilter(f);
    saveFilter(f);
  };
  const random = () => {
    if (!data) return;
    const next = pickRandom(data, active, game?.key);
    if (!next) return;
    setGame(next);
    setRound((r) => r + 1);
    setStage("game");
  };

  // The site's whistle when the page switches from the setup to the game.
  const wasGame = useRef(false);
  useEffect(() => {
    if (stage === "game" && !wasGame.current) play("whistle");
    wasGame.current = stage === "game";
  }, [stage]);

  if (data && stage === "game" && game) {
    return <LineupGame key={round} match={game.match} sides={game.sides} onNext={random} onList={() => setStage("list")} />;
  }
  if (data && stage === "list") {
    return (
      <MatchList
        data={data}
        filter={active}
        onBack={() => setStage("setup")}
        onRandom={random}
        onPick={(match, sides) => {
          setGame({ match, sides, key: `${match.id}:${sides.join(",")}` });
          setRound((r) => r + 1);
          setStage("game");
        }}
      />
    );
  }

  const count = data ? gamesOf(data, active).length : 0;
  return (
    <SetupScreen
      title="Heyəti xatırla"
      image={require("../../assets/images/game7.webp")}
      line="Məşhur oyunun heyətini xatırla: 11 oyunçunun hamısını yaz. Soyadı kifayətdir."
      record={{ label: "Oyunlar", value: String(count) }}
      sections={[]}
      bottom={data ? <LineupFilters data={data} filter={active} onChange={change} /> : null}
      hint={count ? "Başla: təsadüfi oyun · Oyunu özün seçmək üçün aşağıdakı düymə" : "Ən azı bir il və bir turnir seç"}
      dataState={gameData}
      startDisabled={Boolean(data) && !count}
      onStart={random}
      extraAction={count ? { title: "Oyunu özün seç", onPress: () => setStage("list") } : undefined}
    />
  );
}
