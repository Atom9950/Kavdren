import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { Clock, ExternalLink, LogOut, RefreshCw, ShieldAlert } from "lucide-react-native";
import { useAuth } from "../contexts/AuthContext";
import { apiRequest } from "../lib/api";

function resolveWebSetupUrl(token: string): string {
  const configured = process.env.EXPO_PUBLIC_WEB_URL;
  if (configured) {
    return `${configured.replace(/\/$/, "")}/admin/roles?token=${encodeURIComponent(token)}`;
  }
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(":")[0];
    return `http://${host}:8081/admin/roles?token=${encodeURIComponent(token)}`;
  }
  return `http://localhost:8081/admin/roles?token=${encodeURIComponent(token)}`;
}

export default function WaitingAccessScreen() {
  const router = useRouter();
  const { user, isAdmin, refreshAccess, signOut } = useAuth();
  const [busy, setBusy] = useState(false);

  const isAdminNeedsSetup = isAdmin && !user?.accessConfigured;

  const handleRefresh = async () => {
    setBusy(true);
    try {
      await refreshAccess();
    } finally {
      setBusy(false);
    }
  };

  const handleOpenWebSetup = async () => {
    if (Platform.OS === "web") {
      router.replace("/admin/roles");
      return;
    }

    setBusy(true);
    try {
      const res = await apiRequest<{ token: string }>("/auth/web-link", {
        method: "POST",
      });
      const url = resolveWebSetupUrl(res.token);
      await Linking.openURL(url);
    } catch (err) {
      Alert.alert(
        "Could not open setup",
        err instanceof Error ? err.message : "Failed to generate setup link"
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-surface px-6 justify-center">
      <View className="items-center gap-4">
        <View className="h-14 w-14 items-center justify-center rounded-2xl bg-surface-tonal">
          {isAdminNeedsSetup ? (
            <ShieldAlert size={28} color="#09090B" strokeWidth={1.5} />
          ) : (
            <Clock size={28} color="#09090B" strokeWidth={1.5} />
          )}
        </View>

        <Text className="text-center font-semibold text-xl text-on-surface">
          {isAdminNeedsSetup
            ? "Configure Organization Access"
            : "Waiting for your admin to give access"}
        </Text>

        <Text className="text-center text-sm text-on-surface-muted leading-5 max-w-sm">
          {isAdminNeedsSetup
            ? "Before your team can use the app, create and publish at least one role with access on the web setup page."
            : user?.email
            ? `Signed in as ${user.email}. Your account is active, and you will get access as soon as an Admin assigns your role.`
            : "Your account is active. You will get access as soon as an Admin assigns your role."}
        </Text>

        <View className="w-full max-w-xs gap-3 mt-4">
          {isAdminNeedsSetup && (
            <Pressable
              onPress={handleOpenWebSetup}
              disabled={busy}
              className="flex-row items-center justify-center gap-2 rounded-xl bg-primary py-3.5 px-4 active:opacity-85"
            >
              {busy ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <ExternalLink size={18} color="#FFFFFF" strokeWidth={1.5} />
                  <Text className="font-semibold text-[15px] text-white">
                    Open Web Role Setup
                  </Text>
                </>
              )}
            </Pressable>
          )}

          <Pressable
            onPress={handleRefresh}
            disabled={busy}
            className="flex-row items-center justify-center gap-2 rounded-xl bg-surface-tonal py-3.5 px-4 active:opacity-85"
          >
            <RefreshCw size={16} color="#09090B" strokeWidth={1.5} />
            <Text className="font-medium text-[15px] text-on-surface">
              Check Access Status
            </Text>
          </Pressable>

          <Pressable
            onPress={signOut}
            className="flex-row items-center justify-center gap-2 rounded-xl py-3 px-4 active:opacity-70"
          >
            <LogOut size={16} color="#71717A" strokeWidth={1.5} />
            <Text className="font-medium text-[14px] text-on-surface-muted">
              Sign Out
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

