import { ArrowDown, ArrowUp } from "lucide-react-native";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { playerCountry, playerName, type HigherLowerLevel } from "../levels";
import { LIVES, money, starsFromLives } from "../lib/rules";
import { color, font, radius } from "../theme";
import { Body, Button, Hint, Status, buzz } from "../ui/kit";
import type { OnEnd } from "./types";

/**
 * A chain: the top player's value is shown, guess if the next one is worth more or less.
 * Equal values count as right (same as the site). Three lives per level.
 */
export function HigherLower({ level, onEnd }: { level: HigherLowerLevel; onEnd: OnEnd }) {
  const chain = level.players;
  const steps = chain.length - 1;
  const [step, setStep] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [reveal, setReveal] = useState<null | boolean>(null);

  const a = chain[step]!;
  const b = chain[step + 1]!;

  function answer(up: boolean) {
    if (reveal !== null) return;
    const right = a.value === b.value || (up ? b.value > a.value : b.value < a.value);
    const left = right ? lives : lives - 1;
    buzz(right ? "success" : "error");
    setReveal(right);
    setLives(left);
    setTimeout(() => {
      if (left <= 0) {
        onEnd({
          won: false,
          stars: 0,
          title: "Canlar bitdi",
          detail: (
            <Body style={{ textAlign: "center" }}>
              {step + 1 - (LIVES - left)} / {steps} düzgün cavab
            </Body>
          ),
        });
        return;
      }
      if (step + 1 >= steps) {
        onEnd({
          won: true,
          stars: starsFromLives(left),
          title: left === LIVES ? "Səhvsiz!" : "Zəncir tamamlandı",
          detail: <Body style={{ textAlign: "center" }}>{steps} müqayisə · {LIVES - left} səhv</Body>,
        });
        return;
      }
      setStep((s) => s + 1);
      setReveal(null);
    }, 1100);
  }

  return (
    <View style={{ flex: 1 }}>
      <Status lives={lives} progress={`${step} / ${steps}`} />
      <View style={{ flex: 1, justifyContent: "center", gap: 12 }}>
        <PlayerCard id={a.id} club={a.club} value={money(a.value)} />
        <Text style={s.vs}>YOXSA</Text>
        <PlayerCard
          id={b.id}
          club={b.club}
          value={reveal === null ? "?" : money(b.value)}
          tone={reveal === null ? undefined : reveal ? "good" : "bad"}
        />
      </View>
      <Hint
        text={reveal === null ? "Aşağıdakı futbolçu daha baha, yoxsa daha ucuzdur?" : reveal ? "Düzdür" : "Səhv: bir can getdi"}
        tone={reveal === null ? "muted" : reveal ? "good" : "bad"}
      />
      <View style={{ flexDirection: "row", gap: 10, marginTop: 10 }}>
        <Button
          title="Aşağı"
          kind="ghost"
          icon={<ArrowDown size={18} color={color.soft} />}
          onPress={() => answer(false)}
          disabled={reveal !== null}
          style={{ flex: 1, minHeight: 58 }}
        />
        <Button
          title="Yüksək"
          icon={<ArrowUp size={18} color={color.ink} />}
          onPress={() => answer(true)}
          disabled={reveal !== null}
          style={{ flex: 1, minHeight: 58 }}
        />
      </View>
    </View>
  );
}

function PlayerCard({ id, club, value, tone }: { id: number; club: string; value: string; tone?: "good" | "bad" }) {
  const border = tone === "good" ? color.good : tone === "bad" ? color.bad : color.line;
  const country = playerCountry(id);
  return (
    <View style={[s.card, { borderColor: border }]}>
      <Text style={s.name} numberOfLines={2}>
        {playerName(id)}
      </Text>
      <Text style={s.club} numberOfLines={1}>
        {[club, country].filter(Boolean).join(" · ")}
      </Text>
      <Text style={[s.value, value === "?" && { color: color.faint }]}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    padding: 18,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    borderWidth: 1.5,
    alignItems: "center",
  },
  name: { fontFamily: font.displayHeavy, fontSize: 28, lineHeight: 30, color: color.ink, textAlign: "center" },
  club: { marginTop: 4, fontFamily: font.body, fontSize: 14, color: color.muted },
  value: { marginTop: 12, fontFamily: font.num, fontSize: 30, color: color.gold },
  vs: {
    textAlign: "center",
    fontFamily: font.displaySemi,
    fontSize: 13,
    letterSpacing: 1.4,
    color: color.faint,
  },
});
