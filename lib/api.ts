import * as SecureStore from "expo-secure-store";
import Constants from "expo-constants";

function resolveApiUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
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

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "admin" | "manager" | "site_store" | "accounts";
}

export interface SessionResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

// Single-flight refresh lock so concurrent 401s share one /auth/refresh call
let refreshPromise: Promise<string | null> | null = null;

export async function getStoredTokens() {
  const [accessToken, refreshToken] = await Promise.all([
    SecureStore.getItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.getItemAsync(REFRESH_TOKEN_KEY),
  ]);
  return { accessToken, refreshToken };
}

export async function storeTokens(accessToken: string, refreshToken: string) {
  await Promise.all([
    SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken),
    SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken),
  ]);
}

export async function clearStoredTokens() {
  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
  ]);
}

async function performSingleFlightRefresh(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
      if (!refreshToken) return null;

      const res = await fetch(`${API_URL}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });

      if (!res.ok) {
        await clearStoredTokens();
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
    const token = await SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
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

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }

  return data as T;
}

