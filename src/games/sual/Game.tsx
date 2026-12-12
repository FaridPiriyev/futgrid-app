import { Check, Crosshair, EyeOff, Flag as FlagIcon, Globe2, Hash, HelpCircle, Info, Layers, Search, Shield, Shuffle, Trophy, UserRound, X } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Entity, GameData, RawPlayer } from "../../core";
import { getPref, setPref } from "../../lib/prefs";
import { caps } from "../../lib/text";
import { color, font } from "../../theme";
import { buzz, tap } from "../../ui/kit";
import { BarButton, CategoryMark, GameHeader, PlayerRow, RevealCard, SearchBox, Stat, k, useKeyboardOpen } from "../shared/kit";
import { countryEmoji, countryLabel } from "../shared/labels";
import { playerMeta, searchEntities, searchPlayers } from "../shared/search";
import {
  QUESTIONS,
  QUESTION_GROUPS,
  afterTurn,
  answerOf,
  entityQuestion,
  pickSecret,
  usedOf,
  type Difficulty,
  type Era,
  type Item,
  type Question,
  type SideKey,
} from "./logic";
import { ShareButton } from "../../share/ShareButton";
import { cue, play } from "../../lib/sound";

/**
 * 20 sual, as on the site (components/games/sual): "Tək oyunçu" (SualSolo.jsx) — the bot hides a
 * player, you ask yes/no questions and name him with as few as you can; "Eyni ekran"
 * (SualDuo.jsx) — each hides a player for the other, turns go one question at a time.
 */

export type SualSettings = { difficulty: Difficulty; era: Era; maxQuestions: number };
const LEVEL: Record<Difficulty, string> = { easy: "Asan", normal: "Normal", hard: "Çətin" };
const bestKey = (s: SualSettings) => `sual:best:${s.difficulty}-${s.era}-${s.maxQuestions}`;
export const loadSualBest = (s: SualSettings) => Number(getPref(bestKey(s), 0)) || 0;

export const SIDE = {
  A: { solid: color.accent, text: color.accentHi, on: color.ink },
  B: { solid: color.gold, text: color.goldHi, on: color.onGold },
} as const;

const GROUP_ICON: Record<string, (c: string) => ReactNode> = {
  general: (c) => <Info size={16} color={c} />,
  position: (c) => <Crosshair size={16} color={c} />,
  nation: (c) => <Globe2 size={16} color={c} />,
  league: (c) => <Layers size={16} color={c} />,
  club: (c) => <Shield size={16} color={c} />,
  trophy: (c) => <Trophy size={16} color={c} />,
  numbers: (c) => <Hash size={16} color={c} />,
  custom: (c) => <Search size={16} color={c} />,
};

// ---- pieces ----------------------------------------------------------------------------------------------
function Mark({ value, size = 22 }: { value: boolean | null; size?: number }) {
  const bg = value === true ? color.good : value === false ? color.bad : "rgba(255,255,255,0.14)";
  const fg = value === null ? color.muted : "#ffffff";
  return (
    <View style={[q.mark, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }]}>
      {value === true ? <Check size={size * 0.6} color={fg} strokeWidth={3} /> : value === false ? <X size={size * 0.6} color={fg} strokeWidth={3} /> : <HelpCircle size={size * 0.62} color={fg} strokeWidth={2.6} />}
    </View>
  );
}

function SecretCard({ label, sub, tone }: { label: string; sub: string; tone: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1 }}>
      <View style={[q.secret, { backgroundColor: tone }]}>
        <UserRound size={34} color="rgba(255,255,255,0.35)" />
        <Text style={q.secretQ}>?</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={q.secretLabel}>{caps(label)}</Text>
        <Text style={q.secretSub}>{sub}</Text>
      </View>
    </View>
  );
}

function QuestionBank({ data, asked, onAsk, disabled }: { data: GameData; asked: Map<string, boolean | null>; onAsk: (q: Question) => void; disabled?: boolean }) {
  const [tab, setTab] = useState(QUESTION_GROUPS[0]!.key);
  const group = QUESTION_GROUPS.find((g) => g.key === tab);
  const customCount = [...asked.keys()].filter((id) => !QUESTIONS.has(id)).length;
  const tabs = [
    ...QUESTION_GROUPS.map((g) => ({ key: g.key, label: g.label, done: g.items.filter((it) => asked.has(it.id)).length })),
    { key: "custom", label: "Öz sualın", done: customCount },
  ];
  const search = useCallback((text: string) => searchEntities(data, text), [data]);
  return (
    <View>
      <View style={q.tabs} accessibilityRole="tablist">
        {tabs.map((t) => {
          const on = t.key === tab;
          return (
            <Pressable
              key={t.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => {
                tap();
                setTab(t.key);
              }}
              style={[q.tab, on && q.tabOn]}
            >
              {GROUP_ICON[t.key]?.(on ? color.ink : color.muted)}
              <Text style={[q.tabText, on && { color: color.ink }]} numberOfLines={1}>
                {t.label}
              </Text>
              {t.done > 0 ? (
                <View style={[q.badge, on && { backgroundColor: color.ink }]}>
                  <Text style={[q.badgeText, on && { color: color.accent }]}>{t.done}</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      {group ? (
        <View style={q.grid}>
          {group.items.map((it) => {
            const done = asked.get(it.id);
            const answered = done !== undefined;
            return (
              <Pressable
                key={it.id}
                accessibilityRole="button"
                disabled={disabled || answered}
                onPress={() => {
                  tap();
                  onAsk(it);
                }}
                style={({ pressed }) => [
                  q.ask,
                  done === true && q.askYes,
                  done === false && q.askNo,
                  done === null && q.askNull,
                  !answered && disabled && { opacity: 0.5 },
                  pressed && { borderColor: color.accent, backgroundColor: "#101a33" },
                ]}
              >
                <Text
                  style={[
                    q.askText,
                    done === true && { color: color.good },
                    done === false && { color: "#fca5a5", textDecorationLine: "line-through" },
                    done === null && { color: color.muted },
                  ]}
                >
                  {it.text}
                </Text>
                {answered ? <Mark value={done} size={20} /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : (
        <View style={q.custom}>
          <Text style={q.customTitle}>Klub və ya ölkə barədə soruş</Text>
          <View style={{ height: 8 }} />
          <SearchBox<Entity>
            search={search}
            keyOf={(e) => e.key}
            render={(e) => (
              <>
                <View style={{ width: 34, alignItems: "center" }}>
                  <CategoryMark cat={e} size={26} emoji={e.code ? countryEmoji(data, e.code) : ""} />
                </View>
                <Text style={k.resultName} numberOfLines={1}>
                  {e.type === "country" ? countryLabel(data, e.code ?? "") : e.label}
                </Text>
                <Text style={k.resultMeta}>{e.type === "club" ? "klub" : "ölkə"}</Text>
              </>
            )}
            onSelect={(e) => onAsk(entityQuestion(data, e))}
            placeholder="Real Madrid, Braziliya..."
            disabled={disabled}
          />
          <Text style={q.customHint}>Məsələn: “Barcelona klubunda oynayıb?” və ya “Braziliya futbolçusudur?”</Text>
        </View>
      )}
    </View>
  );
}

function AnswerBoard({ title, items, max, tint, empty }: { title: string; items: Item[]; max: number; tint: string; empty: string }) {
  return (
    <View style={q.answers}>
      <View style={q.answersHead}>
        <Text style={[q.answersTitle, { color: tint }]}>{caps(title)}</Text>
        <Text style={q.answersCount}>
          {usedOf(items)}/{max} sual
        </Text>
      </View>
      {items.length ? (
        [...items].reverse().map((it, i) => (
          <View key={`${it.id}-${i}`} style={q.answerRow}>
            <Text style={[q.answerText, it.kind === "guess" && { fontStyle: "italic", color: color.soft }]}>{it.text}</Text>
            <Mark value={it.answer} />
          </View>
        ))
      ) : (
        <Text style={q.answersEmpty}>{empty}</Text>
      )}
    </View>
  );
}

// ---- Tək oyunçu ----------------------------------------------------------------------------------------
export function SualSolo({ data, settings, onSettings }: { data: GameData; settings: SualSettings; onSettings: () => void }) {
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const max = settings.maxQuestions;
  const seen = useRef(new Set<number>());
  const [secret, setSecret] = useState(() => pickSecret(data, settings.difficulty, settings.era));
  const [items, setItems] = useState<Item[]>([]);
  const [phase, setPhase] = useState<"play" | "won" | "lost">("play");
  const [message, setMessage] = useState<{ bad: boolean; text: string } | null>(null);
  const [shake, setShake] = useState(0);
  const [best, setBest] = useState(() => loadSualBest(settings));
  const [newRecord, setNewRecord] = useState(false);
  const used = usedOf(items);
  const asked = useMemo(() => new Map(items.filter((i) => i.kind !== "guess").map((i) => [i.id, i.answer])), [items]);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 2400);
    return () => clearTimeout(t);
  }, [message]);
  useEffect(() => {
    if (phase === "play" && used >= max) {
      setPhase("lost");
      buzz("error");
    }
  }, [used, max, phase]);

  const ask = (question: Question) => {
    if (phase !== "play" || asked.has(question.id)) return;
    const answer = answerOf(question, secret, data);
    setItems((list) => [...list, { id: question.id, text: question.text, answer, kind: "q" }]);
    if (answer === null) setMessage({ bad: false, text: "Bu barədə məlumat yoxdur, sual sayılmadı." });
    else setMessage({ bad: !answer, text: `${question.text} ${answer ? "Bəli" : "Xeyr"}` });
  };

  const guess = (p: RawPlayer) => {
    if (phase !== "play") return;
    if (p.id === secret.id) {
      const n = used + 1;
      setItems((list) => [...list, { id: `g-${p.id}`, text: `${p.name}?`, answer: true, kind: "guess" }]);
      setPhase("won");
      buzz("success");
      play("win");
      if (!best || n < best) {
        setPref(bestKey(settings), n);
        setBest(n);
        setNewRecord(true);
      }
      return;
    }
    setItems((list) => [...list, { id: `g-${p.id}`, text: `${p.name}?`, answer: false, kind: "guess" }]);
    setMessage(cue({ bad: true, text: `${p.name} deyil. Səhv təxmin də 1 sual sayılır.` }));
    setShake((n) => n + 1);
    buzz("error");
  };

  const restart = () => {
    seen.current.add(secret.id);
    setSecret(pickSecret(data, settings.difficulty, settings.era, seen.current));
    setItems([]);
    setMessage(null);
    setNewRecord(false);
    setPhase("play");
  };

  const search = useCallback((text: string) => searchPlayers(data, text), [data]);
  const left = Math.max(0, max - used);
  const playing = phase === "play";

  return (
    <View style={k.screen}>
      <GameHeader title="20 sual" right={<Stat label="Sual" value={`${used}/${max}`} />} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={q.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
          <View style={q.card}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <SecretCard label="Gizli futbolçu" sub={`${LEVEL[settings.difficulty]} · ${left} sual qalıb`} tone={color.accent} />
              {playing ? (
                <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setPhase("lost")} style={q.giveUp}>
                  <FlagIcon size={14} color={color.muted} />
                  <Text style={q.giveUpText}>TƏSLİM OL</Text>
                </Pressable>
              ) : null}
            </View>
            <View style={q.track}>
              <View style={[q.trackFill, { width: `${(left / max) * 100}%` }, left <= 3 && { backgroundColor: color.bad }]} />
            </View>
            {best > 0 ? <Text style={q.best}>Rekord: {best} sual</Text> : null}
          </View>

          {playing ? (
            <>
              {message ? (
                <Text style={[q.message, { color: message.bad ? color.bad : message.text.endsWith("Bəli") ? color.good : color.muted }]}>{message.text}</Text>
              ) : (
                <Text style={[q.message, { color: color.faint }]}>Sual seç: cavabı sistem dərhal verəcək.</Text>
              )}
              <QuestionBank data={data} asked={asked} onAsk={ask} />
            </>
          ) : (
            <View style={{ marginTop: 14, gap: 10 }}>
              <Text style={[q.verdict, { color: phase === "won" ? color.good : color.bad }]}>
                {phase === "won" ? (newRecord ? `YENİ REKORD! ${used} SUALDA` : `TAPDIN! ${used} SUALDA`) : "BU DƏFƏ ALINMADI"}
              </Text>
              <RevealCard data={data} player={secret} tone={phase === "won" ? color.good : color.bad} />
            </View>
          )}

          <View style={{ marginTop: 16 }}>
            <AnswerBoard title="Futbolçu təxmini" items={items} max={max} tint={color.goldHi} empty="Hələ sual verilməyib. Məsələn, “Hücumçudur?”" />
          </View>
        </ScrollView>

        <View style={[q.bar, { paddingBottom: keyboardOpen ? 10 : insets.bottom + 12 }]}>
          {playing ? (
            <SearchBox
              search={search}
              keyOf={(p) => p.id}
              render={(p) => <PlayerRow player={p} meta={playerMeta(p)} />}
              onSelect={guess}
              placeholder="Bildin? Futbolçunun adını yaz..."
              resetKey={items.length}
              shake={shake}
            />
          ) : (
            <View style={{ gap: 10 }}>
              <ShareButton
                compact
                data={{
                  kind: "solo",
                  game: "sual",
                  verdict: phase === "won" ? (newRecord ? "YENİ REKORD!" : "TAPDIM!") : "BU DƏFƏ ALINMADI",
                  score: phase === "won" ? String(used) : "—",
                  tail: phase === "won" ? " sualda" : undefined,
                  line: `Gizli futbolçu: ${secret.name}`,
                  stats: [
                    { value: `${used}/${max}`, label: "sual verdim", tone: phase === "won" ? "good" : "bad" },
                    { value: best ? String(best) : "—", label: "rekord" },
                  ],
                }}
              />
              <View style={{ flexDirection: "row", gap: 10 }}>
                <BarButton title="Yeni futbolçu" onPress={restart} style={{ flex: 1 }} />
                <BarButton title="Parametrlər" onPress={onSettings} style={q.ghost} />
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

// ---- Eyni ekran ----------------------------------------------------------------------------------------
function SecretPick({
  data,
  settings,
  side,
  names,
  onDone,
}: {
  data: GameData;
  settings: SualSettings;
  side: SideKey;
  names: Record<SideKey, string>;
  onDone: (p: RawPlayer) => void;
}) {
  const insets = useSafeAreaInsets();
  const [picked, setPicked] = useState<RawPlayer | null>(null);
  const opp: SideKey = side === "A" ? "B" : "A";
  const search = useCallback((text: string) => searchPlayers(data, text), [data]);
  return (
    <View style={k.screen}>
      <GameHeader title="20 sual" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={q.body} keyboardShouldPersistTaps="handled">
          <View style={[q.card, { borderColor: SIDE[side].solid }]}>
            <View style={[q.hide, { backgroundColor: SIDE[side].solid }]}>
              <EyeOff size={14} color={SIDE[side].on} />
              <Text style={[q.hideText, { color: SIDE[side].on }]}>{caps(names[opp])} EKRANA BAXMASIN</Text>
            </View>
            <Text style={[q.pickTitle, { color: SIDE[side].text }]}>{names[side]}, gizli futbolçunu seç</Text>
            <Text style={q.pickText}>Seçdiyin futbolçunu {names[opp]} suallarla tapmağa çalışacaq.</Text>
            {picked ? (
              <View style={q.picked}>
                <Check size={18} color={color.good} />
                <Text style={q.pickedText}>Futbolçu seçildi</Text>
                <Text style={q.pickedHidden}>●●●●●●</Text>
                <Pressable accessibilityRole="button" onPress={() => setPicked(null)}>
                  <Text style={q.change}>DƏYİŞ</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  tap();
                  setPicked(pickSecret(data, settings.difficulty, settings.era));
                }}
                style={q.random}
              >
                <Shuffle size={16} color={color.accentHi} />
                <Text style={q.randomText}>Təsadüfi seç</Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
        <View style={[q.bar, { paddingBottom: insets.bottom + 12, gap: 10 }]}>
          {!picked ? (
            <SearchBox search={search} keyOf={(p) => p.id} render={(p) => <PlayerRow player={p} meta={playerMeta(p)} />} onSelect={setPicked} placeholder="Futbolçunun adını yaz..." />
          ) : null}
          <BarButton
            title={side === "A" ? `Təsdiqlə, telefonu ver: ${names[opp]}` : "Təsdiqlə və başla"}
            onPress={() => picked && onDone(picked)}
            style={[{ backgroundColor: SIDE[side].solid }, !picked && { opacity: 0.4 }]}
          />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

export function SualDuo({ data, settings, names, onSettings }: { data: GameData; settings: SualSettings; names: Record<SideKey, string>; onSettings: () => void }) {
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const max = settings.maxQuestions;
  const [phase, setPhase] = useState<"secretA" | "secretB" | "play" | "done">("secretA");
  const [secrets, setSecrets] = useState<Record<SideKey, RawPlayer | null>>({ A: null, B: null });
  const [items, setItems] = useState<Record<SideKey, Item[]>>({ A: [], B: [] });
  const [turn, setTurn] = useState<SideKey>("A");
  const [found, setFound] = useState<Record<SideKey, number | null>>({ A: null, B: null });
  const [lock, setLock] = useState(false);
  const [message, setMessage] = useState<{ tone: "good" | "bad" | "muted"; text: string } | null>(null);
  const [winner, setWinner] = useState<SideKey | null | undefined>(undefined);
  const [lastChance, setLastChance] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const opp: SideKey = turn === "A" ? "B" : "A";
  const target = secrets[opp];
  const asked = useMemo(() => new Map(items[turn].filter((i) => i.kind !== "guess").map((i) => [i.id, i.answer])), [items, turn]);
  const search = useCallback((text: string) => searchPlayers(data, text), [data]);

  if (phase === "secretA" || phase === "secretB") {
    const side: SideKey = phase === "secretA" ? "A" : "B";
    return (
      <SecretPick
        key={side}
        data={data}
        settings={settings}
        side={side}
        names={names}
        onDone={(p) => {
          setSecrets((s) => ({ ...s, [side]: p }));
          setPhase(side === "A" ? "secretB" : "play");
        }}
      />
    );
  }

  const act = (entry: Item, isFound: boolean) => {
    const nextItems = { ...items, [turn]: [...items[turn], entry] };
    const nextFound = isFound ? { ...found, [turn]: usedOf(nextItems[turn]) } : found;
    setItems(nextItems);
    setFound(nextFound);
    if (entry.answer === null) {
      setMessage(cue({ tone: "muted", text: "Bu barədə məlumat yoxdur, sual sayılmadı. Yenə sən soruş." }));
      return;
    }
    setLock(true);
    buzz(entry.answer ? "success" : "error");
    setMessage(cue({ tone: entry.answer ? "good" : "bad", text: isFound ? `${names[turn]} tapdı!` : `${entry.text} ${entry.answer ? "Bəli" : "Xeyr"}` }));
    timer.current = setTimeout(() => {
      setLock(false);
      setMessage(null);
      const next = afterTurn(turn, nextItems, nextFound, max);
      if ("winner" in next) {
        setWinner(next.winner);
        setPhase("done");
      } else {
        if (next.lastChance) setLastChance(true);
        setTurn(next.next);
      }
    }, 1300);
  };

  const ask = (question: Question) => {
    if (lock || phase !== "play" || !target || asked.has(question.id)) return;
    act({ id: question.id, text: question.text, answer: answerOf(question, target, data), kind: "q" }, false);
  };
  const guess = (p: RawPlayer) => {
    if (lock || phase !== "play" || !target) return;
    const ok = p.id === target.id;
    act({ id: `g-${p.id}`, text: `${p.name}?`, answer: ok, kind: "guess" }, ok);
  };
  const restart = () => {
    setSecrets({ A: null, B: null });
    setItems({ A: [], B: [] });
    setFound({ A: null, B: null });
    setTurn("A");
    setWinner(undefined);
    setLastChance(false);
    setMessage(null);
    setPhase("secretA");
  };

  const playing = phase === "play";
  return (
    <View style={k.screen}>
      <GameHeader title="20 sual" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={q.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
          <View style={q.versus}>
            {(["A", "B"] as SideKey[]).map((side, i) => {
              const on = playing && turn === side;
              return (
                <View key={side} style={[q.player, i === 1 && { alignItems: "flex-end" }, on && { borderColor: SIDE[side].solid }]}>
                  <Text style={q.playerName} numberOfLines={1}>
                    {names[side]}
                  </Text>
                  <Text style={[q.playerSub, on && { color: SIDE[side].text }]}>
                    {found[side] != null ? `${found[side]} sualda tapdı` : on ? "növbə səndədir" : `${usedOf(items[side])}/${max} sual`}
                  </Text>
                </View>
              );
            })}
            <View style={q.vs} pointerEvents="none">
              <Text style={q.vsText}>VS</Text>
            </View>
          </View>

          {playing ? (
            <View style={[q.card, { borderColor: SIDE[turn].solid }]}>
              <Text style={[q.pickTitle, { color: SIDE[turn].text, marginTop: 0 }]}>
                {lastChance ? `${names[turn]}, son şansın!` : `Növbə: ${names[turn]}`}
              </Text>
              <Text style={q.pickText}>
                {lastChance ? `${names[opp]} tapdı. Bu növbədə sən də tapsan, heç-heçə olacaq.` : `${names[opp]}-in gizli futbolçusunu tap: bir sual ver və ya adını yaz.`}
              </Text>
              <Text
                style={[
                  q.message,
                  { color: message?.tone === "good" ? color.good : message?.tone === "bad" ? color.bad : color.muted, marginBottom: 6 },
                ]}
              >
                {message?.text ?? "Səhv təxmin də 1 sual sayılır."}
              </Text>
              <QuestionBank data={data} asked={asked} onAsk={ask} disabled={lock} />
            </View>
          ) : (
            <View style={[q.card, { alignItems: "center", gap: 6 }]}>
              <Trophy size={32} color={winner ? SIDE[winner].text : color.muted} />
              <Text style={[q.verdict, { color: winner ? SIDE[winner].text : color.ink }]}>{winner ? `${caps(names[winner])} QALİB GƏLDİ!` : "HEÇ-HEÇƏ!"}</Text>
              <Text style={[q.pickText, { textAlign: "center" }]}>
                {(["A", "B"] as SideKey[]).map((side) => (found[side] != null ? `${names[side]}: ${found[side]} sualda tapdı` : `${names[side]}: tapa bilmədi`)).join(" · ")}
              </Text>
              {(["A", "B"] as SideKey[]).map((side) =>
                secrets[side] ? (
                  <View key={side} style={{ alignSelf: "stretch", marginTop: 8, gap: 6 }}>
                    <Text style={[q.secretOf, { color: SIDE[side].text }]}>{caps(`Gizli futbolçu · ${names[side]}`)}</Text>
                    <RevealCard data={data} player={secrets[side]!} tone={SIDE[side].solid} />
                  </View>
                ) : null,
              )}
            </View>
          )}

          {(["A", "B"] as SideKey[]).map((side) => (
            <View key={side} style={{ marginTop: 12, opacity: playing && turn !== side ? 0.65 : 1 }}>
              <AnswerBoard title={`Suallar · ${names[side]}`} items={items[side]} max={max} tint={SIDE[side].text} empty="Hələ sual yoxdur." />
            </View>
          ))}
        </ScrollView>

        <View style={[q.bar, { paddingBottom: keyboardOpen ? 10 : insets.bottom + 12 }]}>
          {playing ? (
            <SearchBox
              search={search}
              keyOf={(p) => p.id}
              render={(p) => <PlayerRow player={p} meta={playerMeta(p)} />}
              onSelect={guess}
              placeholder={`${names[turn]}: təxminin...`}
              resetKey={`${turn}-${items[turn].length}`}
              disabled={lock}
            />
          ) : (
            <View style={{ gap: 10 }}>
              <ShareButton
                compact
                data={{
                  kind: "duel",
                  game: "sual",
                  chip: "20 SUAL · EYNİ EKRAN",
                  players: [
                    { name: names.A, score: found.A ?? usedOf(items.A) },
                    { name: names.B, score: found.B ?? usedOf(items.B) },
                  ],
                  winner: winner === "A" ? 0 : winner === "B" ? 1 : null,
                  line: "Sual sayı: daha az sualla tapan qalibdir.",
                }}
              />
              <View style={{ flexDirection: "row", gap: 10 }}>
                <BarButton title="Yenidən oyna" onPress={restart} style={{ flex: 1 }} />
                <BarButton title="Parametrlər" onPress={onSettings} style={q.ghost} />
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const q = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 20 },
  card: { marginTop: 6, padding: 14, borderRadius: 20, borderWidth: 1.5, borderColor: "rgba(255,255,255,0.08)", backgroundColor: "#0e1320" },
  secret: { width: 58, height: 58, borderRadius: 29, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  secretQ: { position: "absolute", fontFamily: font.displayBlack, fontSize: 32, color: "#ffffff" },
  secretLabel: { fontFamily: font.displayHeavy, fontSize: 19, color: color.ink },
  secretSub: { marginTop: 2, fontFamily: font.body, fontSize: 13, color: color.muted },
  giveUp: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 4 },
  giveUpText: { fontFamily: font.display, fontSize: 13, letterSpacing: 0.6, color: color.muted },
  track: { marginTop: 12, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.08)", overflow: "hidden" },
  trackFill: { height: "100%", borderRadius: 3, backgroundColor: color.accent },
  best: { marginTop: 8, fontFamily: font.bodySemi, fontSize: 12, color: color.goldHi },
  message: { marginTop: 12, marginBottom: 10, minHeight: 20, fontFamily: font.bodySemi, fontSize: 14, lineHeight: 19 },
  verdict: { textAlign: "center", fontFamily: font.displayHeavy, fontSize: 22, letterSpacing: 0.4 },

  tabs: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tab: {
    width: "23.6%",
    flexGrow: 1,
    alignItems: "center",
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 2,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    backgroundColor: "#0a0e18",
  },
  tabOn: { backgroundColor: color.accent, borderColor: color.accent },
  tabText: { fontFamily: font.displayHeavy, fontSize: 10.5, letterSpacing: 0.3, color: color.muted, textTransform: "uppercase" },
  badge: { position: "absolute", top: -5, right: -3, minWidth: 17, height: 17, borderRadius: 9, paddingHorizontal: 4, backgroundColor: color.accent, alignItems: "center", justifyContent: "center" },
  badgeText: { fontFamily: font.num, fontSize: 10, color: color.ink },
  grid: { marginTop: 10, flexDirection: "row", flexWrap: "wrap", gap: 6 },
  ask: {
    width: "48.9%",
    flexGrow: 1,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "#121828",
  },
  askYes: { borderColor: "rgba(52,211,153,0.5)", backgroundColor: "rgba(52,211,153,0.08)" },
  askNo: { borderColor: "rgba(248,113,113,0.4)", backgroundColor: "rgba(248,113,113,0.06)" },
  askNull: { backgroundColor: "#0a0e18" },
  askText: { flex: 1, fontFamily: font.displaySemi, fontSize: 13.5, lineHeight: 16, color: color.ink },
  mark: { alignItems: "center", justifyContent: "center" },
  custom: { marginTop: 10, padding: 12, borderRadius: 14, borderWidth: 1.5, borderStyle: "dashed", borderColor: "rgba(61,107,255,0.5)", backgroundColor: "rgba(61,107,255,0.05)" },
  customTitle: { fontFamily: font.displayHeavy, fontSize: 15, color: color.ink },
  customHint: { marginTop: 8, fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted },

  answers: { padding: 14, borderRadius: 20, backgroundColor: "#0a1333", borderWidth: 1, borderColor: "rgba(255,255,255,0.06)" },
  answersHead: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.15)" },
  answersTitle: { fontFamily: font.displayBlack, fontSize: 18, letterSpacing: 0.4 },
  answersCount: { fontFamily: font.num, fontSize: 13, color: "rgba(255,255,255,0.7)" },
  answerRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.06)" },
  answerText: { flex: 1, fontFamily: font.displaySemi, fontSize: 15, color: color.ink },
  answersEmpty: { marginTop: 10, fontFamily: font.body, fontSize: 13, color: "rgba(255,255,255,0.6)" },

  bar: { paddingHorizontal: 16, paddingTop: 10, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.06)", backgroundColor: color.page },
  ghost: { flex: 1, backgroundColor: "transparent", borderWidth: 1, borderColor: color.lineStrong },

  hide: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  hideText: { fontFamily: font.displayHeavy, fontSize: 11, letterSpacing: 0.8 },
  pickTitle: { marginTop: 10, fontFamily: font.displayHeavy, fontSize: 24, lineHeight: 27 },
  pickText: { marginTop: 4, fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted },
  picked: { marginTop: 14, flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: 14, borderWidth: 1.5, borderColor: "rgba(52,211,153,0.5)", backgroundColor: "rgba(52,211,153,0.07)" },
  pickedText: { fontFamily: font.displayHeavy, fontSize: 15, color: color.good },
  pickedHidden: { flex: 1, fontFamily: font.displayHeavy, fontSize: 14, letterSpacing: 3, color: color.faint },
  change: { fontFamily: font.display, fontSize: 13, color: color.muted },
  random: { marginTop: 14, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1.5, borderStyle: "dashed", borderColor: "rgba(61,107,255,0.6)" },
  randomText: { fontFamily: font.display, fontSize: 15, color: color.accentHi },

  versus: { flexDirection: "row", gap: 8, marginTop: 6, marginBottom: 6 },
  player: { flex: 1, padding: 10, borderRadius: 14, borderWidth: 2, borderColor: "rgba(255,255,255,0.08)", backgroundColor: "#0e1320", gap: 2 },
  playerName: { fontFamily: font.displayHeavy, fontSize: 17, color: color.ink },
  playerSub: { fontFamily: font.body, fontSize: 11, color: color.faint },
  vs: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  vsText: { fontFamily: font.displayBlack, fontSize: 18, color: color.faint, backgroundColor: color.page, paddingHorizontal: 6, borderRadius: 8, overflow: "hidden" },
  secretOf: { fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 1.4 },
});
