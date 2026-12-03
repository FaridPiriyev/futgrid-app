import * as Crypto from "expo-crypto";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Platform } from "react-native";
import { API_URL, ApiError, request } from "./api";
import { getGuestId } from "./lib/guest";
import { deleteSecret, readSecret, writeSecret } from "./lib/secure";
import { base64ToBase64Url, bytesToBase64Url } from "./lib/text";

/**
 * Sign-in for the app, on the same accounts as futgrid.az.
 * - E-mail + password: /auth/login, /auth/register (the server e-mails a confirmation link).
 * - Google: in-app browser → /auth/google?redirect&challenge → one-time code → /auth/mobile/exchange.
 * The access token stays in memory; the refresh token is in the keychain and rotates on refresh.
 */

export type User = {
  id: string;
  email: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  role: "user" | "moderator" | "admin";
  emailVerified: boolean;
  createdAt: string;
};

type TokenResponse = { user: User; accessToken: string; refreshToken: string; expiresIn: number };

export type RegisterInput = { email: string; username: string; password: string; displayName?: string };

type AuthContext = {
  status: "loading" | "guest" | "signed";
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  signInWithGoogle: () => Promise<"ok" | "cancelled">;
  logout: () => Promise<void>;
  /** Calls the API as the signed-in user; refreshes the token when it has expired. */
  authRequest: <T>(path: string, options?: Parameters<typeof request>[1]) => Promise<T>;
  /** Calls the API as the signed-in user, or as a guest when nobody is signed in (games). */
  playerRequest: <T>(path: string, options?: Parameters<typeof request>[1]) => Promise<T>;
};

const REFRESH_KEY = "futgrid.refreshToken";
const Ctx = createContext<AuthContext | null>(null);

WebBrowser.maybeCompleteAuthSession();

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthContext["status"]>("loading");
  const [user, setUser] = useState<User | null>(null);
  const access = useRef<{ token: string; expiresAt: number } | null>(null);
  const refreshing = useRef<Promise<string | null> | null>(null);

  const accept = useCallback(async (data: TokenResponse) => {
    access.current = { token: data.accessToken, expiresAt: Date.now() + data.expiresIn * 1000 };
    await writeSecret(REFRESH_KEY, data.refreshToken);
    setUser(data.user);
    setStatus("signed");
  }, []);

  const signOutLocally = useCallback(async () => {
    access.current = null;
    await deleteSecret(REFRESH_KEY);
    setUser(null);
    setStatus("guest");
  }, []);

  /** New access token from the stored refresh token. One refresh at a time. */
  const refresh = useCallback((): Promise<string | null> => {
    if (refreshing.current) return refreshing.current;
    const run = (async () => {
      const refreshToken = await readSecret(REFRESH_KEY);
      if (!refreshToken) {
        setStatus("guest");
        return null;
      }
      try {
        const data = await request<TokenResponse>("/auth/refresh", { method: "POST", body: { refreshToken } });
        await accept(data);
        return data.accessToken;
      } catch (error) {
        // Offline: keep the refresh token and try again later. Rejected: sign out.
        if (error instanceof ApiError && error.code === "NETWORK") {
          setStatus((s) => (s === "loading" ? "guest" : s));
          return null;
        }
        await signOutLocally();
        return null;
      }
    })();
    refreshing.current = run;
    void run.finally(() => {
      refreshing.current = null;
    });
    return run;
  }, [accept, signOutLocally]);

  // On start: sign back in with the saved refresh token.
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const authRequest = useCallback(
    async <T,>(path: string, options: Parameters<typeof request>[1] = {}): Promise<T> => {
      let token = access.current && access.current.expiresAt - Date.now() > 30_000 ? access.current.token : await refresh();
      if (!token) throw new ApiError("UNAUTHENTICATED", "Davam etmək üçün daxil ol.", 401);
      try {
        return await request<T>(path, { ...options, token });
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 401) throw error;
        token = await refresh();
        if (!token) throw error;
        return request<T>(path, { ...options, token });
      }
    },
    [refresh],
  );

  const playerRequest = useCallback(
    async <T,>(path: string, options: Parameters<typeof request>[1] = {}): Promise<T> => {
      const token =
        access.current && access.current.expiresAt - Date.now() > 30_000 ? access.current.token : await refresh();
      if (token) {
        try {
          return await request<T>(path, { ...options, token });
        } catch (error) {
          if (!(error instanceof ApiError) || error.status !== 401) throw error;
          const fresh = await refresh();
          if (fresh) return request<T>(path, { ...options, token: fresh });
        }
      }
      return request<T>(path, { ...options, guestId: await getGuestId() });
    },
    [refresh],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await request<TokenResponse>("/auth/login", {
        method: "POST",
        body: { email: email.trim(), password },
      });
      await accept(data);
    },
    [accept],
  );

  const register = useCallback(async (input: RegisterInput) => {
    const displayName = input.displayName?.trim();
    await request("/auth/register", {
      method: "POST",
      body: {
        email: input.email.trim(),
        username: input.username.trim(),
        password: input.password,
        locale: "az",
        ...(displayName ? { displayName } : {}),
      },
    });
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<"ok" | "cancelled"> => {
    if (Platform.OS === "web") {
      throw new ApiError("WEB", "Google ilə giriş telefonda işləyir. Brauzerdə e-poçt ilə daxil ol.");
    }
    // futgrid://auth in the built app, exp://192.168.x.x:8081/--/auth in Expo Go.
    const redirect = Linking.createURL("auth");
    const verifier = bytesToBase64Url(Crypto.getRandomBytes(32));
    const challenge = base64ToBase64Url(
      await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, {
        encoding: Crypto.CryptoEncoding.BASE64,
      }),
    );
    const url = `${API_URL}/auth/google?redirect=${encodeURIComponent(redirect)}&challenge=${challenge}`;
    const result = await WebBrowser.openAuthSessionAsync(url, redirect);
    if (result.type !== "success") return "cancelled";

    const params = Linking.parse(result.url).queryParams ?? {};
    const code = typeof params.code === "string" ? params.code : null;
    const error = typeof params.error === "string" ? params.error : null;
    if (!code) {
      if (error === "cancelled") return "cancelled";
      throw new ApiError("OAUTH_FAILED", GOOGLE_ERRORS[error ?? ""] ?? "Google ilə giriş alınmadı. Yenidən cəhd et.");
    }
    const data = await request<TokenResponse>("/auth/mobile/exchange", { method: "POST", body: { code, verifier } });
    await accept(data);
    return "ok";
  }, [accept]);

  const logout = useCallback(async () => {
    const refreshToken = await readSecret(REFRESH_KEY);
    if (refreshToken) {
      await request("/auth/logout", { method: "POST", body: { refreshToken } }).catch(() => {});
    }
    await signOutLocally();
  }, [signOutLocally]);

  const value = useMemo<AuthContext>(
    () => ({ status, user, login, register, signInWithGoogle, logout, authRequest, playerRequest }),
    [status, user, login, register, signInWithGoogle, logout, authRequest, playerRequest],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

const GOOGLE_ERRORS: Record<string, string> = {
  not_configured: "Google ilə giriş hələ aktiv deyil.",
  unverified: "Google hesabının e-poçtu təsdiqlənməyib.",
  blocked: "Bu hesab bloklanıb.",
  deleted: "Bu hesab silinib.",
  state: "Giriş vaxtı bitdi. Yenidən cəhd et.",
};

export function useAuth(): AuthContext {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
