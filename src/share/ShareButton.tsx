import * as Sharing from "expo-sharing";
import { Share2, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { captureRef } from "react-native-view-shot";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { mediaUrl } from "../api";
import { useAuth } from "../auth";
import { SITE_URL, findGame } from "../catalog";
import { readActivity, streakOf } from "../lib/activity";
import { getPref, setPref } from "../lib/prefs";
import { caps } from "../lib/text";
import { color, font, radius } from "../theme";
import { tap } from "../ui/kit";
import { CARD_H, CARD_W, ShareCard, type CardPlayer, type CardRef } from "./ShareCard";
import type { ShareData } from "./types";

/**
 * "Nəticəni paylaş": opens a preview of the result card; "Şəkli paylaş" turns it into a
 * 1080×1350 PNG and hands it to the phone's share menu (Instagram, WhatsApp, Telegram…).
 * Guests type the name shown on the card once; it is remembered.
 */

const NAME_KEY = "share:name";
const web = Platform.OS === "web";

export function ShareButton({ data, style, compact = false }: { data: ShareData; style?: StyleProp<ViewStyle>; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Nəticəni paylaş"
        onPress={() => {
          tap();
          setOpen(true);
        }}
        style={({ pressed }) => [s.button, compact && s.buttonCompact, pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }, style]}
      >
        <Share2 size={compact ? 16 : 18} color={color.gold} />
        <Text style={[s.buttonText, compact && { fontSize: 14 }]}>{caps("Nəticəni paylaş")}</Text>
      </Pressable>
      {open ? <SharePreview data={data} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** Text version for chats: one line, the Wordle squares as emoji, the game's link. */
export function shareText(data: ShareData): string {
  const game = findGame(data.game);
  const title = game?.title ?? "FutGrid";
  const url = `${SITE_URL}${game?.href ?? ""}`;
  if (data.text) return `${data.text}\n${url}`;
  if (data.kind === "duel") {
    const [a, b] = data.players;
    const name = (i: 0 | 1, fallback: string) => (data.me === i ? "Mən" : fallback);
    return `FutGrid · ${title}: ${name(0, a.name)} ${a.score}–${b.score} ${name(1, b.name)}\n${url}`;
  }
  if (data.kind === "wordle") {
    const squares = data.rows.map((r) => r.map((c) => (c === "g" ? "🟩" : c === "y" ? "🟨" : "⬛")).join("")).join("\n");
    return `FutGrid · ${data.chip ?? title} ${data.score}${data.tail ?? ""}\n${squares}\n${url}`;
  }
  return `FutGrid · ${title}: ${data.score}${data.tail ?? ""} — ${data.verdict.toLocaleLowerCase("az")}\n${url}`;
}

type MyRating = { rank: number | null; rating: number; games: number };

function SharePreview({ data, onClose }: { data: ShareData; onClose: () => void }) {
  const { status, user, authRequest } = useAuth();
  const insets = useSafeAreaInsets();
  const { width: screenW, height: screenH } = useWindowDimensions();
  const card = useRef<CardRef>(null);
  const target = card as unknown as Parameters<typeof captureRef>[0];
  const [guestName, setGuestName] = useState(() => getPref<string>(NAME_KEY, ""));
  const [rating, setRating] = useState<MyRating | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const signed = status === "signed" && user;
  const guest = !signed && (data.kind !== "duel" || data.me !== undefined);

  useEffect(() => {
    if (!signed) return;
    let alive = true;
    authRequest<MyRating>("/ratings/me")
      .then((r) => alive && setRating(r))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [signed, authRequest]);

  const player: CardPlayer = signed
    ? {
        name: user.displayName ?? user.username,
        handle: user.username,
        avatar: mediaUrl(user.avatarUrl),
        rating: rating && rating.games > 0 ? rating.rating : null,
        rank: rating?.rank ?? null,
      }
    : { name: guestName.trim() || "Qonaq" };
  const streak = streakOf(readActivity().days);

  // As large as fits: the whole card, the name field and two buttons on one screen.
  const room = screenH - insets.top - insets.bottom - (guest ? 250 : 190);
  const width = Math.max(220, Math.min(screenW - 32, 460, (room * CARD_W) / CARD_H));

  const shareImage = async () => {
    if (!card.current) return;
    tap();
    setBusy(true);
    setError(null);
    try {
      if (web) {
        const uri = await captureRef(target, { format: "png", width: CARD_W, height: CARD_H, result: "data-uri" });
        await shareOnWeb(uri, shareText(data));
      } else {
        const uri = await captureRef(target, { format: "png", width: CARD_W, height: CARD_H, result: "tmpfile" });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, { mimeType: "image/png", UTI: "public.png", dialogTitle: "Nəticəni paylaş" });
        } else {
          await Share.share({ message: shareText(data) });
        }
      }
    } catch {
      setError("Şəkil hazırlanmadı. Mətn kimi göndərə bilərsən.");
    } finally {
      setBusy(false);
    }
  };

  const shareTextOnly = async () => {
    tap();
    try {
      await Share.share({ message: shareText(data) });
    } catch {
      // closed
    }
  };

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose} statusBarTranslucent>
      <View style={s.backdrop}>
        <ScrollView
          contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16, paddingHorizontal: 16, alignItems: "center" }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[s.head, { width }]}>
            <Text style={s.title}>{caps("Nəticəni paylaş")}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Bağla" hitSlop={10} onPress={onClose} style={s.close}>
              <X size={22} color={color.ink} />
            </Pressable>
          </View>

          <View style={[s.frame, { width: width + 2 }]}>
            <ShareCard ref={card} data={data} player={player} streak={streak} width={width} />
          </View>

          {guest ? (
            <TextInput
              value={guestName}
              onChangeText={(text) => {
                setGuestName(text);
                setPref(NAME_KEY, text);
              }}
              placeholder="Kartda görünəcək adın"
              placeholderTextColor={color.dim}
              maxLength={18}
              autoCapitalize="words"
              autoCorrect={false}
              style={[s.input, { width }]}
            />
          ) : null}

          {error ? <Text style={[s.error, { width }]}>{error}</Text> : null}

          <View style={[s.buttons, { width }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Şəkli paylaş"
              disabled={busy}
              onPress={() => void shareImage()}
              style={({ pressed }) => [s.primary, pressed && { opacity: 0.85 }]}
            >
              {busy ? <ActivityIndicator color={color.onGold} /> : <Share2 size={18} color={color.onGold} />}
              <Text style={s.primaryText}>{caps("Şəkli paylaş")}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Mətn kimi" onPress={() => void shareTextOnly()} style={({ pressed }) => [s.ghost, pressed && { opacity: 0.85 }]}>
              <Text style={s.ghostText}>{caps("Mətn")}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

/** Browser preview: share the picture where the browser can, otherwise download it. */
async function shareOnWeb(dataUri: string, text: string) {
  const blob = await (await fetch(dataUri)).blob();
  const file = new File([blob], "futgrid-netice.png", { type: "image/png" });
  const nav = globalThis.navigator as Navigator & { canShare?: (d: object) => boolean };
  if (nav?.canShare?.({ files: [file] })) {
    await nav.share({ files: [file], title: "FutGrid", text });
    return;
  }
  const link = document.createElement("a");
  link.href = dataUri;
  link.download = file.name;
  link.click();
}

const s = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 48,
    borderRadius: 16,
    backgroundColor: color.goldSoft,
    borderWidth: 1,
    borderColor: "rgba(255,194,61,0.45)",
  },
  buttonCompact: { height: 42, borderRadius: 14 },
  buttonText: { fontFamily: font.displayHeavy, fontSize: 16, letterSpacing: 0.5, color: color.gold },
  backdrop: { flex: 1, backgroundColor: "rgba(3,4,8,0.94)" },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  title: { fontFamily: font.displayHeavy, fontSize: 22, letterSpacing: 0.5, color: color.ink },
  close: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: color.deep },
  frame: { borderRadius: 14, overflow: "hidden", borderWidth: 1, borderColor: color.lineStrong },
  input: {
    marginTop: 12,
    height: 46,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
    fontFamily: font.bodyMedium,
    fontSize: 15,
    color: color.ink,
  },
  error: { marginTop: 10, fontFamily: font.body, fontSize: 13, color: color.bad, textAlign: "center" },
  buttons: { flexDirection: "row", gap: 10, marginTop: 12 },
  primary: { flex: 1, height: 52, borderRadius: 16, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", backgroundColor: color.gold },
  primaryText: { fontFamily: font.displayHeavy, fontSize: 17, color: color.onGold },
  ghost: { width: 96, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color.lineStrong },
  ghostText: { fontFamily: font.displayHeavy, fontSize: 16, color: color.ink },
});
