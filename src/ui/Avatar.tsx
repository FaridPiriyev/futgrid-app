import { router } from "expo-router";
import { UserRound } from "lucide-react-native";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { mediaUrl } from "../api";
import { useAuth } from "../auth";
import { initial } from "../lib/text";
import { color, font } from "../theme";
import { tap } from "./kit";

/** Profile picture, or the first letter of the name on a blue circle. */
export function Avatar({ name, url, size = 40 }: { name: string; url?: string | null; size?: number }) {
  const src = mediaUrl(url);
  const round = { width: size, height: size, borderRadius: size / 2 };
  if (src) return <Image source={{ uri: src }} style={[round, { backgroundColor: color.deep }]} accessibilityIgnoresInvertColors />;
  return (
    <View style={[round, s.letter]}>
      <Text style={[s.letterText, { fontSize: size * 0.44 }]}>{initial(name)}</Text>
    </View>
  );
}

/** Top-right account button: your avatar when signed in, otherwise opens sign-in. */
export function AccountButton({ size = 48 }: { size?: number }) {
  const { status, user } = useAuth();
  const signed = status === "signed" && user;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={signed ? "Hesabım" : "Daxil ol"}
      hitSlop={8}
      onPress={() => {
        tap();
        router.push(signed ? "/profile" : "/auth");
      }}
      style={({ pressed }) => [s.button, { width: size, height: size, borderRadius: Math.round(size / 3) }, pressed && { opacity: 0.8 }]}
    >
      {status === "loading" ? (
        <ActivityIndicator size="small" color={color.soft} />
      ) : signed ? (
        <Avatar name={user.displayName ?? user.username} url={user.avatarUrl} size={size - 8} />
      ) : (
        <UserRound size={Math.round(size * 0.54)} color={color.ink} />
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  button: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(5,6,10,0.55)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
  },
  letter: { backgroundColor: color.accent, alignItems: "center", justifyContent: "center" },
  letterText: { fontFamily: font.displayHeavy, color: color.ink },
});
