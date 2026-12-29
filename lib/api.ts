import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import Constants from "expo-constants";

function resolveApiUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  if (
    Platform.OS === "web" &&
    typeof window !== "undefined" &&
    window.location?.hostname
  ) {
    return `${window.location.protocol}//${window.location.hostname}:4000/api`;
  }
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(":")[0];
    return `http://${host}:4000/api`;
  }
  return "http://localhost:4000/api";
}

export const API_URL = resolveApiUrl();

const ACCESS_TOKEN_KEY = "kavdren_access_token";
const REFRESH_TOKEN_KEY = "kavdren_refresh_token";

export type FieldAccessLevel = "hidden" | "view" | "edit";

export interface AuthRole {
  id: string;
  slug: string;
  name: string;
  isSystemAdmin: boolean;
  policyVersion: number;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: AuthRole | null;
  scope: "all" | "assigned";
  permissions: Record<string, boolean>;
  fieldAccess: Record<string, Record<string, FieldAccessLevel>>;
  policyVersion: number;
  accessConfigured: boolean;
}

export interface SessionResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

let onForbiddenCallback: (() => void) | null = null;
export function registerForbiddenHandler(cb: (() => void) | null) {
  onForbiddenCallback = cb;
}

// Single-flight refresh lock so concurrent 401s share one /auth/refresh call
let refreshPromise: Promise<string | null> | null = null;

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    try {
      return typeof localStorage !== "undefined" ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(key);
}

async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(key, value);
    } catch {}
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function deleteItem(key: string): Promise<void> {
  if (Platform.OS === "web") {
    try {
      if (typeof localStorage !== "undefined") localStorage.removeItem(key);
    } catch {}
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export async function getStoredTokens() {
  const [accessToken, refreshToken] = await Promise.all([
    getItem(ACCESS_TOKEN_KEY),
    getItem(REFRESH_TOKEN_KEY),
  ]);
  return { accessToken, refreshToken };
}

export async function storeTokens(accessToken: string, refreshToken: string) {
  await Promise.all([
    setItem(ACCESS_TOKEN_KEY, accessToken),
    setItem(REFRESH_TOKEN_KEY, refreshToken),
  ]);
}

export async function clearStoredTokens() {
  await Promise.all([
    deleteItem(ACCESS_TOKEN_KEY),
    deleteItem(REFRESH_TOKEN_KEY),
  ]);
}

async function performSingleFlightRefresh(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const refreshToken = await getItem(REFRESH_TOKEN_KEY);
      if (!refreshToken) return null;

      const res = await fetch(`${API_URL}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });

      if (!res.ok) {
        if (res.status === 401) {
          await clearStoredTokens();
        }
        return null;
      }

      const data = (await res.json()) as SessionResponse;
      await storeTokens(data.accessToken, data.refreshToken);
      return data.accessToken;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {}
): Promise<T> {
  const { skipAuth, headers, ...rest } = options;
  const reqHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    ...(headers as Record<string, string>),
  };

  if (!skipAuth) {
    const token = await getItem(ACCESS_TOKEN_KEY);
    if (token) {
      reqHeaders.Authorization = `Bearer ${token}`;
    }
  }

  let res = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: reqHeaders,
  });

  if (res.status === 401 && !skipAuth) {
    const newAccessToken = await performSingleFlightRefresh();
    if (newAccessToken) {
      reqHeaders.Authorization = `Bearer ${newAccessToken}`;
      res = await fetch(`${API_URL}${path}`, {
        ...rest,
        headers: reqHeaders,
      });
    }
  }

  if (res.status === 403 && !skipAuth && onForbiddenCallback) {
    onForbiddenCallback();
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }

  return data as T;
}
