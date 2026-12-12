import { router } from "expo-router";
import { Check, ChevronLeft, ClipboardList, Search, Timer, Trophy, Volume2, VolumeX, X } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { imageUrl } from "../../api";
import { useAuth } from "../../auth";
import type { Category, Entity, GameData, RawClub, RawPlayer } from "../../core";
import type { GameDataState } from "../../data/gameData";
import { caps, groupDigits, initial } from "../../lib/text";
import { color, font } from "../../theme";
import { tap } from "../../ui/kit";
import { POSITION_NAME, photoOf } from "../playerInfo";
import { ShareButton } from "../../share/ShareButton";
import type { ShareData } from "../../share/types";
import { play, setSoundEnabled, useSoundEnabled, type SoundName } from "../../lib/sound";

/**
 * Pieces the solo games share: header, photos and club logos, the answer search box, the
 * settings screen, the result sheet and the ranked session (POST /sessions … /finish).
 */

// ---- ranked session -------------------------------------------------------------------------------
export type Finish = {
  counted: boolean;
  reason: "session" | "unranked" | "flagged" | "daily_limit";
  rating: { delta: number; after: number; overallAfter: number; overallDelta: number; streak: number; need: number } | null;
};

export async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

type Sent = { sessionId: string; answers: Record<string, unknown>[]; startedAt: number };

/**
 * Like the site's useRankedGame: a game is ranked when the server opens a session quickly,
 * otherwise it is a practice game. The answers go to /finish when the game ends.
 */
export function useRankedSession(game: string) {
  const { playerRequest } = useAuth();
  const [finish, setFinish] = useState<Finish | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(false);
  const last = useRef<Sent | null>(null);

  const begin = useCallback(
    async (difficulty: string, settings: Record<string, unknown>) => {
      setFinish(null);
      setSendError(false);
      last.current = null;
      return withTimeout(
        playerRequest<{ sessionId: string; seed: number }>("/sessions", {
          method: "POST",
          body: { game, mode: "ranked", difficulty, settings },
        }),
        2500,
      );
    },
    [playerRequest, game],
  );

  const send = useCallback(
    async (sent: Sent) => {
      last.current = sent;
      setSending(true);
      setSendError(false);
      try {
        const result = await playerRequest<Finish>(`/sessions/${sent.sessionId}/finish`, {
          method: "POST",
          body: { answers: sent.answers, durationMs: Math.max(0, Date.now() - sent.startedAt) },
        });
        setFinish(result);
      } catch {
        setSendError(true);
      } finally {
        setSending(false);
      }
    },
    [playerRequest],
  );

  const retry = useCallback(() => {
    if (last.current) void send(last.current);
  }, [send]);

  return { begin, send, retry, finish, sending, sendError };
}

/** True while the keyboard is up: the answer bar then drops the home-indicator gap under it. */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", () => setOpen(true));
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

// ---- header -----------------------------------------------------------------------------------------
export const goBack = () => (router.canGoBack() ? router.back() : router.replace("/"));

export function GameHeader({ title, right, onBack = goBack }: { title: string; right?: ReactNode; onBack?: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[k.header, { paddingTop: insets.top + 6 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Geri" hitSlop={10} onPress={onBack} style={k.back}>
        <ChevronLeft size={24} color={color.ink} />
      </Pressable>
      <Text style={k.headerTitle} numberOfLines={1} accessibilityRole="header">
        {title}
      </Text>
      {right}
    </View>
  );
}

/** Speaker button: sound effects on/off (the site's SoundToggle). */
export function SoundButton() {
  const on = useSoundEnabled();
  const Icon = on ? Volume2 : VolumeX;
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={on ? "Səsi söndür" : "Səsi aç"}
      hitSlop={8}
      onPress={() => setSoundEnabled(!on)}
      style={({ pressed }) => [k.back, pressed && { opacity: 0.7 }]}
    >
      <Icon size={21} color={on ? color.accentHi : color.faint} />
    </Pressable>
  );
}

/** A small "label value" pair in the header or the round bar. */
export function Stat({ label, value, tint = color.ink }: { label: string; value: string | number; tint?: string }) {
  return (
    <View style={k.stat} accessibilityLabel={`${label} ${value}`}>
      <Text style={k.statLabel}>{caps(label)}</Text>
      <Text style={[k.statNum, { color: tint }]}>{value}</Text>
    </View>
  );
}

/** Tries left: filled bars, then empty ones. */
export function Lives({ total, left }: { total: number; left: number }) {
  return (
    <View style={k.lives} accessibilityLabel={`Qalan cəhd ${left}`}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[k.life, i < left ? k.lifeOn : null]} />
      ))}
    </View>
  );
}

// ---- photos and logos ---------------------------------------------------------------------------------
export function Photo({ player, size, ring }: { player: RawPlayer; size: number; ring?: string }) {
  const uri = photoOf(player);
  const [failed, setFailed] = useState(false);
  const round = { width: size, height: size, borderRadius: size / 2, borderColor: ring ?? "rgba(255,255,255,0.12)" };
  if (uri && !failed) {
    return <Image source={{ uri }} onError={() => setFailed(true)} style={[round, k.photo]} accessibilityIgnoresInvertColors />;
  }
  return (
    <View style={[round, k.photo, k.photoEmpty]}>
      <Text style={[k.photoText, { fontSize: size * 0.36 }]}>{initial(player.name)}</Text>
    </View>
  );
}

/** Club crest; a white edge glow on iOS keeps dark crests visible (the site's .fg-logo). */
export function ClubLogo({ club, size }: { club: RawClub; size: number }) {
  const uri = imageUrl(club.logo_url);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [uri]);
  if (uri && !failed) {
    return (
      <Image
        source={{ uri }}
        onError={() => setFailed(true)}
        resizeMode="contain"
        style={[{ width: size, height: size }, k.logo]}
        accessibilityIgnoresInvertColors
      />
    );
  }
  return (
    <View style={[k.logoEmpty, { width: size, height: size, borderRadius: size * 0.28 }]}>
      <Text style={[k.logoText, { fontSize: Math.max(10, size * 0.3) }]} numberOfLines={1}>
        {club.short_name ?? initial(club.name)}
      </Text>
    </View>
  );
}

/** A country flag: flagcdn's PNG (England, Scotland… too), the emoji if it fails. */
export function Flag({ code, emoji, width }: { code: string; emoji: string; width: number }) {
  const [failed, setFailed] = useState(false);
  const height = Math.round(width * 0.68);
  if (failed) {
    return (
      <View style={{ width, height, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ fontSize: height * 0.9 }}>{emoji || "🏳️"}</Text>
      </View>
    );
  }
  return (
    <Image
      source={{ uri: `https://flagcdn.com/w160/${code.toLowerCase()}.png` }}
      onError={() => setFailed(true)}
      style={{ width, height, borderRadius: 4, backgroundColor: "#1b2336" }}
      resizeMode="cover"
      accessibilityIgnoresInvertColors
    />
  );
}

/** The picture of a category: club crest, flag, trophy or coach photo. */
export function CategoryMark({ cat, size, emoji }: { cat: Category | Entity; size: number; emoji?: string }) {
  const [failed, setFailed] = useState(false);
  if (cat.type === "club" && cat.club) return <ClubLogo club={cat.club} size={size} />;
  if (cat.type === "country" && cat.code) return <Flag code={cat.code} emoji={emoji ?? ""} width={size * 1.25} />;
  if (cat.type === "trophy") {
    const uri = imageUrl((cat as Category).image ?? null);
    return (
      <View style={{ width: size, height: size }}>
        {uri && !failed ? (
          <Image source={{ uri }} onError={() => setFailed(true)} style={[k.trophy, { width: size, height: size }]} resizeMode="contain" />
        ) : (
          <View style={[k.trophy, { width: size, height: size, alignItems: "center", justifyContent: "center" }]}>
            <Trophy size={size * 0.6} color="#b8860b" />
          </View>
        )}
        {((cat as Category).min ?? 1) > 1 ? (
          <View style={k.trophyMin}>
            <Text style={k.trophyMinText}>{(cat as Category).min}+</Text>
          </View>
        ) : null}
      </View>
    );
  }
  const uri = imageUrl((cat as Category).photo ?? null);
  if (uri && !failed) {
    return <Image source={{ uri }} onError={() => setFailed(true)} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: "#1b2336" }} />;
  }
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: "rgba(167,139,250,0.15)", alignItems: "center", justifyContent: "center" }}>
      <ClipboardList size={size * 0.5} color="#c4b5fd" />
    </View>
  );
}

/** The answer after a round: photo, name, country, position, birth year and clubs. */
export function RevealCard({ data, player, tone }: { data: GameData; player: RawPlayer; tone: string }) {
  const info = player.nationality_code ? data.countriesByCode.get(player.nationality_code) : undefined;
  const country = player.nationality_code ? String(info?.name ?? info?.name_en ?? player.nationality_code) : null;
  const clubs = [...new Set(player.club_history ?? [])]
    .map((id) => data.clubsById.get(id))
    .filter((c): c is RawClub => Boolean(c))
    .slice(0, 8);
  const meta = [country, player.position ? POSITION_NAME[player.position] : null, player.birth_date?.slice(0, 4)].filter(Boolean).join(" · ");
  return (
    <View style={[k.reveal, { borderColor: tone }]}>
      <Photo player={player} size={72} ring={tone} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={k.revealName} numberOfLines={2}>
          {player.name.toUpperCase()}
        </Text>
        {meta ? <Text style={k.revealMeta}>{meta}</Text> : null}
        {clubs.length ? (
          <View style={k.revealClubs}>
            {clubs.map((c) => (
              <View key={c.id} style={k.revealClub}>
                <ClubLogo club={c} size={14} />
                <Text style={k.revealClubText}>{c.short_name ?? c.name}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

// ---- club boxes (Karyera yolu chain, Klubları sırala slots) ---------------------------------------------
export type BoxState = "shown" | "empty" | "active" | "hit" | "lost";

export function ClubBox({
  club,
  index,
  years,
  state,
  width,
  onPress,
  reduceMotion,
  delay = 0,
}: {
  club: RawClub | null;
  index: number;
  years: string | null;
  state: BoxState;
  width: number;
  onPress?: () => void;
  reduceMotion: boolean;
  delay?: number;
}) {
  const enter = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduceMotion) return;
    enter.setValue(0);
    Animated.timing(enter, { toValue: 1, duration: 420, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    // Enter once per box.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (reduceMotion || state !== "hit") return;
    pop.setValue(0.8);
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }).start();
  }, [state, reduceMotion, pop]);

  const showClub = club && (state === "shown" || state === "hit" || state === "lost");
  const badge =
    state === "hit" ? { bg: color.good, fg: "#05231a" } : state === "lost" ? { bg: color.bad, fg: "#2b0808" } : state === "active" ? { bg: color.accent, fg: color.ink } : { bg: "#1a2133", fg: color.muted };
  const body = (
    <Animated.View
      style={[
        k.box,
        { width },
        state === "empty" && k.boxEmpty,
        state === "active" && k.boxActive,
        state === "hit" && k.boxHit,
        state === "lost" && k.boxLost,
        { opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }, { scale: pop }] },
      ]}
    >
      <View style={[k.boxNum, { backgroundColor: badge.bg }]}>
        {state === "hit" ? (
          <Check size={11} color={badge.fg} strokeWidth={3.5} />
        ) : state === "lost" ? (
          <X size={11} color={badge.fg} strokeWidth={3.5} />
        ) : (
          <Text style={[k.boxNumText, { color: badge.fg }]}>{index + 1}</Text>
        )}
      </View>
      <View style={k.boxLogo}>
        {showClub ? <ClubLogo club={club} size={Math.min(44, width * 0.5)} /> : <Text style={[k.boxQ, state === "active" && { color: color.accentHi }]}>?</Text>}
      </View>
      <Text style={k.boxName} numberOfLines={2}>
        {showClub ? club.name : " "}
      </Text>
      <Text style={[k.boxYears, state === "active" && { color: color.accentHi }]} numberOfLines={1}>
        {years ?? "—"}
      </Text>
    </Animated.View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Qutu ${index + 1}`}
      accessibilityState={{ selected: state === "active" }}
      onPress={onPress}
      disabled={state === "hit" || state === "lost"}
    >
      {body}
    </Pressable>
  );
}

/** Width of a box so `columns` fit the screen with 8 px gaps. */
export const boxWidth = (screen: number, columns: number) => Math.floor((Math.min(screen, 520) - 32 - 8 * (columns - 1)) / columns);

// ---- answer search ------------------------------------------------------------------------------------
/**
 * The answer box at the bottom of the screen. Results open above it, so the keyboard never
 * hides them. Enter picks the first result.
 */
export function SearchBox<T>({
  search,
  keyOf,
  render,
  onSelect,
  placeholder,
  resetKey,
  shake,
  disabled,
  secret,
  tint,
}: {
  search: (query: string) => T[];
  keyOf: (item: T) => string | number;
  render: (item: T) => ReactNode;
  onSelect: (item: T) => void;
  placeholder: string;
  resetKey?: string | number;
  /** Changes on a wrong answer: the box shakes. */
  shake?: number;
  disabled?: boolean;
  /** The letters are hidden (a secret pick while the other player looks away). */
  secret?: boolean;
  /** Border colour of the box (whose turn it is). */
  tint?: string;
}) {
  const [query, setQuery] = useState("");
  const results = useMemo(() => (disabled ? [] : search(query)), [search, query, disabled]);
  const shift = useRef(new Animated.Value(0)).current;
  useEffect(() => setQuery(""), [resetKey]);
  useEffect(() => {
    if (!shake) return;
    shift.setValue(0);
    Animated.sequence([-7, 7, -5, 5, 0].map((x) => Animated.timing(shift, { toValue: x, duration: 60, useNativeDriver: true }))).start();
  }, [shake, shift]);

  const pick = (item: T) => {
    tap();
    setQuery("");
    onSelect(item);
  };
  const searching = query.trim().length >= 2;

  return (
    <View style={k.searchWrap}>
      {searching ? (
        <View style={k.results}>
          {results.length ? (
            <ScrollView keyboardShouldPersistTaps="always" style={{ maxHeight: 280 }} bounces={false}>
              {results.map((item, i) => (
                <Pressable
                  key={keyOf(item)}
                  accessibilityRole="button"
                  onPress={() => pick(item)}
                  style={({ pressed }) => [k.result, i > 0 && k.resultLine, pressed && { backgroundColor: "rgba(61,107,255,0.14)" }]}
                >
                  {render(item)}
                </Pressable>
              ))}
            </ScrollView>
          ) : (
            <Text style={k.noResult}>Bu adla heç nə tapılmadı.</Text>
          )}
        </View>
      ) : null}
      <Animated.View style={[k.input, tint ? { borderColor: tint } : null, disabled && { opacity: 0.5 }, { transform: [{ translateX: shift }] }]}>
        <Search size={19} color={color.faint} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={placeholder}
          placeholderTextColor={color.dim}
          editable={!disabled}
          secureTextEntry={secret}
          autoCorrect={false}
          autoCapitalize="none"
          spellCheck={false}
          returnKeyType="search"
          onSubmitEditing={() => {
            if (results[0]) pick(results[0]);
          }}
          blurOnSubmit={false}
          style={k.inputText}
          accessibilityLabel={placeholder}
        />
        {query ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Təmizlə" hitSlop={10} onPress={() => setQuery("")}>
            <X size={18} color={color.faint} />
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}

export function PlayerRow({ player, meta }: { player: RawPlayer; meta: string }) {
  return (
    <>
      <Photo player={player} size={34} />
      <Text style={k.resultName} numberOfLines={1}>
        {player.name}
      </Text>
      <Text style={k.resultMeta}>{meta}</Text>
    </>
  );
}

export function ClubRow({ club }: { club: RawClub }) {
  return (
    <>
      <View style={{ width: 34, alignItems: "center" }}>
        <ClubLogo club={club} size={28} />
      </View>
      <Text style={k.resultName} numberOfLines={1}>
        {club.name}
      </Text>
      {club.league ? <Text style={k.resultMeta}>{String(club.league)}</Text> : null}
    </>
  );
}

// ---- settings screen ----------------------------------------------------------------------------------
export type Choice<K> = { key: K; label: string; sub?: string };
export type Section<K> = {
  label: string;
  choices: Choice<K>[];
  value: K;
  onChange: (value: K) => void;
};

export type Toggle = { label: string; sub: string; value: boolean; onChange: (v: boolean) => void };

export function SetupScreen({
  title,
  image,
  line,
  record,
  sections,
  toggle,
  toggles,
  top,
  bottom,
  hint,
  dataState,
  onStart,
  whistle = false,
  onBack,
  startDisabled,
  extraAction,
}: {
  title: string;
  image: ImageSourcePropType;
  line: string;
  record?: { label: string; value: string } | null;
  // Sections differ in key type; the screen only passes keys back.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sections: Section<any>[];
  toggle?: Toggle;
  toggles?: Toggle[];
  /** Above the choices (player names). */
  top?: ReactNode;
  /** Under the choices (categories). */
  bottom?: ReactNode;
  hint: string;
  dataState: GameDataState;
  onStart: () => void;
  /** Referee whistle when the game starts (the site does this in most games). */
  whistle?: boolean;
  onBack?: () => void;
  startDisabled?: boolean;
  /** A second button under BAŞLA ("Oyunu özün seç"). */
  extraAction?: { title: string; onPress: () => void };
}) {
  const insets = useSafeAreaInsets();
  const ready = dataState.status === "ready" && !startDisabled;
  const allToggles = [...(toggle ? [toggle] : []), ...(toggles ?? [])];
  return (
    <View style={k.screen}>
      <GameHeader title={title} onBack={onBack} right={<SoundButton />} />
      <ScrollView contentContainerStyle={k.setupBody} showsVerticalScrollIndicator={false}>
        <View style={k.hero}>
          <Image source={image} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
          <View style={k.heroShade} />
          <View style={k.heroText}>
            <Text style={k.heroLine}>{line}</Text>
            {record ? (
              <View style={{ alignItems: "flex-end" }}>
                <Text style={k.heroSmall}>{record.label}</Text>
                <Text style={k.heroBest}>{record.value}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {top}

        {sections.map((section) => (
          <View key={section.label}>
            <Text style={k.label}>{caps(section.label)}</Text>
            <View style={k.levels} accessibilityRole="radiogroup">
              {section.choices.map((c) => {
                const on = c.key === section.value;
                return (
                  <Pressable
                    key={String(c.key)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    onPress={() => {
                      tap();
                      section.onChange(c.key);
                    }}
                    style={[k.level, on && k.optionOn]}
                  >
                    <Text style={k.levelTitle}>{c.label}</Text>
                    {c.sub ? <Text style={k.optionSub}>{c.sub}</Text> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}

        {bottom}

        {allToggles.map((toggle) => (
          <Pressable
            key={toggle.label}
            accessibilityRole="switch"
            accessibilityState={{ checked: toggle.value }}
            onPress={() => {
              tap();
              toggle.onChange(!toggle.value);
            }}
            style={[k.option, { marginTop: 18 }]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={k.optionTitle}>{toggle.label}</Text>
              <Text style={[k.optionSub, { textAlign: "left" }]}>{toggle.sub}</Text>
            </View>
            <Switch
              value={toggle.value}
              onValueChange={(v) => {
                tap();
                toggle.onChange(v);
              }}
              trackColor={{ false: "#2a3246", true: color.accent }}
              thumbColor={Platform.OS === "android" ? color.ink : undefined}
              ios_backgroundColor="#2a3246"
            />
          </Pressable>
        ))}
      </ScrollView>

      <View style={[k.footer, { paddingBottom: insets.bottom + 16 }]}>
        <Text style={k.hint}>{hint}</Text>
        {dataState.status === "error" ? (
          <Pressable accessibilityRole="button" onPress={dataState.retry} style={[k.start, k.startGhost]}>
            <Text style={k.startText}>YENİDƏN CƏHD ET</Text>
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Başla"
            disabled={!ready}
            onPress={() => {
              tap();
              if (whistle) play("whistle");
              onStart();
            }}
            style={({ pressed }) => [k.start, pressed && { opacity: 0.85 }, !ready && { opacity: 0.6 }]}
          >
            {ready || startDisabled ? <Text style={k.startText}>BAŞLA</Text> : <ActivityIndicator color={color.ink} />}
          </Pressable>
        )}
        {extraAction ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              tap();
              extraAction.onPress();
            }}
            style={({ pressed }) => [k.start, k.startGhost, { height: 48 }, pressed && { opacity: 0.85 }]}
          >
            <Text style={[k.startText, { fontSize: 16 }]}>{caps(extraAction.title)}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

// ---- modes, names, chips --------------------------------------------------------------------------------
export type Mode<K> = { key: K; title: string; text: string; icon: ReactNode };

/** The first screen of a game with several ways to play ("Tək oyunçu", "Eyni ekran"). */
export function ModeScreen<K extends string>({
  title,
  image,
  line,
  modes,
  onPick,
}: {
  title: string;
  image: ImageSourcePropType;
  line: string;
  modes: Mode<K>[];
  onPick: (key: K) => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={k.screen}>
      <GameHeader title={title} right={<SoundButton />} />
      <ScrollView contentContainerStyle={[k.setupBody, { paddingBottom: insets.bottom + 24 }]} showsVerticalScrollIndicator={false}>
        <View style={k.hero}>
          <Image source={image} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
          <View style={k.heroShade} />
          <View style={k.heroText}>
            <Text style={k.heroLine}>{line}</Text>
          </View>
        </View>
        <Text style={k.label}>{caps("Rejim seç")}</Text>
        <View style={{ gap: 10 }}>
          {modes.map((mode) => (
            <Pressable
              key={mode.key}
              accessibilityRole="button"
              accessibilityLabel={mode.title}
              onPress={() => {
                tap();
                play("tap");
                onPick(mode.key);
              }}
              style={({ pressed }) => [k.mode, pressed && k.pressed]}
            >
              <View style={k.modeIcon}>{mode.icon}</View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={k.modeTitle}>{mode.title}</Text>
                <Text style={k.modeText}>{mode.text}</Text>
              </View>
              <ChevronLeft size={20} color={color.faint} style={{ transform: [{ rotate: "180deg" }] }} />
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

/** Player name fields for a same-phone game ("Oyunçu 1", "Oyunçu 2"). */
export function NameFields({
  names,
  onChange,
  tints,
}: {
  names: string[];
  onChange: (index: number, value: string) => void;
  tints: string[];
}) {
  return (
    <View>
      <Text style={k.label}>{caps(names.length > 1 ? "Oyunçular" : "Adın")}</Text>
      <View style={{ gap: 8 }}>
        {names.map((value, i) => (
          <View key={i} style={[k.nameField, { borderColor: tints[i] }]}>
            <View style={[k.nameBadge, { backgroundColor: tints[i] }]}>
              <Text style={k.nameBadgeText}>{i + 1}</Text>
            </View>
            <TextInput
              value={value}
              onChangeText={(v) => onChange(i, v)}
              placeholder={`Oyunçu ${i + 1}`}
              placeholderTextColor={color.dim}
              maxLength={16}
              autoCorrect={false}
              style={k.nameInput}
              accessibilityLabel={`Oyunçu ${i + 1}`}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

/** Several on/off chips in a row ("Kateqoriyalar"). */
export function ChipToggles<K extends string>({
  label,
  items,
  value,
  onToggle,
}: {
  label: string;
  items: { key: K; label: string; locked?: boolean }[];
  value: Record<K, boolean>;
  onToggle: (key: K) => void;
}) {
  return (
    <View>
      <Text style={k.label}>{caps(label)}</Text>
      <View style={k.chips}>
        {items.map((item) => {
          const on = value[item.key];
          return (
            <Pressable
              key={item.key}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on, disabled: item.locked }}
              disabled={item.locked}
              onPress={() => {
                tap();
                onToggle(item.key);
              }}
              style={[k.chip, on && k.chipOn, item.locked && { opacity: 0.75 }]}
            >
              {on ? <Check size={14} color={color.ink} strokeWidth={3} /> : null}
              <Text style={[k.chipText, on && { color: color.ink }]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Time left: "0:42" with a bar; red in the last seconds; a "−3" floats up after a penalty. */
export function TimerBar({ left, total, penalty, danger = 10 }: { left: number; total: number; penalty?: number; danger?: number }) {
  const urgent = left <= danger;
  const rise = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!penalty) return;
    rise.setValue(0);
    Animated.timing(rise, { toValue: 1, duration: 900, useNativeDriver: true }).start();
  }, [penalty, rise]);
  return (
    <View style={{ gap: 6 }}>
      <View style={k.timerRow}>
        <Timer size={17} color={urgent ? color.bad : color.accentHi} />
        <Text style={[k.timerNum, urgent && { color: color.bad }]}>
          {Math.floor(Math.max(0, left) / 60)}:{String(Math.max(0, left) % 60).padStart(2, "0")}
        </Text>
        {penalty ? (
          <Animated.Text
            style={[
              k.penalty,
              { opacity: rise.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }), transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [6, -14] }) }] },
            ]}
          >
            −3
          </Animated.Text>
        ) : null}
      </View>
      <View style={k.track}>
        <View style={[k.trackFill, { width: `${Math.max(0, Math.min(1, left / Math.max(1, total))) * 100}%` }, urgent && { backgroundColor: color.bad }]} />
      </View>
    </View>
  );
}

/** Counts down once a second while `running`; `onEnd` when it reaches 0. */
export function useCountdown(seconds: number, resetKey: unknown, running: boolean, onEnd: () => void) {
  const [left, setLeft] = useState(seconds);
  const end = useRef(onEnd);
  end.current = onEnd;
  useEffect(() => setLeft(seconds), [seconds, resetKey]);
  useEffect(() => {
    if (!running || !seconds) return;
    if (left <= 0) {
      end.current();
      return;
    }
    const t = setTimeout(() => {
      setLeft((n) => n - 1);
      if (left <= 6 && left > 1) tap();
    }, 1000);
    return () => clearTimeout(t);
  }, [left, running, seconds]);
  return [left, setLeft] as const;
}

// ---- result sheet -------------------------------------------------------------------------------------
export function RatingNote({
  game,
  ranked,
  finish,
  sending,
  sendError,
  onRetry,
}: {
  /** "Karyera yolu" → "Karyera yolu reytinqi: …" */
  game: string;
  ranked: boolean;
  finish: Finish | null;
  sending: boolean;
  sendError: boolean;
  onRetry: () => void;
}) {
  const { status, user } = useAuth();
  if (!ranked) return <Text style={k.note}>Məşq oyunu: server cavab vermədi, reytinqə yazılmadı.</Text>;
  if (sending) return <ActivityIndicator color={color.accent} style={{ marginVertical: 6 }} />;
  if (sendError) {
    return (
      <Pressable accessibilityRole="button" onPress={onRetry} style={k.rating}>
        <Text style={k.ratingText}>Nəticə göndərilmədi. Yenidən göndərmək üçün toxun.</Text>
      </Pressable>
    );
  }
  if (status !== "signed") {
    return (
      <Pressable accessibilityRole="button" onPress={() => router.push("/auth")} style={k.rating}>
        <Text style={k.ratingText}>Qonaq kimi oynadın. Daxil ol, nəticələr reytinqinə yazılsın →</Text>
      </Pressable>
    );
  }
  if (finish?.reason === "daily_limit") return <Text style={k.note}>Bu gün bu oyun üçün reytinq limiti doldu. Sabah yenə qazanacaqsan.</Text>;
  if (finish?.reason === "flagged") return <Text style={k.note}>Bu nəticə yoxlamaya düşdü və reytinqə yazılmadı.</Text>;
  if (user && !user.emailVerified) return <Text style={k.note}>Reytinq qazanmaq üçün e-poçtunu təsdiqlə.</Text>;
  const rating = finish?.rating;
  if (!rating) return null;
  if (rating.delta > 0) {
    return (
      <View style={k.rating}>
        <Text style={k.ratingPlus}>+{rating.delta}</Text>
        <Text style={k.ratingText}>
          {game} reytinqi: {groupDigits(rating.after)} · Ümumi: {groupDigits(rating.overallAfter)}
        </Text>
      </View>
    );
  }
  const left = Math.max(1, rating.need - rating.streak);
  return (
    <View style={k.rating}>
      <Text style={k.ratingText}>
        {rating.streak > 0
          ? `Ardıcıl ${rating.streak}/${rating.need}. Daha ${left} düzgün cavab +1 reytinq verəcək.`
          : `Reytinq dəyişmədi. Ardıcıl ${rating.need} düzgün cavab +1 reytinq verir.`}
      </Text>
    </View>
  );
}

/** The end of a game: a sheet over the board. */
export function ResultSheet({
  eyebrow,
  eyebrowColor,
  title,
  subtitle,
  children,
  note,
  againLabel = "YENİDƏN OYNA",
  settingsLabel = "PARAMETRLƏR",
  onAgain,
  onSettings,
  share,
  sound = null,
}: {
  /** Played when the sheet opens (the site's ResultModal plays "finish" in some games). */
  sound?: SoundName | null;
  eyebrow: string;
  eyebrowColor: string;
  title: string;
  subtitle?: string;
  children?: ReactNode;
  note: ReactNode;
  /** Adds the "Nəticəni paylaş" button. */
  share?: ShareData;
  againLabel?: string;
  settingsLabel?: string;
  onAgain: () => void;
  onSettings: () => void;
}) {
  const insets = useSafeAreaInsets();
  const rise = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(rise, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    if (sound) play(sound);
  }, [rise]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[k.backdrop, { opacity: rise }]} />
      <Animated.View
        style={[
          k.sheet,
          { paddingBottom: insets.bottom + 20, transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [80, 0] }) }] },
        ]}
        accessibilityViewIsModal
      >
        <View style={k.grip} />
        <Text style={[k.eyebrow, { color: eyebrowColor }]}>{eyebrow}</Text>
        <Text style={k.sheetTitle}>{title}</Text>
        {subtitle ? <Text style={k.sheetSub}>{subtitle}</Text> : null}
        {children}
        {note}
        {share ? <ShareButton data={share} style={{ marginBottom: 10 }} /> : null}
        <View style={k.sheetButtons}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              tap();
              onAgain();
            }}
            style={({ pressed }) => [k.btn, k.btnPrimary, pressed && k.pressed]}
          >
            <Text style={k.btnText}>{againLabel}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              tap();
              onSettings();
            }}
            style={({ pressed }) => [k.btn, k.btnGhost, pressed && k.pressed]}
          >
            <Text style={k.btnText}>{settingsLabel}</Text>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

/** A primary button in the bottom bar ("Növbəti →"). */
export function BarButton({ title, onPress, icon, style }: { title: string; onPress: () => void; icon?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [k.barButton, pressed && k.pressed, style]}
    >
      <Text style={k.barButtonText}>{caps(title)}</Text>
      {icon}
    </Pressable>
  );
}

export const k = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.page },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },

  header: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingBottom: 4 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, fontFamily: font.displayHeavy, fontSize: 22, color: color.ink },
  stat: { alignItems: "flex-end", paddingRight: 6 },
  statLabel: { fontFamily: font.bodySemi, fontSize: 10, letterSpacing: 1.2, color: color.faint },
  statNum: { fontFamily: font.num, fontSize: 18, lineHeight: 22 },
  lives: { flexDirection: "row", gap: 5 },
  life: { width: 20, height: 7, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.12)" },
  lifeOn: { backgroundColor: color.accent },

  photo: { borderWidth: 2, backgroundColor: "#1b2336" },
  photoEmpty: { alignItems: "center", justifyContent: "center" },
  photoText: { fontFamily: font.displayHeavy, color: "#c3cbe0" },
  // The site's dark-theme .fg-logo: a thin white edge so black crests (Juventus) stay visible.
  // iOS draws it with a shadow, Android and web with a drop-shadow filter.
  logo: Platform.select({
    ios: { shadowColor: "#ffffff", shadowOpacity: 0.95, shadowRadius: 1.4, shadowOffset: { width: 0, height: 0 } },
    default: { filter: "drop-shadow(0px 0px 1px rgba(255,255,255,0.95)) drop-shadow(0px 0px 1.5px rgba(255,255,255,0.55))" },
  }) as object,
  logoEmpty: { backgroundColor: "rgba(255,255,255,0.08)", alignItems: "center", justifyContent: "center" },
  logoText: { fontFamily: font.displayHeavy, color: color.soft },

  box: {
    alignItems: "center",
    paddingTop: 10,
    paddingBottom: 8,
    paddingHorizontal: 4,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.08)",
    backgroundColor: "#0e1320",
    gap: 4,
  },
  boxEmpty: { borderStyle: "dashed", borderColor: "#2c3550", backgroundColor: "#0b0f1a" },
  boxActive: { borderColor: color.accent, backgroundColor: "#101a33" },
  boxHit: { borderColor: "rgba(52,211,153,0.75)" },
  boxLost: { borderColor: "rgba(248,113,113,0.6)" },
  boxNum: { position: "absolute", top: 6, left: 6, width: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center", zIndex: 1 },
  boxNumText: { fontFamily: font.num, fontSize: 10 },
  boxLogo: { height: 46, alignItems: "center", justifyContent: "center" },
  boxQ: { fontFamily: font.displayBlack, fontSize: 30, color: "#39425a" },
  boxName: { minHeight: 26, textAlign: "center", fontFamily: font.displaySemi, fontSize: 11, lineHeight: 13, color: color.soft },
  boxYears: { fontFamily: font.numSemi, fontSize: 10, color: color.goldHi },

  searchWrap: { position: "relative", zIndex: 10 },
  results: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: "100%",
    marginBottom: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "#111727",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.5,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: -6 },
    elevation: 12,
  },
  result: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, height: 52 },
  resultLine: { borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.06)" },
  resultName: { flex: 1, fontFamily: font.display, fontSize: 17, color: color.ink },
  resultMeta: { fontFamily: font.body, fontSize: 11, color: color.faint },
  noResult: { padding: 16, textAlign: "center", fontFamily: font.body, fontSize: 13, color: color.faint },
  input: {
    height: 54,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "rgba(61,107,255,0.7)",
    backgroundColor: "#0e1320",
  },
  inputText: {
    flex: 1,
    height: "100%",
    fontFamily: font.bodyMedium,
    fontSize: 16,
    color: color.ink,
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null),
  },

  setupBody: { paddingHorizontal: 16, paddingBottom: 24 },
  hero: { marginTop: 10, height: 150, borderRadius: 22, overflow: "hidden", backgroundColor: color.deep },
  heroShade: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(5,6,10,0.45)" },
  heroText: { position: "absolute", left: 16, right: 16, bottom: 12, flexDirection: "row", alignItems: "flex-end", gap: 12 },
  heroLine: { flex: 1, fontFamily: font.body, fontSize: 13, lineHeight: 18, color: "#d6dcec" },
  heroSmall: { fontFamily: font.body, fontSize: 11, color: color.muted },
  heroBest: { fontFamily: font.num, fontSize: 22, color: color.goldHi },
  label: { marginTop: 20, marginBottom: 10, fontFamily: font.bodySemi, fontSize: 12, letterSpacing: 1.5, color: color.faint },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    backgroundColor: "#0e1320",
  },
  optionOn: { borderColor: "rgba(61,107,255,0.6)", backgroundColor: "#101a33" },
  optionTitle: { fontFamily: font.display, fontSize: 18, color: color.ink },
  optionSub: { fontFamily: font.body, fontSize: 12, color: "#8f9ab8", textAlign: "center" },
  levels: { flexDirection: "row", gap: 8 },
  level: {
    flex: 1,
    minHeight: 64,
    paddingHorizontal: 4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    backgroundColor: "#0e1320",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  levelTitle: { fontFamily: font.display, fontSize: 17, color: color.ink },
  footer: { paddingHorizontal: 16, paddingTop: 10, gap: 10 },
  hint: { textAlign: "center", fontFamily: font.body, fontSize: 12, color: "#8f9ab8" },
  start: { height: 56, borderRadius: 16, backgroundColor: color.accent, alignItems: "center", justifyContent: "center" },
  startGhost: { backgroundColor: "transparent", borderWidth: 1, borderColor: color.lineStrong },
  startText: { fontFamily: font.displayHeavy, fontSize: 19, letterSpacing: 0.5, color: color.ink },

  backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(5,6,10,0.66)" },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: "88%",
    paddingTop: 14,
    paddingHorizontal: 20,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: "#0e1320",
    borderTopWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    gap: 14,
  },
  grip: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: "#39425a" },
  eyebrow: { textAlign: "center", fontFamily: font.bodySemi, fontSize: 12, letterSpacing: 2 },
  sheetTitle: { textAlign: "center", fontFamily: font.displayBlack, fontSize: 40, lineHeight: 44, color: color.ink, marginTop: -8 },
  sheetSub: { textAlign: "center", fontFamily: font.body, fontSize: 13, color: color.muted, marginTop: -10 },
  note: { textAlign: "center", fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted },
  rating: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 16,
    backgroundColor: "rgba(61,107,255,0.10)",
    borderWidth: 1,
    borderColor: "rgba(61,107,255,0.25)",
  },
  ratingPlus: { fontFamily: font.num, fontSize: 20, color: "#9fb6ff" },
  ratingText: { flex: 1, fontFamily: font.body, fontSize: 13, lineHeight: 19, color: "#c3cbe0" },
  sheetButtons: { flexDirection: "row", gap: 10 },
  btn: { flex: 1, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  btnPrimary: { backgroundColor: color.accent },
  btnGhost: { borderWidth: 1, borderColor: color.lineStrong },
  btnText: { fontFamily: font.displayHeavy, fontSize: 17, color: color.ink },

  reveal: { flexDirection: "row", alignItems: "center", gap: 14, padding: 14, borderRadius: 20, borderWidth: 1.5, backgroundColor: "#0e1320" },
  revealName: { fontFamily: font.displayHeavy, fontSize: 22, lineHeight: 24, color: color.ink },
  revealMeta: { fontFamily: font.body, fontSize: 12, color: color.muted },
  revealClubs: { marginTop: 4, flexDirection: "row", flexWrap: "wrap", gap: 5 },
  revealClub: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 999, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", backgroundColor: "#0a0e18" },
  revealClubText: { fontFamily: font.displayHeavy, fontSize: 10, color: color.soft },
  trophy: { borderRadius: 8, backgroundColor: "#ffffff", padding: 3 },
  trophyMin: {
    position: "absolute",
    top: -6,
    right: -8,
    minWidth: 22,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: 10,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  trophyMinText: { fontFamily: font.displayHeavy, fontSize: 11, color: "#000" },
  mode: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    backgroundColor: "#0e1320",
  },
  modeIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: "rgba(61,107,255,0.12)", alignItems: "center", justifyContent: "center" },
  modeTitle: { fontFamily: font.displayHeavy, fontSize: 20, color: color.ink },
  modeText: { fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted },
  nameField: { flexDirection: "row", alignItems: "center", height: 50, borderRadius: 14, borderWidth: 1.5, overflow: "hidden", backgroundColor: "#0e1320" },
  nameBadge: { width: 46, alignSelf: "stretch", alignItems: "center", justifyContent: "center" },
  nameBadgeText: { fontFamily: font.displayHeavy, fontSize: 18, color: color.ink },
  nameInput: {
    flex: 1,
    height: "100%",
    paddingHorizontal: 14,
    fontFamily: font.bodyMedium,
    fontSize: 16,
    color: color.ink,
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null),
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "#0e1320",
  },
  chipOn: { backgroundColor: color.accent, borderColor: color.accent },
  chipText: { fontFamily: font.display, fontSize: 15, color: color.muted },
  timerRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  timerNum: { fontFamily: font.num, fontSize: 22, color: color.ink },
  penalty: { fontFamily: font.displayHeavy, fontSize: 15, color: color.bad, marginLeft: 4 },
  track: { height: 5, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.08)", overflow: "hidden" },
  trackFill: { height: "100%", borderRadius: 3, backgroundColor: color.accent },

  barButton: { height: 54, borderRadius: 16, backgroundColor: color.accent, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  barButtonText: { fontFamily: font.displayHeavy, fontSize: 18, color: color.ink },
});
