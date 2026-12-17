import { ArrowRight, Check, ChevronRight, Eye, ListChecks, Send, Shuffle, Users } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { FamousMatch, GameData } from "../../core";
import { getPref, setPref } from "../../lib/prefs";
import { caps } from "../../lib/text";
import { color, font } from "../../theme";
import { buzz, tap } from "../../ui/kit";
import { useReduceMotion } from "../wordle/Board";
import { BarButton, ChipToggles, GameHeader, RatingNote, Stat, k, useKeyboardOpen, useRankedSession } from "../shared/kit";
import {
  KIND_LABEL,
  POS_SHORT,
  buildMatcher,
  dateLabel,
  decadeLabel,
  decadesOf,
  filterMatches,
  gamesOf,
  initials,
  kindsOf,
  layout,
  playableSides,
  type Filter,
  type Kind,
  type Side,
} from "./logic";
import { ShareButton } from "../../share/ShareButton";
import { verdictFor } from "../../share/types";
import { cue } from "../../lib/sound";

/**
 * Heyəti xatırla, as on the site (components/games/heyet): pick the years and tournaments, then a
 * random famous match (or choose one) and name its eleven. Ranked for one team when the server
 * opens a session; both teams together are practice, like on the site.
 */

const RECENT_KEY = "heyet:recent";
const FILTER_KEY = "heyet:filter";

export function loadFilter(data: GameData): Filter {
  const all = { decades: decadesOf(data), kinds: kindsOf(data) };
  const saved = getPref<Partial<Filter>>(FILTER_KEY, {});
  return {
    decades: (saved.decades ?? all.decades).filter((d) => all.decades.includes(d)),
    kinds: (saved.kinds ?? all.kinds).filter((k) => all.kinds.includes(k)),
  };
}
export const saveFilter = (f: Filter) => setPref(FILTER_KEY, f);

/** A random game, avoiding the last ones played (the site's pickRandom). */
export function pickRandom(data: GameData, filter: Filter, exclude?: string): { match: FamousMatch; sides: Side[]; key: string } | null {
  const all = gamesOf(data, filter);
  if (!all.length) return null;
  const recent = getPref<string[]>(RECENT_KEY, []);
  const limit = Math.min(recent.length, Math.max(0, all.length - 3));
  const avoid = new Set([...recent.slice(0, limit), exclude].filter(Boolean));
  const pool = all.filter((g) => !avoid.has(g.key));
  const list = pool.length ? pool : all.filter((g) => g.key !== exclude);
  const game = list[Math.floor(Math.random() * list.length)] ?? all[0]!;
  setPref(RECENT_KEY, [game.key, ...recent.filter((x) => x !== game.key)].slice(0, 12));
  return game;
}

// ---- filters --------------------------------------------------------------------------------------------
export function LineupFilters({ data, filter, onChange }: { data: GameData; filter: Filter; onChange: (f: Filter) => void }) {
  const decades = decadesOf(data);
  const kinds = kindsOf(data);
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  return (
    <>
      <ChipToggles
        label="İllər"
        items={decades.map((d) => ({ key: String(d), label: decadeLabel(d) }))}
        value={Object.fromEntries(decades.map((d) => [String(d), filter.decades.includes(d)]))}
        onToggle={(key) => onChange({ ...filter, decades: toggle(filter.decades, Number(key)) })}
      />
      <ChipToggles
        label="Turnir"
        items={kinds.map((x) => ({ key: x, label: KIND_LABEL[x] }))}
        value={Object.fromEntries(kinds.map((x) => [x, filter.kinds.includes(x)])) as Record<Kind, boolean>}
        onToggle={(key) => onChange({ ...filter, kinds: toggle(filter.kinds, key as Kind) })}
      />
    </>
  );
}

// ---- match list -----------------------------------------------------------------------------------------
export function MatchList({ data, filter, onPick, onRandom, onBack }: { data: GameData; filter: Filter; onPick: (m: FamousMatch, sides: Side[]) => void; onRandom: () => void; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState<string | null>(null);
  const list = filterMatches(data, filter);
  return (
    <View style={k.screen}>
      <GameHeader title="Oyunu seç" onBack={onBack} />
      <ScrollView contentContainerStyle={[l.body, { paddingBottom: insets.bottom + 90 }]} showsVerticalScrollIndicator={false}>
        {list.map((m) => {
          const sides = playableSides(m);
          const options = [
            ...(sides.length === 2 ? [{ key: "both", label: "Hər iki komanda", sub: "22 oyunçu", sides }] : []),
            ...sides.map((s) => ({ key: s, label: m[s].name, sub: "11 oyunçu", sides: [s] })),
          ];
          return (
            <View key={m.id} style={l.matchCard}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  tap();
                  setOpen(open === m.id ? null : m.id);
                }}
                style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={l.comp}>{caps(m.competition)}</Text>
                  <Text style={l.teams}>
                    {m.home.name} <Text style={{ color: color.accentHi }}>{m.home.score}–{m.away.score}</Text> {m.away.name}
                  </Text>
                  <Text style={l.date}>
                    {dateLabel(m.date)}
                    {m.venue ? ` · ${m.venue}` : ""}
                  </Text>
                </View>
                <View style={l.count}>
                  <Users size={14} color={color.faint} />
                  <Text style={l.countText}>{sides.length * 11}</Text>
                </View>
              </Pressable>
              {open === m.id ? (
                <View style={{ marginTop: 10, gap: 6 }}>
                  {options.map((o) => (
                    <Pressable
                      key={o.key}
                      accessibilityRole="button"
                      onPress={() => {
                        tap();
                        onPick(m, o.sides as Side[]);
                      }}
                      style={({ pressed }) => [l.sideOption, pressed && { borderColor: color.accent }]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={l.sideLabel}>{caps(o.label)}</Text>
                        <Text style={l.sideSub}>{o.sub}</Text>
                      </View>
                      <ChevronRight size={18} color={color.faint} />
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
          );
        })}
      </ScrollView>
      <View style={[l.bar, { paddingBottom: insets.bottom + 12 }]}>
        <BarButton title="Təsadüfi oyun" onPress={onRandom} icon={<Shuffle size={18} color={color.ink} />} />
      </View>
    </View>
  );
}

// ---- pitch ----------------------------------------------------------------------------------------------
function Spot({ name, label, hit, shown, last, x, y, reduceMotion }: { name: string; label: string; hit: boolean; shown: boolean; last: boolean; x: number; y: number; reduceMotion: boolean }) {
  const pop = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!last || reduceMotion) return;
    pop.setValue(0.6);
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 170, useNativeDriver: true }).start();
  }, [last, pop, reduceMotion]);
  return (
    <Animated.View style={[l.spot, { left: `${x}%`, top: `${y}%`, transform: [{ translateX: -40 }, { translateY: -24 }, { scale: pop }] }]}>
      <View style={[l.dot, hit ? l.dotHit : shown ? l.dotMissed : l.dotEmpty]}>
        <Text style={[l.dotText, hit ? { color: color.ink } : shown ? { color: "#fca5a5" } : { color: "rgba(255,255,255,0.5)" }]}>{shown ? initials(name) : label}</Text>
      </View>
      <Text style={[l.spotName, { color: hit ? "#ffffff" : shown ? "#fca5a5" : "transparent" }]} numberOfLines={1}>
        {shown ? name : "·"}
      </Text>
    </Animated.View>
  );
}

function Pitch({ match, side, found, revealed, lastHit }: { match: FamousMatch; side: Side; found: Set<string>; revealed: boolean; lastHit: string | null }) {
  const { width } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const team = match[side];
  const spots = useMemo(() => layout(team), [team]);
  const w = Math.min(width - 32, 420);
  return (
    <View style={{ gap: 8 }}>
      <View style={l.pitchHead}>
        <Text style={l.pitchTeam}>{caps(team.name)}</Text>
        <Text style={l.pitchFormation}>{team.formation}</Text>
      </View>
      <View style={[l.pitch, { width: w, height: (w * 4) / 3 }]}>
        <View style={l.half} />
        <View style={[l.circle, { width: w * 0.22, height: w * 0.22, borderRadius: w * 0.11, marginLeft: -w * 0.11, marginTop: -w * 0.11 }]} />
        <View style={[l.box, { bottom: 0, borderBottomWidth: 0 }]} />
        <View style={[l.box, { top: 0, borderTopWidth: 0 }]} />
        {spots.map((sp) => {
          const key = `${side}:${sp.index}`;
          const hit = found.has(key);
          return (
            <Spot
              key={key}
              name={team.players[sp.index]!.name}
              label={POS_SHORT[sp.line]}
              hit={hit}
              shown={hit || revealed}
              last={lastHit === key}
              x={sp.x}
              y={sp.y}
              reduceMotion={reduceMotion}
            />
          );
        })}
      </View>
    </View>
  );
}

// ---- game -----------------------------------------------------------------------------------------------
export function LineupGame({ match, sides, onNext, onList }: { match: FamousMatch; sides: Side[]; onNext: () => void; onList: () => void }) {
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const matcher = useMemo(() => buildMatcher(match, sides), [match, sides]);
  const ranked = useRankedSession("lineups");
  const rankedReady = sides.length === 1;
  const total = sides.length * 11;
  const [found, setFound] = useState<Set<string>>(() => new Set());
  const [lastHit, setLastHit] = useState<string | null>(null);
  const [misses, setMisses] = useState(0);
  const [value, setValue] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [shake, setShake] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const session = useRef<{ sessionId: string } | null>(null);
  const answers = useRef<Record<string, unknown>[]>([]);
  const startedAt = useRef(Date.now());
  const sent = useRef(false);
  const shift = useRef(new Animated.Value(0)).current;

  // Ranked for one team: the session opens in the background, the game does not wait for it.
  useEffect(() => {
    if (!rankedReady) return;
    let alive = true;
    void ranked.begin("normal", { matchId: match.id, side: sides[0] }).then((s) => {
      if (alive && s) session.current = { sessionId: s.sessionId };
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match.id, rankedReady]);

  const done = revealed || found.size === total;
  useEffect(() => {
    if (!done || sent.current) return;
    sent.current = true;
    buzz(found.size === total ? "success" : "error");
    if (rankedReady && session.current) void ranked.send({ sessionId: session.current.sessionId, answers: answers.current, startedAt: startedAt.current });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  useEffect(() => {
    if (!shake) return;
    shift.setValue(0);
    Animated.sequence([-7, 7, -5, 5, 0].map((x) => Animated.timing(shift, { toValue: x, duration: 60, useNativeDriver: true }))).start();
  }, [shake, shift]);

  const accept = (slot: { side: Side; index: number }) => {
    const key = `${slot.side}:${slot.index}`;
    const name = match[slot.side].players[slot.index]!.name;
    if (rankedReady) answers.current = [...answers.current, { round: slot.index, playerName: name }];
    const next = new Set(found);
    next.add(key);
    setFound(next);
    setLastHit(key);
    setMessage(cue({ ok: true, text: `${name} ✓` }));
    setValue("");
    buzz("success");
  };

  const change = (text: string) => {
    setValue(text);
    if (done) return;
    const slot = matcher(text, found, { live: true });
    if (slot && slot !== "many") accept(slot);
  };

  const submit = () => {
    const guess = value.trim();
    if (!guess || done) return;
    const slot = matcher(guess, found);
    if (slot && slot !== "many") return accept(slot);
    buzz("error");
    setShake((n) => n + 1);
    if (slot === "many") {
      setMessage(cue({ ok: false, text: "Bir neçə oyunçuya uyğun gəlir, bir az da yaz" }));
      return;
    }
    const again = matcher(guess, new Set());
    setMessage(cue({ ok: false, text: again ? "Bu oyunçu artıq tapılıb" : `“${guess}” bu heyətdə yoxdur` }));
    if (!again) {
      setMisses((m) => m + 1);
      if (rankedReady) answers.current = [...answers.current, { round: 0, playerName: guess.slice(0, 120) }];
    }
    setValue("");
  };

  const all = found.size === total;
  return (
    <View style={k.screen}>
      <GameHeader title="Heyəti xatırla" onBack={onList} right={<Stat label="Tapılan" value={`${found.size}/${total}`} />} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={l.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
          <View style={l.matchHead}>
            <Text style={l.comp}>{caps(match.competition)}</Text>
            <Text style={[l.teams, { textAlign: "center", fontSize: 24 }]}>
              {match.home.name} <Text style={{ color: color.accentHi }}>{match.home.score}–{match.away.score}</Text> {match.away.name}
            </Text>
            <Text style={[l.date, { textAlign: "center" }]}>
              {dateLabel(match.date)}
              {match.venue ? ` · ${match.venue}` : ""}
              {"note" in match && match.note ? ` · ${String(match.note)}` : ""}
            </Text>
            {sides.length === 1 ? (
              <View style={l.remember}>
                <Text style={l.rememberText}>XATIRLA: {caps(match[sides[0]!].name)}</Text>
              </View>
            ) : null}
          </View>

          <View style={l.progressRow}>
            <Text style={l.progressText}>
              TAPILAN <Text style={l.progressNum}>{found.size}</Text> / {total} · SƏHV <Text style={l.progressNum}>{misses}</Text>
            </Text>
            {!done ? (
              <Pressable accessibilityRole="button" hitSlop={8} onPress={onNext} style={l.other}>
                <Shuffle size={14} color={color.muted} />
                <Text style={l.otherText}>BAŞQA OYUN</Text>
              </Pressable>
            ) : null}
          </View>
          <View style={l.track}>
            <View style={[l.trackFill, { width: `${(found.size / total) * 100}%` }]} />
          </View>

          {done ? (
            <View style={[l.doneCard, all && { borderColor: "rgba(52,211,153,0.55)" }]}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                {all ? <Check size={20} color={color.good} /> : null}
                <Text style={[l.doneText, all && { color: color.good }]}>{all ? "BÜTÜN HEYƏTİ TAPDIN!" : `${found.size} / ${total} TAPDIN`}</Text>
              </View>
              {rankedReady ? (
                <RatingNote game="Heyəti xatırla" ranked={Boolean(session.current)} finish={ranked.finish} sending={ranked.sending} sendError={ranked.sendError} onRetry={ranked.retry} />
              ) : (
                <Text style={k.note}>İki komanda birlikdə reytinqə yazılmır.</Text>
              )}
            </View>
          ) : null}

          <View style={{ marginTop: 16, gap: 18, alignItems: "center" }}>
            {sides.map((s) => (
              <Pitch key={s} match={match} side={s} found={found} revealed={revealed} lastHit={lastHit} />
            ))}
          </View>
        </ScrollView>

        <View style={[l.bar, { paddingBottom: keyboardOpen ? 10 : insets.bottom + 12 }]}>
          {!done ? (
            <>
              <View style={l.messageRow}>
                <Text style={[l.message, { color: message ? (message.ok ? color.good : color.bad) : color.faint }]} numberOfLines={2}>
                  {message?.text ?? "Soyadı yazmaq kifayətdir, tapılan kimi qəbul olunur."}
                </Text>
                <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setRevealed(true)} style={l.other}>
                  <Eye size={15} color={color.muted} />
                  <Text style={l.otherText}>TƏSLİM OL</Text>
                </Pressable>
              </View>
              <Animated.View style={[l.inputRow, { transform: [{ translateX: shift }] }]}>
                <View style={l.inputField}>
                  <TextInput
                    value={value}
                    onChangeText={change}
                    onSubmitEditing={submit}
                    blurOnSubmit={false}
                    placeholder="Oyunçunun adı və ya soyadı..."
                    placeholderTextColor={color.dim}
                    autoCorrect={false}
                    autoCapitalize="words"
                    spellCheck={false}
                    returnKeyType="send"
                    style={l.input}
                    accessibilityLabel="Oyunçunun adı"
                  />
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel="Yoxla" onPress={submit} style={[l.send, !value.trim() && { opacity: 0.45 }]}>
                  <Send size={19} color={color.ink} />
                </Pressable>
              </Animated.View>
            </>
          ) : (
            <View style={{ gap: 10 }}>
              <ShareButton
                compact
                data={{
                  kind: "solo",
                  game: "heyet",
                  chip: caps(match.competition),
                  verdict: verdictFor(found.size, total),
                  score: String(found.size),
                  tail: `/${total}`,
                  line: `${match.home.name} ${match.home.score}–${match.away.score} ${match.away.name}`,
                  stats: [
                    { value: String(found.size), label: "oyunçu tapdım", tone: "good" },
                    { value: String(misses), label: "səhv", tone: "bad" },
                  ],
                }}
              />
              <View style={{ flexDirection: "row", gap: 10 }}>
                <BarButton title="Növbəti oyun" onPress={onNext} icon={<ArrowRight size={18} color={color.ink} />} style={{ flex: 1 }} />
                <BarButton title="Siyahı" onPress={onList} icon={<ListChecks size={18} color={color.ink} />} style={l.ghost} />
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const l = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 20 },
  matchCard: { marginTop: 10, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: "rgba(255,255,255,0.08)", backgroundColor: "#0e1320" },
  comp: { fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 1.4, color: color.accentHi },
  teams: { marginTop: 3, fontFamily: font.displayHeavy, fontSize: 20, lineHeight: 24, color: color.ink },
  date: { marginTop: 2, fontFamily: font.body, fontSize: 12, color: color.muted },
  count: { flexDirection: "row", alignItems: "center", gap: 4 },
  countText: { fontFamily: font.num, fontSize: 13, color: color.faint },
  sideOption: { flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 14, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", backgroundColor: "#0a0e18" },
  sideLabel: { fontFamily: font.displayHeavy, fontSize: 15, color: color.ink },
  sideSub: { fontFamily: font.body, fontSize: 11, color: color.faint },

  matchHead: { marginTop: 6, alignItems: "center", padding: 14, borderRadius: 20, borderWidth: 1, borderColor: "rgba(255,255,255,0.08)", backgroundColor: "#0e1320" },
  remember: { marginTop: 10, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, backgroundColor: color.gold },
  rememberText: { fontFamily: font.displayHeavy, fontSize: 14, letterSpacing: 0.5, color: color.onGold },
  progressRow: { marginTop: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  progressText: { fontFamily: font.bodySemi, fontSize: 12, letterSpacing: 1.2, color: color.faint },
  progressNum: { fontFamily: font.num, fontSize: 15, color: color.ink },
  track: { marginTop: 8, height: 5, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.08)", overflow: "hidden" },
  trackFill: { height: "100%", backgroundColor: color.accent },
  other: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 4 },
  otherText: { fontFamily: font.display, fontSize: 13, letterSpacing: 0.6, color: color.muted },
  doneCard: { marginTop: 14, gap: 10, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", backgroundColor: "#0e1320" },
  doneText: { fontFamily: font.displayHeavy, fontSize: 20, color: color.ink },

  pitchHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  pitchTeam: { fontFamily: font.displayHeavy, fontSize: 18, color: color.ink },
  pitchFormation: { fontFamily: font.num, fontSize: 13, color: color.muted },
  pitch: { borderRadius: 18, overflow: "hidden", backgroundColor: "#0d2c1e", borderWidth: 1, borderColor: "rgba(255,255,255,0.08)" },
  half: { position: "absolute", left: 0, right: 0, top: "50%", height: 1, backgroundColor: "rgba(255,255,255,0.12)" },
  circle: { position: "absolute", left: "50%", top: "50%", borderWidth: 1, borderColor: "rgba(255,255,255,0.12)" },
  box: { position: "absolute", left: "28%", width: "44%", height: "16%", borderWidth: 1, borderColor: "rgba(255,255,255,0.12)" },
  spot: { position: "absolute", width: 80, alignItems: "center" },
  dot: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  dotHit: { borderColor: color.accent, backgroundColor: color.accent },
  dotMissed: { borderColor: "rgba(252,165,165,0.6)", backgroundColor: "rgba(0,0,0,0.4)" },
  dotEmpty: { borderColor: "rgba(255,255,255,0.3)", borderStyle: "dashed", backgroundColor: "rgba(0,0,0,0.3)" },
  dotText: { fontFamily: font.displayHeavy, fontSize: 12 },
  spotName: { marginTop: 3, maxWidth: 80, fontFamily: font.displayHeavy, fontSize: 11, textShadowColor: "#000", textShadowRadius: 4 },

  bar: { paddingHorizontal: 16, paddingTop: 8, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.06)", backgroundColor: color.page },
  messageRow: { minHeight: 30, marginBottom: 6, flexDirection: "row", alignItems: "center", gap: 10 },
  message: { flex: 1, fontFamily: font.bodySemi, fontSize: 13, lineHeight: 17 },
  inputRow: { flexDirection: "row", gap: 8 },
  inputField: { flex: 1, height: 54, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1.5, borderColor: "rgba(61,107,255,0.7)", backgroundColor: "#0e1320", justifyContent: "center" },
  input: { height: "100%", fontFamily: font.bodyMedium, fontSize: 16, color: color.ink, ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null) },
  send: { width: 54, height: 54, borderRadius: 16, backgroundColor: color.accent, alignItems: "center", justifyContent: "center" },
  ghost: { flex: 1, backgroundColor: "transparent", borderWidth: 1, borderColor: color.lineStrong },
});
