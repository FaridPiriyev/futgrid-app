import { Trophy, UserRound, X } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { playerName, type XoxCategory, type XoxLevel } from "../levels";
import { LIVES, completedLine, starsFromLives } from "../lib/rules";
import { color, font, radius } from "../theme";
import { NameSearch } from "../ui/NameSearch";
import { Body, Hint, Status, buzz, tap } from "../ui/kit";
import type { OnEnd } from "./types";

const surname = (name: string) => name.split(" ").slice(-1)[0] ?? name;

/**
 * Solo X0X: tap a cell, name a player who fits both its row and its column. Fill any line
 * of three to win. A wrong name costs a life; a player can be used once.
 */
export function Xox({ level, onEnd }: { level: XoxLevel; onEnd: OnEnd }) {
  const [filled, setFilled] = useState<Record<number, number>>({});
  const [active, setActive] = useState<number | null>(null);
  const [lives, setLives] = useState(LIVES);
  const [line, setLine] = useState<readonly number[] | null>(null);
  const [message, setMessage] = useState<{ text: string; tone: "bad" | "good" } | null>(null);
  const used = new Set(Object.values(filled));
  const over = Boolean(line) || lives <= 0;

  function guess(id: number, name: string) {
    if (active === null || over) return;
    const ok = level.cells[active]?.includes(id);
    if (!ok) {
      buzz("error");
      const left = lives - 1;
      setLives(left);
      setMessage({ text: `${name} bu xanaya uyğun deyil`, tone: "bad" });
      if (left <= 0) {
        setActive(null);
        const examples = level.cells[active]!.slice(0, 3).map(playerName).join(", ");
        setTimeout(
          () =>
            onEnd({
              won: false,
              stars: 0,
              title: "Canlar bitdi",
              detail: <Body style={{ textAlign: "center" }}>Bu xanaya uyğun idi: {examples}</Body>,
            }),
          900,
        );
      }
      return;
    }
    buzz("success");
    const next = { ...filled, [active]: id };
    setFilled(next);
    setActive(null);
    setMessage({ text: `${name} ✓`, tone: "good" });
    const done = completedLine(new Set(Object.keys(next).map(Number)));
    if (done) {
      setLine(done);
      setTimeout(
        () =>
          onEnd({
            won: true,
            stars: starsFromLives(lives),
            title: lives === LIVES ? "Səhvsiz xətt!" : "Xətt tamamlandı",
            detail: (
              <Body style={{ textAlign: "center" }}>{done.map((cell) => playerName(next[cell]!)).join(" · ")}</Body>
            ),
          }),
        1000,
      );
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <Status lives={lives} progress={`${Object.keys(filled).length} / 9`} />
      <View style={s.grid}>
        <View style={s.row}>
          <View style={s.corner} />
          {level.cols.map((c, i) => (
            <Head key={i} category={c} />
          ))}
        </View>
        {level.rows.map((r, ri) => (
          <View key={ri} style={s.row}>
            <Head category={r} />
            {level.cols.map((_, ci) => {
              const cell = ri * 3 + ci;
              const id = filled[cell];
              const isActive = active === cell;
              const inLine = line?.includes(cell);
              return (
                <Pressable
                  key={ci}
                  disabled={over || id !== undefined}
                  accessibilityRole="button"
                  accessibilityLabel={id !== undefined ? playerName(id) : `${r.label} və ${level.cols[ci]!.label}`}
                  onPress={() => {
                    tap();
                    setActive(isActive ? null : cell);
                    setMessage(null);
                  }}
                  style={[s.cell, id !== undefined && s.cellFilled, isActive && s.cellActive, inLine && s.cellLine]}
                >
                  {id !== undefined ? (
                    <Text style={s.cellName} numberOfLines={2} adjustsFontSizeToFit>
                      {surname(playerName(id))}
                    </Text>
                  ) : (
                    <Text style={s.cellCount}>{level.cells[cell]!.length}</Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <Hint
        text={message?.text ?? (active === null ? "Xanaya toxun, sonra futbolçunu yaz" : null)}
        tone={message?.tone ?? "muted"}
      />
      {active !== null && !over ? (
        // Docked at the bottom over the grid, so the suggestions can open upwards.
        <View style={s.dock}>
          <View style={s.askRow}>
            <Text style={s.ask} numberOfLines={2}>
              {level.rows[Math.floor(active / 3)]!.label} + {level.cols[active % 3]!.label}
            </Text>
            <Pressable accessibilityLabel="Bağla" hitSlop={10} onPress={() => setActive(null)}>
              <X size={20} color={color.muted} />
            </Pressable>
          </View>
          <NameSearch autoFocus exclude={used} onPick={(entry) => guess(entry.id, entry.name)} />
        </View>
      ) : null}
    </View>
  );
}

function Head({ category }: { category: XoxCategory }) {
  return (
    <View style={s.head}>
      {category.type === "country" && category.flag ? <Text style={s.flag}>{category.flag}</Text> : null}
      {category.type === "trophy" ? <Trophy size={14} color={color.gold} /> : null}
      {category.type === "coach" ? <UserRound size={14} color={color.accentHi} /> : null}
      <Text style={s.headText} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75}>
        {category.label}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  grid: { marginTop: 10, gap: 6 },
  row: { flexDirection: "row", gap: 6 },
  corner: { flex: 1 },
  head: { flex: 1, minHeight: 56, alignItems: "center", justifyContent: "center", gap: 2, paddingHorizontal: 2 },
  headText: { fontFamily: font.display, fontSize: 14, lineHeight: 16, color: color.soft, textAlign: "center" },
  flag: { fontSize: 18 },
  cell: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: radius.md,
    backgroundColor: color.cell,
    borderWidth: 1,
    borderColor: color.line,
    alignItems: "center",
    justifyContent: "center",
    padding: 4,
  },
  cellFilled: { backgroundColor: color.accentSoft, borderColor: color.accent },
  cellActive: { borderColor: color.gold, borderWidth: 2 },
  cellLine: { backgroundColor: color.goldSoft, borderColor: color.gold },
  cellName: { fontFamily: font.displayHeavy, fontSize: 17, color: color.ink, textAlign: "center" },
  cellCount: { fontFamily: font.numSemi, fontSize: 12, color: color.dim },
  dock: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 10,
    backgroundColor: color.page,
    borderTopWidth: 1,
    borderTopColor: color.line,
  },
  askRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  ask: { flex: 1, textAlign: "center", fontFamily: font.display, fontSize: 16, color: color.gold },
});
