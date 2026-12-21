import React from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { Bell } from "lucide-react-native";

interface SiteCoreHeaderProps {
  onPressLogo?: () => void;
  onPressNotifications?: () => void;
  onPressProfile?: () => void;
  initials?: string;
}

/**
 * Shared top bar with geometric SiteCore SVG mark, notifications, and profile pill.
 */
export function SiteCoreHeader({
  onPressLogo,
  onPressNotifications,
  onPressProfile,
  initials = "AK",
}: SiteCoreHeaderProps) {
  return (
    <View className="flex-row items-center justify-between pt-2">
      <Pressable
        onPress={onPressLogo}
        accessibilityLabel="SiteCore Home"
        className="items-center justify-center active:opacity-70"
      >
        <Svg
          width={24}
          height={24}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#09090B"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <Rect x={3} y={3} width={18} height={18} rx={4} />
          <Path d="M9 3v18" />
          <Path d="M9 12h12" />
        </Svg>
      </Pressable>

      <View className="flex-row items-center gap-3">
        <Pressable
          onPress={onPressNotifications}
          accessibilityLabel="Notifications"
          className="h-9 w-9 items-center justify-center rounded-full active:bg-surface-tonal"
        >
          <Bell size={20} color="#09090B" strokeWidth={1.5} />
        </Pressable>

        <Pressable
          onPress={onPressProfile}
          accessibilityLabel="Account profile"
          className="h-9 w-9 items-center justify-center rounded-full bg-surface-tonal active:bg-surface-tonal-hover"
        >
          <Text className="font-medium text-[13px] tracking-[-0.01em] text-on-surface-tonal">
            {initials}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

