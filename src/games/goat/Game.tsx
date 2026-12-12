import { Check, Crown, RotateCcw, Settings2, Undo2 } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { request } from "../../api";
import type { GameData } from "../../core";
import { caps } from "../../lib/text";
import { color, font } from "../../theme";
import { buzz, tap } from "../../ui/kit";
import { useReduceMotion } from "../wordle/Board";
import { countryEmoji, countryLabel } from "../shared/labels";
import { BarButton, GameHeader, k } from "../shared/kit";
import { saveResult } from "./history";
import { matchesIn, pairOf, photoIndex, pick, roundName, standings, startBracket, type Bracket, type Standings } from "./logic";
import type { GoatPlayer } from "./players";
import { ShareButton } from "../../share/ShareButton";
import { play } from "../../lib/sound";

/**
 * Tarixin ən yaxşısı, as on the site (components/games/goat): two legends at a time, tap the
 * better one; the winner goes on. "Geri al" undoes the last pick.
 */

const DELAY = 450;
const POS_SHORT: Record<string, string> = { GK: "QAP", DF: "MÜD", MF: "YAR", FW: "HÜC" };
const SIDE = {
  left: { ring: color.accent, label: color.accent, text: color.ink },
  right: { ring: "#ffd600", label: "#ffd600", text: "#1a1400" },
} as const;

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

/** The photos in order; the next one when a photo fails; initials and the flag when none loads. */
export function Portrait({ player, photos, data, compact = false }: { player: GoatPlayer; photos: string[]; data: GameData; compact?: boolean }) {
  const key = photos.join("|");
  const [failed, setFailed] = useState({ key: "", n: 0 });
  const n = failed.key === key ? failed.n : 0;
  const src = photos[n];
  const flag = countryEmoji(data, player.code);
  if (src) {
    return (
      <Image
        key={src}
        source={{ uri: src }}
        onError={() => setFailed({ key, n: n + 1 })}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
      />
    );
  }
  return (
    <View style={[StyleSheet.absoluteFill, g.noPhoto]}>
      {compact ? (
        <Text style={{ fontSize: 18 }}>{flag}</Text>
      ) : (
        <>
          <Text style={g.noPhotoText}>{initialsOf(player.name)}</Text>
          <Text style={{ fontSize: 44 }}>{flag}</Text>
        </>
      )}
    </View>
  );
}

function GoatCard({ player, photos, data, side, state, onPick, width }: { player: GoatPlayer; photos: string[]; data: GameData; side: "left" | "right"; state: "won" | "lost" | null; onPick: () => void; width: number }) {
  const s = SIDE[side];
  const reduceMotion = useReduceMotion();
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (state !== "won") return;
    pop.setValue(reduceMotion ? 1 : 0);
    if (!reduceMotion) Animated.spring(pop, { toValue: 1, friction: 5, tension: 160, useNativeDriver: true }).start();
  }, [state, pop, reduceMotion]);
  const height = Math.round(width * 1.38);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={player.name}
      disabled={Boolean(state)}
      onPress={onPick}
      style={({ pressed }) => [
        g.card,
        { width, height, borderColor: state === "won" ? s.ring : "rgba(255,255,255,0.1)" },
        state === "lost" && { opacity: 0.35, transform: [{ scale: 0.95 }] },
        state === "won" && { transform: [{ scale: 1.03 }] },
        pressed && !state && { transform: [{ translateY: -3 }] },
      ]}
    >
      <Portrait player={player} photos={photos} data={data} />
      <View style={g.shade} />
      <View style={[g.tags, side === "left" ? { left: 8 } : { right: 8 }]}>
        <View style={g.flagTag}>
          <Text style={{ fontSize: 12 }}>{countryEmoji(data, player.code)}</Text>
        </View>
        <View style={g.posTag}>
          <Text style={g.posTagText}>{POS_SHORT[player.pos] ?? player.pos}</Text>
        </View>
      </View>
      {state === "won" ? (
        <Animated.View style={[g.check, { transform: [{ scale: pop }] }]}>
          <Check size={34} color="#fff" strokeWidth={3.5} />
        </Animated.View>
      ) : null}
      <View style={[g.nameTag, { backgroundColor: s.label }, side === "left" ? { left: 0 } : { right: 0 }]}>
        <Text style={[g.nameText, { color: s.text }]} numberOfLines={2}>
          {caps(player.name)}
        </Text>
      </View>
    </Pressable>
  );
}

function Chip({ player, photos, data, gold }: { player: GoatPlayer; photos: string[]; data: GameData; gold?: boolean }) {
  return (
    <View style={[g.chip, gold && { borderColor: "rgba(255,214,0,0.6)", backgroundColor: "rgba(255,214,0,0.08)" }]}>
      <View style={g.chipFace}>
        <Portrait player={player} photos={photos} data={data} compact />
      </View>
      <Text style={g.chipName} numberOfLines={1}>
        {caps(player.name)}
      </Text>
      <Text style={{ fontSize: 15 }}>{countryEmoji(data, player.code)}</Text>
    </View>
  );
}

function Result({ result, size, photos, data, onAgain, onSettings }: { result: Standings; size: number; photos: Map<string, string[]>; data: GameData; onAgain: () => void; onSettings: () => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [bob, reduceMotion]);
  const { champion, final, semi, quarter } = result;
  const runnerUp = final[0];
  const w = Math.min(width - 64, 320);
  return (
    <View style={k.screen}>
      <GameHeader title="Tarixin ən yaxşısı" />
      <ScrollView contentContainerStyle={[g.body, { paddingBottom: 24 }]} showsVerticalScrollIndicator={false}>
        <View style={{ alignItems: "center", marginTop: 30 }}>
          <Animated.View style={[g.crown, { transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }) }] }]}>
            <Crown size={28} color="#1a1400" />
          </Animated.View>
          <View style={[g.champ, { width: w, height: Math.round(w * 1.25) }]}>
            <Portrait player={champion} photos={photos.get(champion.id) ?? []} data={data} />
            <View style={g.shade} />
            <View style={g.champName}>
              <Text style={g.champNameText} numberOfLines={2}>
                {caps(champion.name)}
              </Text>
            </View>
          </View>
        </View>
        <Text style={g.eyebrow}>{size} OYUNÇU ARASINDAN</Text>
        <Text style={g.resultTitle}>SƏNİN TARİXİN ƏN YAXŞISI</Text>
        <Text style={g.resultSub}>Finalda {runnerUp?.name ?? "—"} məğlub oldu.</Text>
        {semi.length > 0 ? (
          <>
            <Text style={g.groupTitle}>FİNAL VƏ YARIMFİNAL</Text>
            <View style={{ gap: 6 }}>
              {[...final, ...semi].map((p) => (
                <Chip key={p.id} player={p} photos={photos.get(p.id) ?? []} data={data} gold={final.includes(p)} />
              ))}
            </View>
          </>
        ) : null}
        {quarter.length > 0 ? (
          <>
            <Text style={g.groupTitle}>ÇEYRƏK FİNAL</Text>
            <View style={{ gap: 6 }}>
              {quarter.map((p) => (
                <Chip key={p.id} player={p} photos={photos.get(p.id) ?? []} data={data} />
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>
      <View style={[g.bar, { paddingBottom: insets.bottom + 12 }]}>
        <ShareButton
          compact
          data={{
            kind: "solo",
            game: "goat",
            chip: `${size} ƏFSANƏ ARASINDAN`,
            verdict: "MƏNİM GOAT-UM",
            score: caps(champion.name),
            line: runnerUp ? `Finalda ${runnerUp.name} məğlub oldu. Sən kimi seçərdin?` : "Sən kimi seçərdin?",
            stats: [
              { value: String(size - 1), label: "seçim", tone: "gold" },
              { value: String(size), label: "əfsanə" },
            ],
            text: `Mənim tarixin ən yaxşısı: ${champion.name} 👑 Sən kimi seçərdin?`,
          }}
        />
        <View style={{ flexDirection: "row", gap: 10, marginTop: 10 }}>
          <BarButton title="Yenidən oyna" onPress={onAgain} icon={<RotateCcw size={18} color={color.ink} />} style={{ flex: 1 }} />
          <BarButton title="Parametrlər" onPress={onSettings} icon={<Settings2 size={18} color={color.ink} />} style={g.ghost} />
        </View>
      </View>
    </View>
  );
}

export function GoatGame({ data, size, onSettings }: { data: GameData; size: number; onSettings: () => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const photos = useMemo(() => photoIndex(data), [data]);
  const [state, setState] = useState<Bracket>(() => startBracket(size));
  const [history, setHistory] = useState<Bracket[]>([]);
  const [chosen, setChosen] = useState<string | null>(null);
  const [result, setResult] = useState<Standings | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const picks = useRef<{ winner: string; loser: string }[]>([]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  // Load the next pair's photos in advance.
  useEffect(() => {
    if (state.champion) return;
    const nextIndex = state.index + 1;
    const next = nextIndex < matchesIn(state) ? [state.alive[nextIndex * 2], state.alive[nextIndex * 2 + 1]] : [];
    for (const p of next) {
      const src = p ? photos.get(p.id)?.[0] : undefined;
      if (src) void Image.prefetch(src).catch(() => {});
    }
  }, [state, photos]);

  const pair = state.champion ? null : pairOf(state);
  const total = size - 1;
  const played = size - state.alive.length + state.index;

  const choose = (winner: GoatPlayer) => {
    if (chosen || state.champion || !pair) return;
    tap();
    play("tap");
    setChosen(winner.id);
    timer.current = setTimeout(() => {
      const loser = pair.find((p) => p.id !== winner.id);
      const next = pick(state, winner);
      if (loser) picks.current = [...picks.current, { winner: winner.id, loser: loser.id }];
      setHistory((h) => [...h, state]);
      setState(next);
      setChosen(null);
      if (next.champion) {
        const r = standings(next, size);
        const entry = saveResult(size, r, picks.current);
        // Into the site's vote count; when the server is down the vote stays only on the phone.
        request("/goat/votes", { method: "POST", body: entry }).catch(() => {});
        setResult(r);
        buzz("success");
      }
    }, DELAY);
  };

  const undo = () => {
    if (!history.length || chosen) return;
    setState(history[history.length - 1]!);
    setHistory((h) => h.slice(0, -1));
    picks.current = picks.current.slice(0, -1);
    setResult(null);
  };

  const restart = () => {
    if (timer.current) clearTimeout(timer.current);
    setState(startBracket(size));
    setHistory([]);
    picks.current = [];
    setChosen(null);
    setResult(null);
  };

  if (result) return <Result result={result} size={size} photos={photos} data={data} onAgain={restart} onSettings={onSettings} />;
  if (!pair) return null;

  const [a, b] = pair;
  const cardState = (p: GoatPlayer) => (chosen ? (chosen === p.id ? "won" : "lost") : null);
  const w = Math.floor((Math.min(width, 520) - 32 - 12) / 2);

  return (
    <View style={k.screen}>
      <GameHeader title="Tarixin ən yaxşısı" />
      <ScrollView contentContainerStyle={g.body} showsVerticalScrollIndicator={false}>
        <Text style={g.question}>TARİXİN ƏN YAXŞISI KİMDİR?</Text>
        <View style={g.roundPill}>
          <Text style={g.roundText}>{caps(roundName(state.alive.length))}</Text>
          <View style={g.roundLine} />
          <Text style={g.roundText}>
            <Text style={{ color: color.accentHi }}>{state.index + 1}</Text>
            <Text style={{ color: color.faint }}>/{matchesIn(state)}</Text>
          </Text>
        </View>
        <View style={g.track}>
          <View style={[g.trackFill, { width: `${(played / total) * 100}%` }]} />
        </View>
        <View key={`${state.alive.length}-${state.index}`} style={g.pair}>
          <GoatCard player={a} photos={photos.get(a.id) ?? []} data={data} side="left" state={cardState(a)} onPick={() => choose(a)} width={w} />
          <GoatCard player={b} photos={photos.get(b.id) ?? []} data={data} side="right" state={cardState(b)} onPick={() => choose(b)} width={w} />
          {!chosen ? (
            <View pointerEvents="none" style={g.vs}>
              <Text style={g.vsText}>
                <Text style={{ color: color.accentHi }}>V</Text>
                <Text style={{ color: "#ffd600" }}>S</Text>
              </Text>
            </View>
          ) : null}
        </View>
        <Text style={g.hint}>Daha yaxşı hesab etdiyin oyunçuya toxun</Text>
        <Text style={g.count}>
          {size} oyunçu · {played}/{total} seçim
        </Text>
      </ScrollView>
      <View style={[g.bar, { paddingBottom: insets.bottom + 12, flexDirection: "row", gap: 8 }]}>
        <BarButton title="Geri al" onPress={undo} icon={<Undo2 size={17} color={color.ink} />} style={[g.ghost, (!history.length || Boolean(chosen)) && { opacity: 0.4 }]} />
        <BarButton title="Yenidən" onPress={restart} icon={<RotateCcw size={17} color={color.ink} />} style={g.ghost} />
        <BarButton title="Parametrlər" onPress={onSettings} style={g.ghost} />
      </View>
    </View>
  );
}

const g = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 16 },
  bar: { paddingHorizontal: 16, paddingTop: 10, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.06)", backgroundColor: color.page },
  ghost: { flex: 1, paddingHorizontal: 6, backgroundColor: "transparent", borderWidth: 1, borderColor: color.lineStrong },
  question: { marginTop: 6, textAlign: "center", fontFamily: font.displayBlack, fontSize: 26, lineHeight: 28, color: color.ink },
  roundPill: { marginTop: 10, alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 6, borderRadius: 999, borderWidth: 2, borderColor: color.lineStrong, backgroundColor: color.surface },
  roundText: { fontFamily: font.displayHeavy, fontSize: 15, letterSpacing: 0.6, color: color.ink },
  roundLine: { width: 1, height: 16, backgroundColor: color.lineStrong },
  track: { marginTop: 10, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.1)", overflow: "hidden" },
  trackFill: { height: "100%", borderRadius: 3, backgroundColor: color.accent },
  pair: { marginTop: 16, flexDirection: "row", justifyContent: "center", gap: 12 },
  card: { borderRadius: 18, borderWidth: 2, overflow: "hidden", backgroundColor: color.navy },
  shade: { position: "absolute", left: 0, right: 0, bottom: 0, height: "50%", backgroundColor: "rgba(0,0,0,0.45)" },
  tags: { position: "absolute", top: 8, flexDirection: "row", gap: 5 },
  flagTag: { paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6, backgroundColor: "rgba(0,0,0,0.55)" },
  posTag: { paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6, backgroundColor: "rgba(255,255,255,0.9)" },
  posTagText: { fontFamily: font.displayBlack, fontSize: 11, color: color.navy },
  check: { position: "absolute", left: "50%", top: "45%", width: 60, height: 60, marginLeft: -30, marginTop: -30, borderRadius: 30, backgroundColor: color.good, alignItems: "center", justifyContent: "center" },
  nameTag: { position: "absolute", bottom: 10, maxWidth: "94%", paddingHorizontal: 10, paddingVertical: 5, transform: [{ skewX: "-12deg" }] },
  nameText: { fontFamily: font.displayBlack, fontStyle: "italic", fontSize: 15, lineHeight: 17, transform: [{ skewX: "12deg" }] },
  vs: { position: "absolute", left: "50%", top: "50%", width: 54, height: 54, marginLeft: -27, marginTop: -27, borderRadius: 27, borderWidth: 3, borderColor: color.page, backgroundColor: color.navy, alignItems: "center", justifyContent: "center", transform: [{ rotate: "-6deg" }] },
  vsText: { fontFamily: font.displayBlack, fontStyle: "italic", fontSize: 20 },
  hint: { marginTop: 14, textAlign: "center", fontFamily: font.body, fontSize: 13, color: color.muted },
  count: { marginTop: 6, textAlign: "center", fontFamily: font.body, fontSize: 12, color: color.faint },
  noPhoto: { backgroundColor: color.navy, alignItems: "center", justifyContent: "center", gap: 8 },
  noPhotoText: { fontFamily: font.displayBlack, fontSize: 52, color: "rgba(255,255,255,0.18)" },

  crown: { position: "absolute", top: -24, zIndex: 2, width: 52, height: 52, borderRadius: 26, backgroundColor: "#ffd600", alignItems: "center", justifyContent: "center" },
  champ: { borderRadius: 18, borderWidth: 4, borderColor: "#ffd600", overflow: "hidden", backgroundColor: color.navy },
  champName: { position: "absolute", left: 14, right: 14, bottom: 14, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: "#ffd600", transform: [{ skewX: "-12deg" }] },
  champNameText: { textAlign: "center", fontFamily: font.displayBlack, fontStyle: "italic", fontSize: 22, lineHeight: 24, color: "#1a1400", transform: [{ skewX: "12deg" }] },
  eyebrow: { marginTop: 18, fontFamily: font.bodyBold, fontSize: 12, letterSpacing: 2.2, color: color.accentHi },
  resultTitle: { marginTop: 4, fontFamily: font.displayBlack, fontSize: 28, lineHeight: 30, color: color.ink },
  resultSub: { marginTop: 6, fontFamily: font.body, fontSize: 15, color: color.muted },
  groupTitle: { marginTop: 18, marginBottom: 8, fontFamily: font.displayBlack, fontSize: 12, letterSpacing: 2, color: color.faint },
  chip: { flexDirection: "row", alignItems: "center", gap: 10, padding: 6, paddingRight: 12, borderRadius: 12, borderWidth: 1, borderColor: color.lineStrong, backgroundColor: color.surface },
  chipFace: { width: 38, height: 38, borderRadius: 19, overflow: "hidden", backgroundColor: color.navy },
  chipName: { flex: 1, fontFamily: font.displayHeavy, fontSize: 14, color: color.ink },
});
