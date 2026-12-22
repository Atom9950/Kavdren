import React, { useEffect, useRef } from "react";
import { Animated, Easing, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { KavdrenLogo } from "./KavdrenLogo";

/**
 * Minimalist Kavdren launch screen shown while fonts and session initialize.
 */
export function KavdrenSplash() {
  const slideAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(slideAnim, {
          toValue: 28,
          duration: 700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [slideAnim]);

  return (
    <SafeAreaView className="flex-1 bg-surface">
      <View className="flex-1 justify-between px-6 pt-12 pb-12">
        {/* Top Spacer for Optical Centering */}
        <View className="h-10" />

        {/* 1. Center Lockup */}
        <View className="items-center justify-center gap-4">
          <KavdrenLogo size={56} />
          <View className="items-center gap-1.5">
            <Text className="font-semibold text-[28px] leading-[34px] tracking-[-0.03em] text-on-surface">
              Kavdren
            </Text>
            <Text className="font-medium text-[12px] leading-[14px] tracking-[0.12em] uppercase text-on-surface-muted">
              FIELD OPERATIONS
            </Text>
          </View>
        </View>

        {/* 2. Minimal Bottom Footer */}
        <View className="items-center gap-2">
          <View className="flex-row items-center gap-2">
            <View className="h-1.5 w-1.5 rounded-full bg-accent" />
            <Text className="font-medium text-[12px] leading-[14px] text-on-surface-muted">
              Initializing workspace
            </Text>
          </View>
          <View className="h-0.5 w-12 overflow-hidden rounded-full bg-surface-tonal">
            <Animated.View
              className="h-full w-5 rounded-full bg-primary"
              style={{ transform: [{ translateX: slideAnim }] }}
            />
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

