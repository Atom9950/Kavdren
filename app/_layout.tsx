import "../global.css";
import React, { useEffect } from "react";
import { Platform } from "react-native";
import { Stack, useGlobalSearchParams, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
} from "@expo-google-fonts/plus-jakarta-sans";
import { AuthProvider, useAuth } from "../contexts/AuthContext";
import { KavdrenSplash } from "../components/KavdrenSplash";

SplashScreen.preventAutoHideAsync();

const AUTH_ROUTES = new Set(["login", "activate", "setup", "reset-password"]);

function RootNavigator() {
  const { user, isLoading, needsSetup } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const params = useGlobalSearchParams<{ token?: string }>();

  useEffect(() => {
    if (isLoading) return;

    const currentRoute = segments[0] ?? "";
    const inAuthGroup = AUTH_ROUTES.has(currentRoute);
    const inAdminRoles = currentRoute === "admin";
    const inWaiting = currentRoute === "waiting-access";

    if (!user) {
      // Allow /admin/roles?token=... to exchange its one-time web login link
      if (inAdminRoles && typeof params.token === "string" && params.token.length > 0) {
        return;
      }
      if (needsSetup && currentRoute !== "setup") {
        router.replace("/setup");
      } else if (!needsSetup && !inAuthGroup) {
        router.replace("/login");
      }
      return;
    }

    const isAdmin = Boolean(user.role?.isSystemAdmin);
    const hasAccess = Boolean(user.role) && (user.accessConfigured || isAdmin);

    if (!user.role || (!user.accessConfigured && !isAdmin)) {
      if (!inWaiting) {
        router.replace("/waiting-access");
      }
      return;
    }

    if (isAdmin && !user.accessConfigured) {
      if (Platform.OS === "web") {
        if (!inAdminRoles) {
          router.replace("/admin/roles");
        }
      } else if (!inWaiting) {
        router.replace("/waiting-access");
      }
      return;
    }

    if (hasAccess && (inAuthGroup || inWaiting)) {
      router.replace("/(tabs)");
    }
  }, [user, isLoading, needsSetup, segments, router, params.token]);

  if (isLoading) {
    return <KavdrenSplash />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: "#FFFFFF" },
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="login" />
      <Stack.Screen name="activate" />
      <Stack.Screen name="setup" />
      <Stack.Screen name="reset-password" />
      <Stack.Screen name="waiting-access" />
      <Stack.Screen name="admin/roles" />
      <Stack.Screen name="team" />
      <Stack.Screen name="approvals" />
      <Stack.Screen name="sites/[id]" />
      <Stack.Screen
        name="invite-member"
        options={{
          presentation: "modal",
          animation: "slide_from_bottom",
        }}
      />
      <Stack.Screen
        name="new-site"
        options={{
          presentation: "modal",
          animation: "slide_from_bottom",
        }}
      />
      <Stack.Screen
        name="new-site-client"
        options={{
          presentation: "modal",
          animation: "slide_from_right",
        }}
      />
      <Stack.Screen
        name="new-material"
        options={{
          presentation: "modal",
          animation: "slide_from_bottom",
        }}
      />
      <Stack.Screen
        name="new-issue"
        options={{
          presentation: "modal",
          animation: "slide_from_bottom",
        }}
      />
      <Stack.Screen
        name="new-daily-log"
        options={{
          presentation: "modal",
          animation: "slide_from_bottom",
        }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <RootNavigator />
    </AuthProvider>
  );
}
