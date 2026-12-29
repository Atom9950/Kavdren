import React from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { KavdrenLogo } from "./KavdrenLogo";
import { NavbarBellIcon, NavbarTeamIcon } from "./CardIcons";
import { useAuth } from "../contexts/AuthContext";

interface SiteCoreHeaderProps {
  onPressLogo?: () => void;
  onPressNotifications?: () => void;
  onPressProfile?: () => void;
  initials?: string;
}

function getInitials(name?: string): string {
  if (!name) return "AK";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Shared top bar with geometric Kavdren SVG mark, notifications, and profile pill.
 */
export function SiteCoreHeader({
  onPressLogo,
  onPressNotifications,
  onPressProfile,
  initials,
}: SiteCoreHeaderProps) {
  const router = useRouter();
  const { user, isAdmin, can, signOut } = useAuth();
  const displayInitials = initials || getInitials(user?.name);

  const handleProfilePress = () => {
    if (onPressProfile) {
      onPressProfile();
      return;
    }

    const actions = [
      ...(isAdmin || can("users.view")
        ? [{ text: "Team & Access", onPress: () => router.push("/team") }]
        : []),
      ...(isAdmin
        ? [{ text: "Role Setup", onPress: () => router.push("/admin/roles") }]
        : []),
      { text: "Sign Out", style: "destructive" as const, onPress: () => signOut() },
      { text: "Close", style: "cancel" as const },
    ];

    Alert.alert(
      user?.name || "Kavdren User",
      user ? `${user.email} · ${user.role?.name ?? "No Role"}` : "Workspace Member",
      actions
    );
  };

  return (
    <View className="flex-row items-center justify-between pt-2">
      <Pressable
        onPress={onPressLogo}
        accessibilityLabel="Kavdren Home"
        className="items-center justify-center active:opacity-70"
      >
        <KavdrenLogo size={24} />
      </Pressable>

      <View className="flex-row items-center gap-2">
        {(isAdmin || can("users.view")) && (
          <Pressable
            onPress={() => router.push("/team")}
            accessibilityLabel="Team and Access"
            className="h-9 w-9 items-center justify-center rounded-full active:bg-surface-tonal"
          >
            <NavbarTeamIcon size={20} />
          </Pressable>
        )}

        <Pressable
          onPress={onPressNotifications}
          accessibilityLabel="Notifications"
          className="h-9 w-9 items-center justify-center rounded-full active:bg-surface-tonal"
        >
          <NavbarBellIcon size={20} />
        </Pressable>

        <Pressable
          onPress={handleProfilePress}
          accessibilityLabel="Account profile"
          className="h-9 w-9 items-center justify-center rounded-full bg-surface-tonal active:bg-surface-tonal-hover"
        >
          <Text className="font-medium text-[13px] tracking-[-0.01em] text-on-surface-tonal">
            {displayInitials}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
