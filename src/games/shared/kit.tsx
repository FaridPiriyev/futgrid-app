import { router } from "expo-router";
import { Check, ChevronLeft, Search, X } from "lucide-react-native";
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
import type { RawClub, RawPlayer } from "../../core";
import type { GameDataState } from "../../data/gameData";
import { caps, groupDigits, initial } from "../../lib/text";
import { color, font } from "../../theme";
import { tap } from "../../ui/kit";
import { photoOf } from "../playerInfo";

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
      <Animated.View style={[k.input, disabled && { opacity: 0.5 }, { transform: [{ translateX: shift }] }]}>
        <Search size={19} color={color.faint} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={placeholder}
          placeholderTextColor={color.dim}
          editable={!disabled}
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

export function SetupScreen({
  title,
  image,
  line,
  record,
  sections,
  toggle,
  hint,
  dataState,
  onStart,
}: {
  title: string;
  image: ImageSourcePropType;
  line: string;
  record?: { label: string; value: string } | null;
  // Sections differ in key type; the screen only passes keys back.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sections: Section<any>[];
  toggle?: { label: string; sub: string; value: boolean; onChange: (v: boolean) => void };
  hint: string;
  dataState: GameDataState;
  onStart: () => void;
}) {
  const insets = useSafeAreaInsets();
  const ready = dataState.status === "ready";
  return (
    <View style={k.screen}>
      <GameHeader title={title} />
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

        {toggle ? (
          <Pressable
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
              <Text style={k.optionSub}>{toggle.sub}</Text>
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
        ) : null}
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
              onStart();
            }}
            style={({ pressed }) => [k.start, pressed && { opacity: 0.85 }, !ready && { opacity: 0.6 }]}
          >
            {ready ? <Text style={k.startText}>BAŞLA</Text> : <ActivityIndicator color={color.ink} />}
          </Pressable>
        )}
      </View>
    </View>
  );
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
  onAgain,
  onSettings,
}: {
  eyebrow: string;
  eyebrowColor: string;
  title: string;
  subtitle?: string;
  children?: ReactNode;
  note: ReactNode;
  againLabel?: string;
  onAgain: () => void;
  onSettings: () => void;
}) {
  const insets = useSafeAreaInsets();
  const rise = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(rise, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [rise]);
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
            <Text style={k.btnText}>PARAMETRLƏR</Text>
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

  barButton: { height: 54, borderRadius: 16, backgroundColor: color.accent, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  barButtonText: { fontFamily: font.displayHeavy, fontSize: 18, color: color.ink },
});
