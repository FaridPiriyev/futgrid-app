import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useCallback, useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";
import { Career } from "../../../src/games/Career";
import { ClubOrder } from "../../../src/games/ClubOrder";
import { HigherLower } from "../../../src/games/HigherLower";
import { Wordle } from "../../../src/games/Wordle";
import { Xox } from "../../../src/games/Xox";
import { CHAPTERS, LEVELS, gameInfo, type GameKey } from "../../../src/levels";
import { isUnlocked } from "../../../src/lib/rules";
import { useProgress } from "../../../src/progress";
import { BackHeader, Label, ResultSheet, Screen } from "../../../src/ui/kit";

import type { LevelEnd } from "../../../src/games/types";

export default function Play() {
  const params = useLocalSearchParams<{ game: string; level: string }>();
  const game = gameInfo(String(params.game));
  const n = Number(params.level);
  const { stars, finish } = useProgress();
  const [end, setEnd] = useState<LevelEnd | null>(null);
  const [round, setRound] = useState(0);

  const onEnd = useCallback(
    (result: LevelEnd) => {
      if (game) finish(game.key, n, result.won ? result.stars : 0);
      setEnd(result);
    },
    [game, n, finish],
  );

  if (!game || !Number.isInteger(n) || n < 1 || n > LEVELS[game.key].length) return <Redirect href="/" />;
  if (!isUnlocked(stars[game.key], n)) return <Redirect href={`/game/${game.key}`} />;

  const key = game.key as GameKey;
  const chapter = CHAPTERS.find((c) => n >= c.from && n <= c.to)?.title ?? "";
  const id = `${key}-${n}-${round}`;
  const level = n - 1;
  let screen: ReactNode;
  switch (key) {
    case "wordle":
      screen = <Wordle key={id} level={LEVELS.wordle[level]!} onEnd={onEnd} />;
      break;
    case "higherLower":
      screen = <HigherLower key={id} level={LEVELS.higherLower[level]!} onEnd={onEnd} />;
      break;
    case "career":
      screen = <Career key={id} level={LEVELS.career[level]!} onEnd={onEnd} />;
      break;
    case "clubOrder":
      screen = <ClubOrder key={id} level={LEVELS.clubOrder[level]!} onEnd={onEnd} />;
      break;
    case "xox":
      screen = <Xox key={id} level={LEVELS.xox[level]!} onEnd={onEnd} />;
      break;
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <BackHeader title={`Səviyyə ${n}`} right={<Label>{chapter}</Label>} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
      >
        <View style={{ flex: 1 }}>{screen}</View>
      </KeyboardAvoidingView>
      <ResultSheet
        visible={Boolean(end)}
        won={Boolean(end?.won)}
        stars={end?.stars ?? 0}
        title={end?.title ?? ""}
        detail={end?.detail}
        hasNext={n < LEVELS[key].length}
        onNext={() => {
          setEnd(null);
          router.replace(`/game/${key}/${n + 1}`);
        }}
        onRetry={() => {
          setEnd(null);
          setRound((r) => r + 1);
        }}
        onMap={() => {
          setEnd(null);
          router.back();
        }}
      />
    </Screen>
  );
}
