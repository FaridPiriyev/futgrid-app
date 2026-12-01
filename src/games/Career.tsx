import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { playerName, type PathLevel } from "../levels";
import { LIVES, starsFromLives } from "../lib/rules";
import { color, font, radius } from "../theme";
import { NameSearch } from "../ui/NameSearch";
import { Body, Button, Hint, Status, buzz } from "../ui/kit";
import type { OnEnd } from "./types";

/** Three careers per level: read the clubs in order, name the player. Wrong name or "skip" costs a life. */
export function Career({ level, onEnd }: { level: PathLevel; onEnd: OnEnd }) {
  const rounds = level.rounds;
  const [round, setRound] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [message, setMessage] = useState<{ text: string; tone: "bad" | "good" } | null>(null);
  const [solved, setSolved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const current = rounds[round]!;

  function advance(livesLeft: number) {
    setBusy(true);
    setTimeout(() => {
      if (livesLeft <= 0) {
        onEnd({
          won: false,
          stars: 0,
          title: "Canlar bitdi",
          detail: <Body style={{ textAlign: "center" }}>Cavab: {playerName(current.player)}</Body>,
        });
        return;
      }
      if (round + 1 >= rounds.length) {
        onEnd({
          won: true,
          stars: starsFromLives(livesLeft),
          title: livesLeft === LIVES ? "Hamısı ilk cəhddə!" : "Səviyyə keçildi",
          detail: (
            <Body style={{ textAlign: "center" }}>{rounds.map((r) => playerName(r.player)).join(" · ")}</Body>
          ),
        });
        return;
      }
      setRound((r) => r + 1);
      setSolved(null);
      setMessage(null);
      setBusy(false);
    }, 1200);
  }

  function guess(id: number, name: string) {
    if (busy) return;
    if (id === current.player) {
      buzz("success");
      setSolved(name);
      setMessage({ text: "Düzdür!", tone: "good" });
      advance(lives);
      return;
    }
    buzz("error");
    const left = lives - 1;
    setLives(left);
    setMessage({ text: `${name} deyil`, tone: "bad" });
    if (left <= 0) advance(0);
  }

  function skip() {
    if (busy) return;
    const left = lives - 1;
    setLives(left);
    setSolved(playerName(current.player));
    setMessage({ text: "Keçdin: bir can getdi", tone: "bad" });
    advance(left);
  }

  return (
    <View style={{ flex: 1 }}>
      <Status lives={lives} progress={`${round + 1} / ${rounds.length}`} />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingVertical: 12 }} keyboardShouldPersistTaps="handled">
        <View style={s.path}>
          {current.path.map((club, i) => (
            <View key={`${club}-${i}`} style={s.step}>
              <View style={s.rail}>
                <View style={[s.dot, i === current.path.length - 1 && { backgroundColor: color.gold }]} />
                {i < current.path.length - 1 ? <View style={s.line} /> : null}
              </View>
              <Text style={s.club} numberOfLines={1}>
                {club}
              </Text>
            </View>
          ))}
        </View>
        {solved ? (
          <Text style={s.answer}>{solved}</Text>
        ) : null}
      </ScrollView>
      <Hint text={message?.text ?? "Bu klubların hamısında oynayan kimdir?"} tone={message?.tone ?? "muted"} />
      {busy ? null : (
        <View style={{ gap: 8, marginTop: 8 }}>
          <NameSearch onPick={(entry) => guess(entry.id, entry.name)} />
          <Button title="Bilmirəm" kind="ghost" onPress={skip} style={{ minHeight: 44 }} />
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  path: {
    padding: 16,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  step: { flexDirection: "row", alignItems: "stretch", gap: 12, minHeight: 38 },
  rail: { width: 12, alignItems: "center" },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 6, backgroundColor: color.accent },
  line: { flex: 1, width: 2, backgroundColor: color.deep, marginVertical: 2 },
  club: { flex: 1, fontFamily: font.display, fontSize: 19, color: color.ink, paddingBottom: 12 },
  answer: {
    marginTop: 14,
    textAlign: "center",
    fontFamily: font.displayHeavy,
    fontSize: 28,
    color: color.gold,
  },
});
