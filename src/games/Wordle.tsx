import { Delete } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";
import { playerName, wordleDict, type WordleLevel } from "../levels";
import { WORDLE_TRIES, caps, evaluate, wordleStars, type Mark } from "../lib/rules";
import { color, font, radius } from "../theme";
import { Body, Hint, Status, buzz, tap } from "../ui/kit";
import type { OnEnd } from "./types";

const KEYS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
const GAP = 6;
const KEY_H = 52;
const KEYBOARD_H = KEY_H * 3 + GAP * 2;

const tint: Record<Mark, string> = { hit: color.good, near: color.gold, miss: color.deep };

export function Wordle({ level, onEnd }: { level: WordleLevel; onEnd: OnEnd }) {
  const word = level.word;
  const [guesses, setGuesses] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const [hint, setHint] = useState<string | null>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const done = guesses.includes(word) || guesses.length >= WORDLE_TRIES;

  const marks = useMemo(() => guesses.map((guess) => evaluate(guess, word)), [guesses, word]);
  // Best colour seen for each letter, for the keyboard.
  const keyMarks = useMemo(() => {
    const rank: Record<Mark, number> = { miss: 0, near: 1, hit: 2 };
    const out: Record<string, Mark> = {};
    guesses.forEach((guess, g) =>
      [...guess].forEach((char, i) => {
        const mark = marks[g]![i]!;
        if (!out[char] || rank[mark] > rank[out[char]!]) out[char] = mark;
      }),
    );
    return out;
  }, [guesses, marks]);

  // Tiles fill the space above the keyboard but never push it off screen.
  const tile = Math.floor(
    Math.max(
      28,
      Math.min(
        58,
        (box.w - GAP * (word.length - 1)) / word.length,
        (box.h - KEYBOARD_H - 40 - GAP * (WORDLE_TRIES - 1)) / WORDLE_TRIES,
      ),
    ),
  );

  function press(key: string) {
    if (done) return;
    setHint(null);
    if (key === "back") return setTyped((t) => t.slice(0, -1));
    if (key === "enter") return submit();
    if (typed.length < word.length) {
      tap();
      setTyped((t) => t + key);
    }
  }

  function submit() {
    if (typed.length < word.length) {
      buzz("error");
      return setHint(`${word.length} hərf lazımdır`);
    }
    if (!wordleDict().has(typed)) {
      buzz("error");
      return setHint("Belə soyad futbolçu siyahısında yoxdur");
    }
    const next = [...guesses, typed];
    setGuesses(next);
    setTyped("");
    const name = playerName(level.player);
    if (typed === word) {
      buzz("success");
      setTimeout(
        () => onEnd({ won: true, stars: wordleStars(next.length), title: name, detail: <Body style={s.center}>{next.length} cəhddə tapdın</Body> }),
        700,
      );
    } else if (next.length >= WORDLE_TRIES) {
      buzz("error");
      setTimeout(
        () =>
          onEnd({
            won: false,
            stars: 0,
            title: "Bu dəfə alınmadı",
            detail: <Body style={s.center}>Cavab: {name}</Body>,
          }),
        700,
      );
    }
  }

  const rows = Array.from({ length: WORDLE_TRIES }, (_, r) => {
    if (r < guesses.length) return { letters: guesses[r]!, marks: marks[r] };
    if (r === guesses.length) return { letters: typed, marks: undefined };
    return { letters: "", marks: undefined };
  });

  return (
    <View style={{ flex: 1 }}>
      <Status progress={`${guesses.length} / ${WORDLE_TRIES}`} />
      <Text style={s.lead}>{caps(`Futbolçunun soyadı · ${word.length} hərf`)}</Text>
      <View style={{ flex: 1 }} onLayout={(e: LayoutChangeEvent) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        <View style={[s.board, { gap: GAP }]}>
          {rows.map((row, r) => (
            <View key={r} style={{ flexDirection: "row", gap: GAP }}>
              {Array.from({ length: word.length }, (_, i) => {
                const char = row.letters[i] ?? "";
                const mark = row.marks?.[i];
                return (
                  <View
                    key={i}
                    style={[
                      s.tile,
                      { width: tile, height: tile },
                      mark ? { backgroundColor: tint[mark], borderColor: tint[mark] } : char ? s.typed : null,
                    ]}
                  >
                    <Text style={[s.char, { fontSize: tile * 0.5 }, (mark === "near" || mark === "hit") && { color: color.onGold }]}>
                      {char.toUpperCase()}
                    </Text>
                  </View>
                );
              })}
            </View>
          ))}
        </View>
        <Hint text={hint} tone="bad" />
        <View style={{ gap: GAP, marginTop: "auto" }}>
          {KEYS.map((row, r) => (
            <View key={row} style={{ flexDirection: "row", gap: GAP, justifyContent: "center" }}>
              {r === 2 ? <Key label="YOXLA" wide onPress={() => press("enter")} accent /> : null}
              {[...row].map((char) => (
                <Key key={char} label={char.toUpperCase()} mark={keyMarks[char]} onPress={() => press(char)} />
              ))}
              {r === 2 ? (
                <Key label="Sil" wide icon onPress={() => press("back")} />
              ) : null}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

function Key({
  label,
  onPress,
  mark,
  wide,
  accent,
  icon,
}: {
  label: string;
  onPress: () => void;
  mark?: Mark;
  wide?: boolean;
  accent?: boolean;
  icon?: boolean;
}) {
  // Letters ruled out go dark, so the keys still in play stand out.
  const bg = accent ? color.accent : mark === "miss" ? color.page2 : mark ? tint[mark] : color.deep;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={icon ? "Sil" : label}
      onPress={onPress}
      style={({ pressed }) => [s.key, { backgroundColor: bg, flex: wide ? 1.5 : 1 }, pressed && { opacity: 0.7 }]}
    >
      {icon ? (
        <Delete size={20} color={color.ink} />
      ) : (
        <Text
          style={[
            s.keyText,
            wide && { fontSize: 13 },
            (mark === "near" || mark === "hit") && { color: color.onGold },
            mark === "miss" && { color: color.dim },
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  lead: {
    marginTop: 6,
    textAlign: "center",
    fontFamily: font.displaySemi,
    fontSize: 14,
    letterSpacing: 1.2,
    color: color.muted,
  },
  board: { alignItems: "center", marginTop: 12 },
  tile: {
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: color.lineStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  typed: { borderColor: color.muted, backgroundColor: color.cell },
  char: { fontFamily: font.num, color: color.ink },
  key: { height: KEY_H, borderRadius: 8, alignItems: "center", justifyContent: "center", maxWidth: 40 * 1.6 },
  keyText: { fontFamily: font.display, fontSize: 18, color: color.ink },
  center: { textAlign: "center" },
});
