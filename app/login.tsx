import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Eye, EyeOff, ScanFace } from "lucide-react-native";
import { KavdrenLogo } from "../components/KavdrenLogo";
import { useAuth } from "../contexts/AuthContext";

export default function LoginScreen() {
  const router = useRouter();
  const { signIn, unlockWithBiometrics } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSignIn = async () => {
    if (!email.trim() || !password) {
      Alert.alert("Missing fields", "Enter your work email and password.");
      return;
    }

    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      Alert.alert(
        "Sign in failed",
        err instanceof Error ? err.message : "Invalid email or password"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleBiometricUnlock = async () => {
    try {
      await unlockWithBiometrics();
    } catch (err) {
      Alert.alert(
        "Biometrics unavailable",
        err instanceof Error ? err.message : "Could not unlock with Face ID."
      );
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-surface">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View className="flex-1 justify-between px-6 pt-6 pb-8">
          <ScrollView
            className="flex-1"
            contentContainerClassName="gap-7 pt-4 pb-6"
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* 1. Top Brand Lockup */}
            <View className="flex-row items-center gap-2">
              <KavdrenLogo size={28} />
              <Text className="font-semibold text-[15px] leading-5 tracking-[-0.02em] text-on-surface">
                Kavdren
              </Text>
            </View>

            {/* 2. Editorial Title */}
            <View className="gap-2 pt-3">
              <Text className="font-medium text-[12px] leading-[14px] tracking-[0.06em] uppercase text-on-surface-muted">
                FIELD OPERATIONS
              </Text>
              <Text className="font-semibold text-[28px] leading-[34px] tracking-[-0.03em] text-on-surface">
                Sign in to your workspace
              </Text>
            </View>

            {/* 3. Borderless Tonal Form */}
            <View className="gap-3">
              <View className="gap-1">
                <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted">
                  Work Email
                </Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="arjun@kavdren.com"
                  placeholderTextColor="#71717A"
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface-tonal"
                />
              </View>

              <View className="gap-1">
                <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted">
                  Password
                </Text>
                <View className="flex-row items-center rounded-2xl bg-surface-tonal">
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Enter password"
                    placeholderTextColor="#71717A"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoComplete="current-password"
                    className="flex-1 pl-4 pr-2 py-3.5 font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface-tonal"
                  />
                  <Pressable
                    onPress={() => setShowPassword((v) => !v)}
                    accessibilityLabel={
                      showPassword ? "Hide password" : "Show password"
                    }
                    className="mr-2 h-9 w-9 items-center justify-center rounded-full"
                  >
                    {showPassword ? (
                      <EyeOff size={16} color="#71717A" strokeWidth={1.5} />
                    ) : (
                      <Eye size={16} color="#71717A" strokeWidth={1.5} />
                    )}
                  </Pressable>
                </View>
              </View>

              <View className="items-end">
                <Pressable
                  onPress={() => router.push("/reset-password")}
                  className="py-1 active:opacity-70"
                >
                  <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted">
                    Forgot password?
                  </Text>
                </Pressable>
              </View>

              {/* 4. Primary Actions */}
              <View className="gap-3 pt-3">
                <Pressable
                  onPress={handleSignIn}
                  disabled={submitting}
                  className="w-full items-center justify-center rounded-full bg-primary py-3.5 active:opacity-85 disabled:opacity-60"
                >
                  {submitting ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-primary">
                      Sign In
                    </Text>
                  )}
                </Pressable>

                <Pressable
                  onPress={handleBiometricUnlock}
                  className="w-full flex-row items-center justify-center gap-2 rounded-full bg-surface-tonal py-3.5 active:bg-surface-tonal-hover"
                >
                  <ScanFace size={16} color="#09090B" strokeWidth={1.5} />
                  <Text className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface-tonal">
                    Unlock with Face ID
                  </Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>

          {/* 5. Clean Footer */}
          <View
            className="flex-row items-center justify-center gap-1 pt-5"
            style={{
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: "#E4E4E7",
            }}
          >
            <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted">
              Have an invite code?
            </Text>
            <Pressable
              onPress={() => router.push("/activate")}
              className="active:opacity-70"
            >
              <Text className="font-medium text-[13px] leading-4 tracking-[-0.01em] text-on-surface">
                Activate account
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

