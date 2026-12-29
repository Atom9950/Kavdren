import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AppState, AppStateStatus } from "react-native";
import * as LocalAuthentication from "expo-local-authentication";
import {
  apiRequest,
  AuthUser,
  clearStoredTokens,
  FieldAccessLevel,
  getStoredTokens,
  registerForbiddenHandler,
  SessionResponse,
  storeTokens,
} from "../lib/api";

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  needsSetup: boolean;
  isAdmin: boolean;
  can: (permission: string) => boolean;
  fieldAccess: (module: string, group: string) => FieldAccessLevel;
  refreshAccess: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithWebToken: (token: string) => Promise<void>;
  activateAccount: (input: {
    email: string;
    inviteCode: string;
    name?: string;
    password: string;
  }) => Promise<void>;
  setupAdmin: (input: {
    companyName: string;
    name: string;
    email: string;
    password: string;
  }) => Promise<void>;
  unlockWithBiometrics: () => Promise<boolean>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const refreshingRef = useRef(false);

  const refreshAccess = useCallback(async () => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    try {
      const { accessToken, refreshToken } = await getStoredTokens();
      if (!accessToken && !refreshToken) return;
      const me = await apiRequest<{ user: AuthUser }>("/auth/me");
      setUser(me.user);
    } catch {
      // Ignore transient errors during background refresh
    } finally {
      refreshingRef.current = false;
    }
  }, []);

  const bootstrap = useCallback(async () => {
    try {
      const status = await apiRequest<{ needsSetup: boolean }>("/auth/status", {
        skipAuth: true,
      }).catch(() => ({ needsSetup: false }));

      setNeedsSetup(status.needsSetup);

      const { accessToken, refreshToken } = await getStoredTokens();
      if (accessToken || refreshToken) {
        const me = await apiRequest<{ user: AuthUser }>("/auth/me");
        setUser(me.user);
      }
    } catch {
      await clearStoredTokens();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  // Refresh access when app returns to foreground or receives a 403
  useEffect(() => {
    registerForbiddenHandler(() => {
      refreshAccess();
    });

    const sub = AppState.addEventListener("change", (nextState: AppStateStatus) => {
      if (nextState === "active") {
        refreshAccess();
      }
    });

    return () => {
      registerForbiddenHandler(null);
      sub.remove();
    };
  }, [refreshAccess]);

  const applySession = async (session: SessionResponse) => {
    await storeTokens(session.accessToken, session.refreshToken);
    setNeedsSetup(false);
    setUser(session.user);
  };

  const signIn = async (email: string, password: string) => {
    const session = await apiRequest<SessionResponse>("/auth/login", {
      method: "POST",
      skipAuth: true,
      body: JSON.stringify({ email, password }),
    });
    await applySession(session);
  };

  const signInWithWebToken = async (token: string) => {
    const session = await apiRequest<SessionResponse>("/auth/web-login", {
      method: "POST",
      skipAuth: true,
      body: JSON.stringify({ token }),
    });
    await applySession(session);
  };

  const activateAccount = async (input: {
    email: string;
    inviteCode: string;
    name?: string;
    password: string;
  }) => {
    const session = await apiRequest<SessionResponse>("/auth/activate", {
      method: "POST",
      skipAuth: true,
      body: JSON.stringify(input),
    });
    await applySession(session);
  };

  const setupAdmin = async (input: {
    companyName: string;
    name: string;
    email: string;
    password: string;
  }) => {
    const session = await apiRequest<SessionResponse>("/auth/setup", {
      method: "POST",
      skipAuth: true,
      body: JSON.stringify(input),
    });
    await applySession(session);
  };

  const unlockWithBiometrics = async (): Promise<boolean> => {
    const { refreshToken } = await getStoredTokens();
    if (!refreshToken) {
      throw new Error("Sign in once with your password before enabling Face ID.");
    }

    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();
    if (!hasHardware || !isEnrolled) {
      throw new Error("Biometric authentication is not configured on this device.");
    }

    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: "Unlock Kavdren",
      fallbackLabel: "Use password",
    });

    if (!result.success) return false;

    const me = await apiRequest<{ user: AuthUser }>("/auth/me");
    setUser(me.user);
    return true;
  };

  const signOut = async () => {
    const { refreshToken } = await getStoredTokens();
    await apiRequest("/auth/logout", {
      method: "POST",
      skipAuth: true,
      body: JSON.stringify({ refreshToken }),
    }).catch(() => {});
    await clearStoredTokens();
    setUser(null);
  };

  const isAdmin = Boolean(user?.role?.isSystemAdmin);

  const can = useCallback(
    (permission: string): boolean => {
      if (!user || !user.role) return false;
      if (user.role.isSystemAdmin) return true;
      if (!user.accessConfigured) return false;
      return user.permissions?.[permission] === true;
    },
    [user]
  );

  const fieldAccess = useCallback(
    (module: string, group: string): FieldAccessLevel => {
      if (!user || !user.role) return "hidden";
      if (user.role.isSystemAdmin) return "edit";
      if (!user.accessConfigured) return "hidden";
      return user.fieldAccess?.[module]?.[group] ?? "hidden";
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        needsSetup,
        isAdmin,
        can,
        fieldAccess,
        refreshAccess,
        signIn,
        signInWithWebToken,
        activateAccount,
        setupAdmin,
        unlockWithBiometrics,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
