import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { playerName, type PathLevel } from "../levels";
import { LIVES, sameOrder, starsFromLives } from "../lib/rules";
import { color, font, radius } from "../theme";
import { Body, Button, Hint, Status, buzz, tap } from "../ui/kit";
import type { OnEnd } from "./types";

/** Same order every time a level is opened, never already solved. */
function shuffled(path: string[], seed: number): number[] {
  const order = path.map((_, i) => i);
  let x = seed * 9301 + 49297;
  for (let i = order.length - 1; i > 0; i--) {
    x = (x * 9301 + 49297) % 233280;
    const j = Math.floor((x / 233280) * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  if (order.every((v, i) => path[v] === path[i])) order.push(order.shift()!);
  return order;
}

/**
 * Two players per level. Tap the clubs in career order; "Yoxla" checks. Clubs already in the
 * right place stay locked after a check, the rest go back. A wrong check costs a life.
 */
export function ClubOrder({ level, onEnd }: { level: PathLevel; onEnd: OnEnd }) {
  const [round, setRound] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const current = level.rounds[round]!;
  const pool = useMemo(() => shuffled(current.path, level.n * 7 + round), [current, level.n, round]);
  const [picked, setPicked] = useState<number[]>([]);
  const [locked, setLocked] = useState<Set<number>>(new Set());
  const [message, setMessage] = useState<{ text: string; tone: "bad" | "good" } | null>(null);
  const [busy, setBusy] = useState(false);

  const size = current.path.length;
  const used = new Set(picked);

  // `picked[i]` is the club index in slot i; -1 is an empty slot between filled ones.
  function choose(index: number) {
    if (busy || used.has(index)) return;
    const gap = picked.indexOf(-1);
    if (gap < 0 && picked.length >= size) return;
    tap();
    setPicked((p) => (gap >= 0 ? p.map((v, i) => (i === gap ? index : v)) : [...p, index]));
    setMessage(null);
  }

  function unpick(slot: number) {
    if (busy || locked.has(slot)) return;
    tap();
    setPicked((p) => trimEnd(p.map((v, i) => (i === slot ? -1 : v))));
  }

  function check() {
    const names = picked.map((i) => current.path[i]!);
    if (sameOrder(names, current.path)) {
      buzz("success");
      setMessage({ text: "Düzdür!", tone: "good" });
      setBusy(true);
      setTimeout(() => {
        if (round + 1 >= level.rounds.length) {
          onEnd({
            won: true,
            stars: starsFromLives(lives),
            title: lives === LIVES ? "Səhvsiz!" : "Səviyyə keçildi",
            detail: <Body style={{ textAlign: "center" }}>{level.rounds.map((r) => playerName(r.player)).join(" · ")}</Body>,
          });
          return;
        }
        setRound((r) => r + 1);
        setPicked([]);
        setLocked(new Set());
        setMessage(null);
        setBusy(false);
      }, 1000);
      return;
    }
    buzz("error");
    const left = lives - 1;
    setLives(left);
    if (left <= 0) {
      setBusy(true);
      setTimeout(
        () =>
          onEnd({
            won: false,
            stars: 0,
            title: "Canlar bitdi",
            detail: <Body style={{ textAlign: "center" }}>Düz sıra: {current.path.join(" → ")}</Body>,
          }),
        900,
      );
      return;
    }
    // Lock what is right, return the rest.
    const right = new Set(names.map((name, i) => (name === current.path[i] ? i : -1)).filter((i) => i >= 0));
    const keep = picked.map((value, i) => (right.has(i) ? value : -1));
    setLocked(right);
    setPicked(trimEnd(keep));
    setMessage({ text: `${right.size} / ${size} yerində. Bir can getdi`, tone: "bad" });
  }

  // Slots shown in order; locked ones keep their position.
  const slots = Array.from({ length: size }, (_, i) => {
    const value = picked[i];
    return value === undefined || value < 0 ? undefined : value;
  });

  return (
    <View style={{ flex: 1 }}>
      <Status lives={lives} progress={`${round + 1} / ${level.rounds.length}`} />
      <Text style={s.player}>{playerName(current.player)}</Text>
      <Text style={s.lead}>Klubları ilk klubdan sonuncuya düz</Text>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 8, paddingVertical: 12 }}>
        {slots.map((value, i) => (
          <Pressable
            key={i}
            onPress={() => value !== undefined && unpick(i)}
            style={[s.slot, value !== undefined && s.filled, locked.has(i) && s.right]}
          >
            <Text style={s.slotN}>{i + 1}</Text>
            <Text style={[s.slotText, value === undefined && { color: color.dim }]} numberOfLines={1}>
              {value === undefined ? "—" : current.path[value]}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={s.pool}>
        {pool.map((index) =>
          used.has(index) ? null : (
            <Pressable
              key={index}
              accessibilityRole="button"
              onPress={() => choose(index)}
              style={({ pressed }) => [s.chip, pressed && { backgroundColor: color.cellHi }]}
            >
              <Text style={s.chipText}>{current.path[index]}</Text>
            </Pressable>
          ),
        )}
      </View>
      <Hint text={message?.text ?? null} tone={message?.tone ?? "muted"} />
      <Button title="Yoxla" onPress={check} disabled={busy || picked.length < size || picked.includes(-1)} style={{ marginTop: 6 }} />
    </View>
  );
}

/** Drops empty slots at the end, so the next pick fills the first free slot. */
function trimEnd(list: number[]): number[] {
  const last = list.reduce((max, value, i) => (value >= 0 ? i : max), -1);
  return list.slice(0, last + 1);
}

const s = StyleSheet.create({
  player: { marginTop: 8, fontFamily: font.displayHeavy, fontSize: 28, color: color.ink, textAlign: "center" },
  lead: { marginTop: 2, fontFamily: font.body, fontSize: 14, color: color.muted, textAlign: "center" },
  slot: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: color.lineStrong,
  },
  filled: { borderStyle: "solid", backgroundColor: color.surface, borderColor: color.line },
  right: { borderColor: color.good, backgroundColor: color.goodSoft },
  slotN: { width: 20, fontFamily: font.num, fontSize: 15, color: color.faint },
  slotText: { flex: 1, fontFamily: font.display, fontSize: 18, color: color.ink },
  pool: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" },
  chip: {
    paddingHorizontal: 14,
    height: 42,
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.cell,
    borderWidth: 1,
    borderColor: color.accent,
  },
  chipText: { fontFamily: font.display, fontSize: 16, color: color.ink },
});
