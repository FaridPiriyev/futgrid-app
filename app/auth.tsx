import { router } from "expo-router";
import { AtSign, Eye, EyeOff, Lock, Mail, MailCheck, UserRound, X, type LucideIcon } from "lucide-react-native";
import { useRef, useState, type RefObject } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ApiError, request } from "../src/api";
import { useAuth } from "../src/auth";
import { caps, isEmail, isUsername } from "../src/lib/text";
import { openSite } from "../src/links";
import { color, font, radius } from "../src/theme";
import { Button, tap } from "../src/ui/kit";

type Mode = "login" | "register";

/** Sign in or sign up: Google, or e-mail + password. Same accounts as futgrid.az. */
export default function AuthScreen() {
  const { login, register, signInWithGoogle } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState<"form" | "google" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [unverified, setUnverified] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const passwordRef = useRef<TextInput>(null);

  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));
  /** Signed in: close the sheet and go back to where it was opened. */
  const done = close;

  const switchMode = (next: Mode) => {
    tap();
    setMode(next);
    setError(null);
    setNotice(null);
    setUnverified(false);
  };

  const fail = (e: unknown) => {
    if (e instanceof ApiError) {
      setUnverified(e.code === "EMAIL_NOT_VERIFIED");
      setError(e.message);
    } else {
      setError("Xəta baş verdi. Yenidən cəhd et.");
    }
  };

  const submit = async () => {
    setError(null);
    setNotice(null);
    setUnverified(false);
    if (!isEmail(email)) return setError("E-poçt ünvanını düzgün yaz.");
    if (mode === "register") {
      if (!isUsername(username)) return setError("İstifadəçi adı 3-20 simvol olmalıdır: latın hərfi, rəqəm və _.");
      if (password.length < 8) return setError("Şifrə ən azı 8 simvol olmalıdır.");
    } else if (!password) {
      return setError("Şifrəni yaz.");
    }
    setBusy("form");
    try {
      if (mode === "login") {
        await login(email, password);
        done();
      } else {
        await register({ email, username, password, displayName });
        setSentTo(email.trim());
        setPassword("");
      }
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const google = async () => {
    setError(null);
    setNotice(null);
    setBusy("google");
    try {
      if ((await signInWithGoogle()) === "ok") done();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const resend = async (to: string) => {
    try {
      await request("/auth/resend-verification", { method: "POST", body: { email: to.trim() } });
      setNotice("Təsdiq linkini yenidən göndərdik. Spam qovluğuna da bax.");
      setError(null);
    } catch (e) {
      fail(e);
    }
  };

  const forgot = async () => {
    setError(null);
    if (!isEmail(email)) return setError("Əvvəlcə e-poçt ünvanını yaz, sonra “Şifrəni unutmusan?” düyməsinə bas.");
    try {
      await request("/auth/forgot-password", { method: "POST", body: { email: email.trim() } });
      setNotice("Bu e-poçt qeydiyyatdadırsa, şifrəni yeniləmək üçün link göndərdik.");
    } catch (e) {
      fail(e);
    }
  };

  // ---- after sign-up: check your inbox ----------------------------------------------------------
  if (sentTo) {
    return (
      <SafeAreaView style={s.screen} edges={["top", "bottom"]}>
        <View style={{ paddingHorizontal: 20 }}>
          <CloseButton onPress={close} />
        </View>
        <View style={s.sent}>
          <View style={s.sentIcon}>
            <MailCheck size={34} color={color.good} />
          </View>
          <Text style={s.title}>{caps("E-poçtunu yoxla")}</Text>
          <Text style={[s.lead, { textAlign: "center" }]}>
            <Text style={{ color: color.ink, fontFamily: font.bodySemi }}>{sentTo}</Text> ünvanına təsdiq linki göndərdik. Linkə
            toxun, sonra bura qayıdıb daxil ol.
          </Text>
          {notice ? <Text style={s.notice}>{notice}</Text> : null}
          {error ? <Text style={s.error}>{error}</Text> : null}
          <Button
            title="Daxil ol"
            onPress={() => {
              setSentTo(null);
              setMode("login");
              setNotice(null);
            }}
            style={{ alignSelf: "stretch", marginTop: 22 }}
          />
          <Pressable accessibilityRole="button" onPress={() => resend(sentTo)} hitSlop={8} style={{ marginTop: 16 }}>
            <Text style={s.link}>Linki yenidən göndər</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.screen} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <CloseButton onPress={close} />

          <Text style={s.title}>{caps(mode === "login" ? "Xoş gəldin" : "Hesab yarat")}</Text>
          <Text style={s.lead}>
            {mode === "login"
              ? "futgrid.az hesabınla daxil ol: reytinqin, dostların və nəticələrin burada da olacaq."
              : "Bir hesab həm saytda, həm tətbiqdə işləyir. Hamı 1000 reytinqlə başlayır."}
          </Text>

          <View style={s.tabs} accessibilityRole="tablist">
            {(["login", "register"] as const).map((m) => (
              <Pressable
                key={m}
                accessibilityRole="tab"
                accessibilityState={{ selected: mode === m }}
                onPress={() => switchMode(m)}
                style={[s.tab, mode === m && s.tabOn]}
              >
                <Text style={[s.tabText, mode === m && { color: color.ink }]}>
                  {caps(m === "login" ? "Daxil ol" : "Qeydiyyat")}
                </Text>
              </Pressable>
            ))}
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Google ilə davam et"
            disabled={busy !== null}
            onPress={google}
            style={({ pressed }) => [s.google, (pressed || busy === "google") && { opacity: 0.8 }]}
          >
            {busy === "google" ? (
              <ActivityIndicator color={color.onGold} />
            ) : (
              <>
                <Text style={s.googleG}>G</Text>
                <Text style={s.googleText}>Google ilə davam et</Text>
              </>
            )}
          </Pressable>

          <View style={s.or}>
            <View style={s.orLine} />
            <Text style={s.orText}>və ya e-poçt ilə</Text>
            <View style={s.orLine} />
          </View>

          <View style={{ gap: 12 }}>
            <Field
              icon={Mail}
              label="E-poçt"
              value={email}
              onChangeText={setEmail}
              placeholder="ad@mail.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
            {mode === "register" ? (
              <>
                <Field
                  icon={AtSign}
                  label="İstifadəçi adı"
                  value={username}
                  onChangeText={setUsername}
                  placeholder="3-20 simvol: hərf, rəqəm, _"
                  autoCapitalize="none"
                  autoComplete="username-new"
                  textContentType="username"
                />
                <Field
                  icon={UserRound}
                  label="Görünən ad (istəyə bağlı)"
                  value={displayName}
                  onChangeText={setDisplayName}
                  placeholder="Məs. Farid"
                  autoComplete="name"
                  textContentType="nickname"
                />
              </>
            ) : null}
            <PasswordField
              inputRef={passwordRef}
              value={password}
              onChangeText={setPassword}
              isNew={mode === "register"}
              onSubmitEditing={submit}
            />
          </View>

          {mode === "login" ? (
            <Pressable accessibilityRole="button" onPress={forgot} hitSlop={8} style={{ alignSelf: "flex-end", marginTop: 10 }}>
              <Text style={s.link}>Şifrəni unutmusan?</Text>
            </Pressable>
          ) : null}

          {error ? (
            <View style={s.errorBox} accessibilityLiveRegion="polite">
              <Text style={s.error}>{error}</Text>
              {unverified ? (
                <Pressable accessibilityRole="button" onPress={() => resend(email)} hitSlop={8}>
                  <Text style={[s.link, { marginTop: 6 }]}>Təsdiq linkini yenidən göndər</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
          {notice ? <Text style={s.notice}>{notice}</Text> : null}

          <Button
            title={busy === "form" ? "Gözlə…" : mode === "login" ? "Daxil ol" : "Qeydiyyatdan keç"}
            onPress={submit}
            disabled={busy !== null}
            style={{ marginTop: 18 }}
          />

          {mode === "register" ? (
            <Text style={s.terms}>
              Qeydiyyatdan keçməklə{" "}
              <Text style={s.termsLink} onPress={() => openSite("/istifade-sertleri")}>
                İstifadə şərtlərini
              </Text>{" "}
              və{" "}
              <Text style={s.termsLink} onPress={() => openSite("/mexfilik-siyaseti")}>
                Məxfilik siyasətini
              </Text>{" "}
              qəbul edirsən.
            </Text>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function CloseButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Bağla" hitSlop={10} onPress={onPress} style={s.close}>
      <X size={20} color={color.soft} />
    </Pressable>
  );
}

function Field({ icon: Icon, label, ...input }: { icon: LucideIcon; label: string } & TextInputProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View>
      <Text style={s.label}>{label}</Text>
      <View style={[s.field, focused && s.fieldOn]}>
        <Icon size={18} color={focused ? color.accentHi : color.faint} />
        <TextInput
          {...input}
          accessibilityLabel={label}
          placeholderTextColor={color.dim}
          autoCorrect={false}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={s.input}
        />
      </View>
    </View>
  );
}

function PasswordField({
  inputRef,
  value,
  onChangeText,
  isNew,
  onSubmitEditing,
}: {
  inputRef: RefObject<TextInput | null>;
  value: string;
  onChangeText: (v: string) => void;
  isNew: boolean;
  onSubmitEditing: () => void;
}) {
  const [shown, setShown] = useState(false);
  const [focused, setFocused] = useState(false);
  return (
    <View>
      <Text style={s.label}>Şifrə</Text>
      <View style={[s.field, focused && s.fieldOn]}>
        <Lock size={18} color={focused ? color.accentHi : color.faint} />
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChangeText}
          accessibilityLabel="Şifrə"
          placeholder={isNew ? "Ən azı 8 simvol" : "Şifrən"}
          placeholderTextColor={color.dim}
          secureTextEntry={!shown}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete={isNew ? "new-password" : "current-password"}
          textContentType={isNew ? "newPassword" : "password"}
          returnKeyType="go"
          onSubmitEditing={onSubmitEditing}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={s.input}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={shown ? "Şifrəni gizlət" : "Şifrəni göstər"}
          hitSlop={10}
          onPress={() => setShown((v) => !v)}
        >
          {shown ? <EyeOff size={18} color={color.muted} /> : <Eye size={18} color={color.muted} />}
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.page },
  content: { paddingHorizontal: 20, paddingBottom: 40 },
  close: {
    alignSelf: "flex-end",
    marginTop: 8,
    marginRight: 4,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  title: { fontFamily: font.displayBlack, fontSize: 36, lineHeight: 38, color: color.ink, marginTop: 8 },
  lead: { fontFamily: font.body, fontSize: 15, lineHeight: 22, color: color.muted, marginTop: 8 },
  tabs: {
    flexDirection: "row",
    padding: 4,
    gap: 4,
    marginTop: 22,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  tab: { flex: 1, height: 42, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  tabOn: { backgroundColor: color.deep },
  tabText: { fontFamily: font.display, fontSize: 15, letterSpacing: 0.8, color: color.faint },
  google: {
    marginTop: 18,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: color.ink,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  googleG: { fontFamily: font.bodyBold, fontSize: 20, color: "#1E4BFF" },
  googleText: { fontFamily: font.bodySemi, fontSize: 16, color: color.onGold },
  or: { flexDirection: "row", alignItems: "center", gap: 10, marginVertical: 18 },
  orLine: { flex: 1, height: 1, backgroundColor: color.line },
  orText: { fontFamily: font.body, fontSize: 13, color: color.faint },
  label: { fontFamily: font.bodySemi, fontSize: 13, color: color.soft, marginBottom: 6 },
  field: {
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.lineStrong,
    backgroundColor: color.surface,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
  },
  fieldOn: { borderColor: color.accent },
  input: { flex: 1, height: "100%", fontFamily: font.body, fontSize: 16, color: color.ink },
  link: { fontFamily: font.bodySemi, fontSize: 14, color: color.accentHi },
  errorBox: {
    marginTop: 14,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: color.badSoft,
    borderWidth: 1,
    borderColor: "rgba(248,113,113,0.35)",
  },
  error: { fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: color.bad },
  notice: { marginTop: 14, fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: color.good },
  terms: { marginTop: 16, fontFamily: font.body, fontSize: 12, lineHeight: 18, color: color.faint, textAlign: "center" },
  termsLink: { color: color.muted, textDecorationLine: "underline" },
  sent: { flex: 1, paddingHorizontal: 24, alignItems: "center", justifyContent: "center" },
  sentIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: color.goodSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
});
