import { ArrowLeftRight, Crown, RotateCcw, Settings2, Sparkles, TrendingDown, Trophy } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";
import type { GameData, RawClub } from "../../core";
import { caps } from "../../lib/text";
import { color, font } from "../../theme";
import { buzz, tap } from "../../ui/kit";
import { useReduceMotion } from "../wordle/Board";
import { countryEmoji, countryLabel } from "../shared/labels";
import { BarButton, ClubLogo, Flag, GameHeader, Photo, k } from "../shared/kit";
import { ROUNDS, buildCombos, comboEra, isComplete, newLineup, place, spin, swapSlots, teamScore, verdict, type Combo, type Round, type Slot, type UClub, type UPlayer } from "./logic";
import { ShareButton } from "../../share/ShareButton";
import { play } from "../../lib/sound";

/**
 * Ultimate 11, as on the site (components/games/ultimate/UltimateGame.jsx): the club and era reels
 * spin, four players of that team come up, pick one; he takes the best free spot on the pitch.
 * Tap a player, then another spot on the same line, to swap. Ratings open at the end.
 */

const SPIN_MS = 1100;
const POS_SHORT: Record<string, string> = { GK: "QAP", DF: "MÜD", MF: "YAR", FW: "HÜC" };
const POS_TINT: Record<string, { bg: string; fg: string }> = {
  GK: { bg: "rgba(255,194,61,0.16)", fg: color.goldHi },
  DF: { bg: "rgba(52,211,153,0.16)", fg: "#6ee7b7" },
  MF: { bg: "rgba(61,107,255,0.18)", fg: color.accentHi },
  FW: { bg: "rgba(248,113,113,0.16)", fg: "#fca5a5" },
};
const YELLOW = "#ffd600";

const shortName = (name = "") => {
  const parts = name.split(" ");
  return parts.length > 1 ? `${parts[0]![0]}. ${parts.slice(1).join(" ")}` : name;
};
const clubLabel = (club: UClub) => (club.nation ? club.name : club.short_name || club.name);

function useShuffle<T>(active: boolean, list: T[], ms = 85): T | null {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!active || !list.length) return;
    const id = setInterval(() => setI((n) => n + 1), ms);
    return () => clearInterval(id);
  }, [active, list.length, ms]);
  return list.length ? list[i % list.length]! : null;
}

function ClubMark({ data, club, size }: { data: GameData; club: UClub; size: number }) {
  if (club.nation) return <Flag code={club.nation} emoji={countryEmoji(data, club.nation)} width={size * 1.2} />;
  return <ClubLogo club={club as unknown as RawClub} size={size} />;
}

function Reels({ data, round, spinning, clubs, eras }: { data: GameData; round: Round | null; spinning: boolean; clubs: UClub[]; eras: string[] }) {
  const sClub = useShuffle(spinning, clubs);
  const sEra = useShuffle(spinning, eras, 70);
  const club = spinning ? sClub : round?.combo.club ?? null;
  const era = spinning ? sEra : round ? comboEra(round.combo) : null;
  const legend = !spinning && round?.combo.legend;
  return (
    <View>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={[u.reelFrame, { backgroundColor: "#f0b72e" }]}>
          <Text style={[u.reelTitle, { color: "#3d2a00" }]}>KOMANDA</Text>
          <View style={[u.reel, { borderColor: "#b98000" }]}>
            {club ? (
              <View style={u.reelClub}>
                <ClubMark data={data} club={club} size={32} />
                <Text style={[u.reelClubText, spinning && { opacity: 0.6 }]} numberOfLines={2}>
                  {caps(clubLabel(club))}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
        <View style={[u.reelFrame, { backgroundColor: "#4a7dff" }]}>
          <Text style={[u.reelTitle, { color: "#06134a" }]}>DÖVR</Text>
          <View style={[u.reel, { borderColor: "#1d3fc4" }]}>{era ? <Text style={[u.reelEra, spinning && { opacity: 0.6 }]}>{era}</Text> : null}</View>
        </View>
      </View>
      {legend ? (
        <View style={u.legendBadge}>
          <Crown size={13} color="#1a1400" />
          <Text style={u.legendText}>ƏFSANƏVİ KOMANDA</Text>
        </View>
      ) : null}
    </View>
  );
}

function Spot({ slot, selected, target, reveal, onPress, last }: { slot: Slot; selected: boolean; target: boolean; reveal: boolean; onPress?: () => void; last: boolean }) {
  const reduceMotion = useReduceMotion();
  const seat = useRef(new Animated.Value(1)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const p = slot.pick;
  useEffect(() => {
    if (!last || reduceMotion) return;
    seat.setValue(0.3);
    Animated.spring(seat, { toValue: 1, friction: 5, tension: 150, useNativeDriver: true }).start();
  }, [last, p?.player.id, seat, reduceMotion]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!target || reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 500, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 500, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [target, pulse, reduceMotion]);
  const ring = selected ? YELLOW : target ? "rgba(255,214,0,0.6)" : "rgba(255,255,255,0.85)";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={p ? p.player.name : slot.label}
      disabled={!onPress}
      onPress={onPress}
      style={[u.spot, { left: `${slot.x}%`, top: `${slot.y}%` }]}
    >
      <Animated.View style={{ alignItems: "center", transform: [{ scale: seat }], opacity: target && !p ? pulse.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) : 1 }}>
        {p ? (
          <>
            <View style={selected || target ? { borderRadius: 26, borderWidth: 3, borderColor: ring } : null}>
              <Photo player={p.player} size={44} ring={ring} />
              {reveal ? (
                <View style={[u.spotRating, { backgroundColor: p.rating >= 88 ? YELLOW : p.rating >= 82 ? "#fff" : "#cbd5e1" }]}>
                  <Text style={u.spotRatingText}>{p.rating}</Text>
                </View>
              ) : p.legend ? (
                <View style={u.spotCrown}>
                  <Crown size={9} color="#000" />
                </View>
              ) : null}
            </View>
            <Text style={u.spotName} numberOfLines={1}>
              {shortName(p.player.name)}
            </Text>
          </>
        ) : (
          <View style={[u.empty, target && { borderColor: YELLOW, backgroundColor: "rgba(255,214,0,0.15)" }]}>
            <Text style={u.emptyText}>{slot.label}</Text>
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
}

function Pitch({ lineup, lastSeat, selected, onSlot, reveal = false, width }: { lineup: Slot[]; lastSeat?: number | null; selected?: number | null; onSlot?: (i: number) => void; reveal?: boolean; width: number }) {
  const height = Math.round(width * 1.25);
  const pickedPos = selected != null ? lineup[selected]?.pos : null;
  return (
    <View style={[u.pitch, { width, height }]}>
      <Svg width={width} height={height} viewBox="0 0 100 125" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
        {Array.from({ length: 5 }, (_, i) => (
          <Rect key={i} x={0} y={i * 25} width={100} height={12.5} fill="rgba(255,255,255,0.045)" />
        ))}
        <Rect x={4} y={4} width={92} height={117} rx={1} fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth={0.45} />
        <Line x1={4} y1={62.5} x2={96} y2={62.5} stroke="rgba(255,255,255,0.32)" strokeWidth={0.45} />
        <Circle cx={50} cy={62.5} r={10} fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth={0.45} />
        <Rect x={24} y={4} width={52} height={18} fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth={0.45} />
        <Rect x={38} y={4} width={24} height={7} fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth={0.45} />
        <Path d="M41 22 Q50 28 59 22" fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth={0.45} />
        <Rect x={24} y={103} width={52} height={18} fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth={0.45} />
        <Rect x={38} y={114} width={24} height={7} fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth={0.45} />
        <Path d="M41 103 Q50 97 59 103" fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth={0.45} />
      </Svg>
      {lineup.map((s, i) => {
        const isSel = selected === i;
        const target = Boolean(pickedPos) && !isSel && s.pos === pickedPos;
        const interactive = Boolean(onSlot) && (Boolean(s.pick) || target);
        return <Spot key={i} slot={s} selected={isSel} target={target} reveal={reveal} last={lastSeat === i} onPress={interactive ? () => onSlot?.(i) : undefined} />;
      })}
    </View>
  );
}

function OptionCard({ data, player, onPick, index, disabled }: { data: GameData; player: UPlayer; onPick: (p: UPlayer) => void; index: number; disabled?: boolean }) {
  const reduceMotion = useReduceMotion();
  const enter = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => {
    if (reduceMotion) return;
    Animated.timing(enter, { toValue: 1, duration: 300, delay: index * 70, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [enter, index, reduceMotion]);
  const code = player.nationality_code ?? "";
  const tint = POS_TINT[player.position ?? ""];
  return (
    <Animated.View style={{ opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={player.name}
        disabled={disabled}
        onPress={() => {
          tap();
          onPick(player);
        }}
        style={({ pressed }) => [u.option, pressed && { borderColor: color.accent, backgroundColor: "#101a33" }]}
      >
        <Photo player={player} size={48} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={u.optionName} numberOfLines={1}>
            {player.name}
          </Text>
          {code ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Flag code={code} emoji={countryEmoji(data, code)} width={16} />
              <Text style={u.optionMeta} numberOfLines={1}>
                {countryLabel(data, code)}
              </Text>
            </View>
          ) : null}
        </View>
        <View style={[u.posBadge, { backgroundColor: tint?.bg ?? "rgba(255,255,255,0.08)" }]}>
          <Text style={[u.posBadgeText, { color: tint?.fg ?? color.soft }]}>{POS_SHORT[player.position ?? ""] ?? ""}</Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

function Result({ data, lineup, onAgain, onSettings }: { data: GameData; lineup: Slot[]; onAgain: () => void; onSettings: () => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const land = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => {
    if (!reduceMotion) Animated.spring(land, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }).start();
  }, [land, reduceMotion]);
  const score = useMemo(() => teamScore(lineup), [lineup]);
  const picks = lineup.map((s) => ({ ...s.pick!, label: s.label }));
  const best = picks.reduce<(typeof picks)[number] | null>((b, p) => (!b || p.rating > b.rating ? p : b), null);
  const worst = picks.reduce<(typeof picks)[number] | null>((b, p) => (!b || p.rating < b.rating ? p : b), null);
  const legends = picks.filter((p) => p.legend).length;
  const w = Math.min(width - 32, 488);
  return (
    <View style={k.screen}>
      <GameHeader title="Ultimate 11" />
      <ScrollView contentContainerStyle={[u.body, { paddingBottom: 24 }]} showsVerticalScrollIndicator={false}>
        <Text style={u.resultEyebrow}>HEYƏT HAZIRDIR — REYTİNQLƏR AÇILDI</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16, marginTop: 12 }}>
          <Animated.View style={[u.overall, { transform: [{ scale: land.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }], opacity: land }]}>
            <Text style={u.overallNum}>{score.overall}</Text>
            <Text style={u.overallLabel}>REYTİNQ</Text>
          </Animated.View>
          <View style={{ flex: 1 }}>
            <Text style={u.verdict}>{caps(verdict(score.overall))}</Text>
            <Text style={u.verdictSub}>
              Orta reytinq {score.avg} + kimya {score.chem}
            </Text>
          </View>
        </View>
        <View style={{ marginTop: 14, gap: 6 }}>
          {best ? (
            <View style={u.fact}>
              <Trophy size={15} color={color.gold} />
              <Text style={u.factText} numberOfLines={1}>
                Ən güclü: <Text style={u.factBold}>{best.player.name}</Text> · {best.rating}
              </Text>
            </View>
          ) : null}
          {worst ? (
            <View style={u.fact}>
              <TrendingDown size={15} color={color.bad} />
              <Text style={u.factText} numberOfLines={1}>
                Ən zəif: <Text style={u.factBold}>{worst.player.name}</Text> · {worst.rating}
              </Text>
            </View>
          ) : null}
          <View style={u.fact}>
            <Sparkles size={15} color={color.good} />
            <Text style={u.factText}>{score.links.length ? `Kimya: ${score.links.length} əlaqə` : "Kimya bonusu yoxdur."}</Text>
          </View>
          <View style={u.fact}>
            <Crown size={15} color={color.gold} />
            <Text style={u.factText}>Əfsanəvi komandalardan: {legends}</Text>
          </View>
        </View>
        <View style={{ marginTop: 14, alignItems: "center" }}>
          <Pitch lineup={lineup} reveal width={w} />
        </View>
        <View style={{ marginTop: 14, gap: 6 }}>
          {picks.map((p) => (
            <View key={String(p.player.id)} style={u.pickRow}>
              <Photo player={p.player} size={36} />
              <View style={{ flex: 1 }}>
                <Text style={u.pickName} numberOfLines={1}>
                  {p.player.name}
                </Text>
                <Text style={u.pickMeta} numberOfLines={1}>
                  {p.label} · {clubLabel(p.club)} {p.eraText}
                </Text>
              </View>
              <Text style={[u.pickRating, { color: p.rating >= 88 ? color.goldHi : p.rating >= 82 ? color.ink : color.muted }]}>{p.rating}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
      <View style={[u.bar, { paddingBottom: insets.bottom + 12, gap: 10 }]}>
        <ShareButton
          compact
          data={{
            kind: "solo",
            game: "ultimate",
            verdict: caps(verdict(score.overall)).replace(/ —.*$/, ""),
            score: String(Math.round(score.overall)),
            tail: " güc",
            line: best ? `Ən güclü: ${best.player.name} · ${best.rating}` : undefined,
            stats: [
              { value: String(score.links.length), label: "kimya əlaqəsi", tone: "good" },
              { value: String(legends), label: "əfsanəvi", tone: "gold" },
            ],
          }}
        />
        <View style={{ flexDirection: "row", gap: 10 }}>
          <BarButton title="Yenidən oyna" onPress={onAgain} icon={<RotateCcw size={18} color={color.ink} />} style={{ flex: 1 }} />
          <BarButton title="Parametrlər" onPress={onSettings} icon={<Settings2 size={18} color={color.ink} />} style={u.ghost} />
        </View>
      </View>
    </View>
  );
}

export function UltimateGame({ data, formation, difficulty, onAgain, onSettings }: { data: GameData; formation: string; difficulty: string; onAgain: () => void; onSettings: () => void }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const combos = useMemo(() => buildCombos(data, difficulty), [data, difficulty]);
  const [lineup, setLineup] = useState<Slot[]>(() => newLineup(formation));
  const [round, setRound] = useState<Round | null>(null);
  const [spinning, setSpinning] = useState(true);
  const [lastSeat, setLastSeat] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const lineupRef = useRef(lineup);
  lineupRef.current = lineup;
  const seen = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reelClubs = useMemo(() => {
    const byId = new Map<string, UClub>();
    for (const c of combos) if (!byId.has(String(c.club.id))) byId.set(String(c.club.id), c.club);
    const all = [...byId.values()];
    const legends = all.filter((c) => String(c.id).startsWith("legend:"));
    const rest = all.filter((c) => !String(c.id).startsWith("legend:")).sort((a, b) => String(a.id).localeCompare(String(b.id)));
    const mixed: UClub[] = [];
    rest.slice(0, 18).forEach((c, i) => {
      mixed.push(c);
      if (i % 2 === 1 && legends[i >> 1]) mixed.push(legends[i >> 1]!);
    });
    return mixed;
  }, [combos]);
  const reelEras = useMemo(() => [...new Set(combos.map((c: Combo) => comboEra(c)))].sort(), [combos]);

  const roll = (fn: () => Round | null) => {
    setSpinning(true);
    const next = fn();
    if (next) seen.current.add(next.combo.key);
    timer.current = setTimeout(() => {
      setRound(next);
      setSpinning(false);
      tap();
    }, SPIN_MS);
  };

  useEffect(() => {
    roll(() => spin(combos, lineupRef.current, Math.random, { avoid: seen.current }));
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const filled = lineup.filter((s) => s.pick).length;
  const done = isComplete(lineup);

  const pick = (player: UPlayer) => {
    if (!round || spinning) return;
    const next = place(lineup, player, round.combo);
    if (next === lineup) return;
    const seatIndex = next.findIndex((s, i) => s.pick && !lineup[i]!.pick);
    setLineup(next);
    setLastSeat(seatIndex);
    setSelected(null);
    play(isComplete(next) ? "finish" : "pop");
    if (isComplete(next)) {
      buzz("success");
      return;
    }
    roll(() => spin(combos, next, Math.random, { avoid: seen.current }) ?? spin(combos, next, Math.random));
  };

  const onSlot = (i: number) => {
    if (selected == null) {
      if (lineup[i]!.pick && lineup.some((s, j) => j !== i && s.pos === lineup[i]!.pos)) {
        tap();
        setSelected(i);
      }
      return;
    }
    if (selected === i) {
      setSelected(null);
      return;
    }
    if (lineup[i]!.pos === lineup[selected]!.pos) {
      tap();
      setLineup(swapSlots(lineup, selected, i));
      setLastSeat(null);
      setSelected(null);
      return;
    }
    setSelected(lineup[i]!.pick ? i : null);
  };

  if (done) return <Result data={data} lineup={lineup} onAgain={onAgain} onSettings={onSettings} />;

  if (!combos.length) {
    return (
      <View style={k.screen}>
        <GameHeader title="Ultimate 11" />
        <View style={k.center}>
          <Text style={k.note}>Bu səviyyə üçün kifayət qədər data yoxdur.</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={k.screen}>
      <GameHeader
        title="Ultimate 11"
        right={
          <Pressable accessibilityRole="button" accessibilityLabel="Parametrlər" hitSlop={10} onPress={onSettings}>
            <Settings2 size={22} color={color.muted} />
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={[u.body, { paddingBottom: insets.bottom + 24 }]} showsVerticalScrollIndicator={false}>
        <View style={u.progressRow}>
          <Text style={u.progressText}>
            RAUND <Text style={{ color: color.ink }}>{Math.min(filled + 1, ROUNDS)}</Text> / {ROUNDS} · {formation}
          </Text>
          <View style={u.dots}>
            {Array.from({ length: ROUNDS }, (_, i) => (
              <View key={i} style={[u.dot, { backgroundColor: i < filled ? color.gold : i === filled ? color.accent : "rgba(255,255,255,0.12)" }]} />
            ))}
          </View>
        </View>
        <Reels data={data} round={round} spinning={spinning} clubs={reelClubs} eras={reelEras} />
        <View style={{ marginTop: 14 }}>
          {round && !spinning ? (
            <>
              <Text style={u.roundLine}>
                <Text style={{ color: color.ink, fontFamily: font.bodyBold }}>{round.combo.club.name}</Text> · {comboEra(round.combo)}
                <Text style={{ color: color.faint }}> · Reytinqlər oyun sonunda açılacaq</Text>
              </Text>
              <View style={{ gap: 8 }}>
                {round.options.map((p, i) => (
                  <OptionCard key={`${round.combo.key}-${p.id}`} data={data} player={p} index={i} onPick={pick} />
                ))}
              </View>
            </>
          ) : (
            <View style={{ gap: 8 }}>
              {[0, 1, 2, 3].map((i) => (
                <View key={i} style={u.skeleton} />
              ))}
            </View>
          )}
        </View>
        <View style={{ marginTop: 18, alignItems: "center" }}>
          <Pitch lineup={lineup} lastSeat={lastSeat} selected={selected} onSlot={onSlot} width={Math.min(width - 32, 488)} />
          <View style={u.swapHint}>
            <ArrowLeftRight size={14} color={color.muted} />
            <Text style={u.swapText}>
              {selected != null ? "İndi eyni xətdə yeni yerə toxun (sarı yerlər)." : "Yerini dəyişmək üçün oyunçuya, sonra eyni xətdə başqa yerə toxun."}
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const u = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 16 },
  bar: { paddingHorizontal: 16, paddingTop: 10, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.06)", backgroundColor: color.page },
  ghost: { flex: 1, backgroundColor: "transparent", borderWidth: 1, borderColor: color.lineStrong },
  progressRow: { marginTop: 4, marginBottom: 12, flexDirection: "row", alignItems: "center", gap: 10 },
  progressText: { fontFamily: font.bodySemi, fontSize: 12, letterSpacing: 1.2, color: color.muted },
  dots: { flex: 1, flexDirection: "row", justifyContent: "flex-end", gap: 3 },
  dot: { flex: 1, maxWidth: 22, height: 6, borderRadius: 3 },

  reelFrame: { flex: 1, padding: 5, borderRadius: 16 },
  reelTitle: { textAlign: "center", fontFamily: font.displayHeavy, fontSize: 11, letterSpacing: 2, marginBottom: 3 },
  reel: { height: 84, borderRadius: 12, borderWidth: 3, backgroundColor: "#0f1424", alignItems: "center", justifyContent: "center", paddingHorizontal: 8, overflow: "hidden" },
  reelClub: { alignItems: "center", gap: 4 },
  reelClubText: { textAlign: "center", fontFamily: font.displayBlack, fontSize: 15, lineHeight: 16, color: "#fff" },
  reelEra: { fontFamily: font.num, fontSize: 24, color: "#fff" },
  legendBadge: { position: "absolute", alignSelf: "center", bottom: -10, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: YELLOW },
  legendText: { fontFamily: font.displayHeavy, fontSize: 11, letterSpacing: 1.2, color: "#1a1400" },

  roundLine: { marginTop: 4, marginBottom: 8, fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted },
  option: { flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderRadius: 16, borderWidth: 1.5, borderColor: color.lineStrong, backgroundColor: color.surface },
  optionName: { fontFamily: font.displayHeavy, fontSize: 17, color: color.ink },
  optionMeta: { fontFamily: font.body, fontSize: 12, color: color.muted },
  posBadge: { width: 46, height: 30, borderRadius: 7, alignItems: "center", justifyContent: "center" },
  posBadgeText: { fontFamily: font.displayBlack, fontSize: 12 },
  skeleton: { height: 70, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.04)" },

  pitch: { borderRadius: 18, overflow: "hidden", backgroundColor: "#167443" },
  spot: { position: "absolute", width: 76, marginLeft: -38, marginTop: -28, alignItems: "center" },
  spotName: { marginTop: 3, maxWidth: 76, paddingHorizontal: 5, paddingVertical: 1, borderRadius: 5, overflow: "hidden", backgroundColor: "rgba(0,0,0,0.7)", fontFamily: font.displayHeavy, fontSize: 10, color: "#fff" },
  spotRating: { position: "absolute", right: -8, bottom: -4, paddingHorizontal: 3, borderRadius: 4 },
  spotRatingText: { fontFamily: font.displayBlack, fontSize: 11, color: "#000" },
  spotCrown: { position: "absolute", right: -3, top: -3, width: 16, height: 16, borderRadius: 8, backgroundColor: color.gold, alignItems: "center", justifyContent: "center" },
  empty: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderStyle: "dashed", borderColor: "rgba(255,255,255,0.35)", backgroundColor: "rgba(0,0,0,0.2)", alignItems: "center", justifyContent: "center" },
  emptyText: { fontFamily: font.displayBlack, fontSize: 11, color: "rgba(255,255,255,0.7)" },
  swapHint: { marginTop: 8, alignSelf: "stretch", flexDirection: "row", alignItems: "center", gap: 6 },
  swapText: { flex: 1, fontFamily: font.body, fontSize: 12, color: color.muted },

  resultEyebrow: { marginTop: 8, fontFamily: font.bodyBold, fontSize: 12, letterSpacing: 2.2, color: color.gold },
  overall: { width: 104, height: 104, borderRadius: 52, backgroundColor: color.gold, alignItems: "center", justifyContent: "center" },
  overallNum: { fontFamily: font.num, fontSize: 42, lineHeight: 46, color: "#000" },
  overallLabel: { fontFamily: font.displayHeavy, fontSize: 11, letterSpacing: 2, color: "#000" },
  verdict: { fontFamily: font.displayBlack, fontSize: 24, lineHeight: 26, color: color.ink },
  verdictSub: { marginTop: 4, fontFamily: font.body, fontSize: 13, color: color.muted },
  fact: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, borderWidth: 1, borderColor: color.lineStrong, backgroundColor: color.surface },
  factText: { flex: 1, fontFamily: font.body, fontSize: 13, color: color.inkSoft },
  factBold: { fontFamily: font.bodyBold, color: color.ink },
  pickRow: { flexDirection: "row", alignItems: "center", gap: 10, padding: 6, paddingRight: 12, borderRadius: 12, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface },
  pickName: { fontFamily: font.bodyBold, fontSize: 14, color: color.ink },
  pickMeta: { fontFamily: font.body, fontSize: 11, color: color.muted },
  pickRating: { width: 32, textAlign: "right", fontFamily: font.num, fontSize: 18 },
});
