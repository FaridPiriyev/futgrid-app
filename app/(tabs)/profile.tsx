import { router, useFocusEffect } from "expo-router";
import { ChevronRight, FileText, Flame, Info, LogOut, Mail, ShieldCheck, Trophy, UserRound, Volume2, VolumeX } from "lucide-react-native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useAuth } from "../../src/auth";
import { PLAY_ROUTES, findGame } from "../../src/catalog";
import { bestStreakOf, readActivity, streakOf, type Activity } from "../../src/lib/activity";
import { setSoundEnabled, useSoundEnabled } from "../../src/lib/sound";
import { caps, groupDigits } from "../../src/lib/text";
import { SOCIALS, openUrl, writeToUs } from "../../src/links";
import { color, font, radius } from "../../src/theme";
import { Avatar } from "../../src/ui/Avatar";
import { Body, Button, Screen, Title, tap } from "../../src/ui/kit";

type MyRating = { rank: number | null; rating: number; peak?: number; games: number; wins?: number; losses?: number };

/** Account tab: who you are, your overall rating, sign out. Guests get the sign-in button. */
export default function Account() {
  const { status, user, logout, authRequest } = useAuth();
  const [rating, setRating] = useState<MyRating | null>(null);
  const [activity, setActivity] = useState<Activity>(readActivity);

  // Fresh numbers every time the tab is opened.
  useFocusEffect(
    useCallback(() => {
      setActivity(readActivity());
      if (status !== "signed") return;
      let alive = true;
      authRequest<MyRating>("/ratings/me")
        .then((r) => alive && setRating(r))
        .catch(() => {});
      return () => {
        alive = false;
      };
    }, [status, authRequest]),
  );

  return (
    <Screen scroll tabbed>
      <View style={{ paddingTop: 8 }}>
        <Title>{caps("Hesab")}</Title>
      </View>

      {status === "loading" ? (
        <View style={[s.card, { alignItems: "center", paddingVertical: 40 }]}>
          <ActivityIndicator color={color.accent} />
        </View>
      ) : status === "signed" && user ? (
        <>
          <View style={[s.card, s.me]}>
            <Avatar name={user.displayName ?? user.username} url={user.avatarUrl} size={64} />
            <View style={{ flex: 1 }}>
              <Text style={s.name} numberOfLines={1}>
                {user.displayName ?? user.username}
              </Text>
              <Text style={s.handle} numberOfLines={1}>
                @{user.username}
              </Text>
              <Text style={s.email} numberOfLines={1}>
                {user.email}
              </Text>
            </View>
          </View>

          <View style={[s.card, s.stats]}>
            <Stat label="Reytinq" value={rating ? groupDigits(rating.rating) : "…"} tint={color.gold} />
            <Stat label="Yer" value={rating?.rank ? `#${rating.rank}` : "–"} />
            <Stat label="Oyun" value={rating ? String(rating.games) : "…"} />
            <Stat label="Ən yüksək" value={rating?.peak ? groupDigits(rating.peak) : "–"} />
          </View>
          {rating && rating.games === 0 ? (
            <Body style={{ marginTop: 10, fontSize: 13 }}>Hələ reytinqli oyun yoxdur. Hamı 1000 xalla başlayır.</Body>
          ) : null}
        </>
      ) : (
        <View style={[s.card, s.guest]}>
          <View style={s.guestIcon}>
            <UserRound size={30} color={color.muted} />
          </View>
          <Text style={s.name}>Qonaq</Text>
          <Body style={{ textAlign: "center", marginTop: 4 }}>
            Daxil ol və ya qeydiyyatdan keç: reytinqin, dostların və oyun dəvətlərin burada olacaq.
          </Body>
          <Button title="Daxil ol / Qeydiyyat" onPress={() => router.push("/auth")} style={{ marginTop: 16, alignSelf: "stretch" }} />
        </View>
      )}

      <Statistics activity={activity} />

      <View style={s.list}>
        {status === "signed" ? (
          <Row Icon={Trophy} label="Reytinq cədvəli" onPress={() => router.navigate("/")} />
        ) : null}
        <SoundRow />
        <Row Icon={Info} label="Haqqımızda" onPress={() => router.push("/legal/about")} />
        <Row Icon={ShieldCheck} label="Məxfilik siyasəti" onPress={() => router.push("/legal/privacy")} />
        <Row Icon={FileText} label="İstifadə şərtləri" onPress={() => router.push("/legal/terms")} />
        <Row Icon={Mail} label="Bizə yaz" onPress={writeToUs} />
        {status === "signed" ? (
          <Row
            Icon={LogOut}
            label="Çıxış"
            danger
            onPress={() => {
              tap();
              setRating(null);
              void logout();
            }}
          />
        ) : null}
      </View>

      <View style={s.socials}>
        {SOCIALS.map((social) => (
          <Pressable
            key={social.key}
            accessibilityRole="link"
            onPress={() => openUrl(social.url)}
            style={({ pressed }) => [s.social, pressed && { opacity: 0.8 }]}
          >
            <Text style={s.socialText}>{social.label}</Text>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

/** Local statistics: kept on this phone only, so they work without an account or a server. */
function Statistics({ activity }: { activity: Activity }) {
  const total = Object.keys(PLAY_ROUTES).length;
  const tried = Object.keys(activity.opens).filter((key) => PLAY_ROUTES[key]).length;
  const streak = streakOf(activity.days);
  const best = bestStreakOf(activity.days);
  const top = Object.entries(activity.opens).sort((a, b) => b[1] - a[1])[0];
  const topGame = top ? findGame(top[0]) : undefined;
  const recent = activity.recent.map((key) => findGame(key)).filter((g) => g !== undefined);

  return (
    <View style={[s.card, { padding: 16 }]}>
      <Text style={s.sectionTitle}>{caps("Statistika")}</Text>
      <View style={s.streakRow}>
        <View style={[s.flame, streak > 0 && { backgroundColor: color.goldSoft }]}>
          <Flame size={26} color={streak > 0 ? color.gold : color.dim} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.streakValue}>
            {streak > 0 ? `${streak} gün ardıcıl` : "Seriya yoxdur"}
          </Text>
          <Text style={s.streakNote}>
            {streak > 0 ? `Ən uzun seriya: ${Math.max(best, streak)} gün` : "Bu gün bir oyun aç, seriyan başlasın"}
          </Text>
        </View>
      </View>
      <View style={s.statsLine}>
        <Stat label="Sınadığın oyun" value={`${tried}/${total}`} />
        <Stat label="Oynadığın gün" value={String(new Set(activity.days).size)} />
      </View>
      {topGame ? (
        <Text style={s.topLine} numberOfLines={1}>
          Ən çox açdığın oyun: <Text style={{ color: color.ink, fontFamily: font.bodySemi }}>{topGame.title}</Text>
        </Text>
      ) : (
        <Text style={s.topLine}>Hələ oyun açmamısan.</Text>
      )}
      {recent.length ? (
        <View style={s.recent}>
          {recent.map((g) => (
            <Pressable
              key={g.key}
              accessibilityRole="button"
              accessibilityLabel={g.title}
              onPress={() => {
                tap();
                const route = PLAY_ROUTES[g.key];
                if (route) router.push(route);
                else router.push({ pathname: "/game/[key]", params: { key: g.key } });
              }}
              style={({ pressed }) => [s.chip, pressed && { opacity: 0.8 }]}
            >
              <Text style={s.chipText} numberOfLines={1}>
                {g.title}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Sound effects on/off, the same switch as the speaker in the games. */
function SoundRow() {
  const on = useSoundEnabled();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel="Səs effektləri"
      onPress={() => setSoundEnabled(!on)}
      style={({ pressed }) => [s.item, pressed && { backgroundColor: color.deep }]}
    >
      {on ? <Volume2 size={20} color={color.soft} /> : <VolumeX size={20} color={color.soft} />}
      <Text style={s.itemText}>Səs effektləri</Text>
      <View style={[s.switch, on && s.switchOn]}>
        <View style={[s.knob, on && s.knobOn]} />
      </View>
    </Pressable>
  );
}

function Stat({ label, value, tint = color.ink }: { label: string; value: string; tint?: string }) {
  return (
    <View style={s.stat}>
      <Text style={[s.statValue, { color: tint }]}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

function Row({
  Icon,
  label,
  onPress,
  danger = false,
}: {
  Icon: typeof Info;
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [s.item, pressed && { backgroundColor: color.deep }]}
    >
      <Icon size={20} color={danger ? color.bad : color.soft} />
      <Text style={[s.itemText, danger && { color: color.bad }]}>{label}</Text>
      {danger ? null : <ChevronRight size={18} color={color.faint} />}
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: {
    marginTop: 16,
    borderRadius: radius.xl,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  me: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16 },
  name: { fontFamily: font.displayHeavy, fontSize: 24, color: color.ink },
  handle: { fontFamily: font.bodyMedium, fontSize: 14, color: color.accentHi },
  email: { fontFamily: font.body, fontSize: 13, color: color.faint, marginTop: 2 },
  stats: { flexDirection: "row", paddingVertical: 14 },
  stat: { flex: 1, alignItems: "center", gap: 2 },
  statValue: { fontFamily: font.num, fontSize: 20 },
  statLabel: { fontFamily: font.body, fontSize: 12, color: color.muted },
  sectionTitle: { fontFamily: font.displayHeavy, fontSize: 18, letterSpacing: 0.8, color: color.muted },
  streakRow: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 12 },
  flame: { width: 52, height: 52, borderRadius: 16, backgroundColor: color.deep, alignItems: "center", justifyContent: "center" },
  streakValue: { fontFamily: font.displayHeavy, fontSize: 24, color: color.ink },
  streakNote: { fontFamily: font.body, fontSize: 13, color: color.muted, marginTop: 1 },
  statsLine: { flexDirection: "row", marginTop: 16, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
  topLine: { fontFamily: font.body, fontSize: 13, color: color.muted, marginTop: 14 },
  recent: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  chip: { paddingHorizontal: 12, height: 34, borderRadius: 999, backgroundColor: color.deep, justifyContent: "center", maxWidth: "100%" },
  chipText: { fontFamily: font.bodySemi, fontSize: 13, color: color.soft },
  guest: { padding: 20, alignItems: "center" },
  guestIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: color.deep,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  list: {
    marginTop: 16,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
    overflow: "hidden",
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    height: 56,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.line,
  },
  switch: { width: 46, height: 28, borderRadius: 14, padding: 3, backgroundColor: color.deep, borderWidth: 1, borderColor: color.lineStrong },
  switchOn: { backgroundColor: color.accent, borderColor: color.accent },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: color.muted },
  knobOn: { backgroundColor: color.ink, transform: [{ translateX: 18 }] },
  itemText: { flex: 1, fontFamily: font.bodySemi, fontSize: 15, color: color.ink },
  socials: { flexDirection: "row", gap: 8, marginTop: 16 },
  social: {
    flex: 1,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.line,
    alignItems: "center",
    justifyContent: "center",
  },
  socialText: { fontFamily: font.bodySemi, fontSize: 13, color: color.soft },
});
