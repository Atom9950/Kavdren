import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { ArrowLeft, Eye, EyeOff } from "lucide-react-native";
import { apiRequest } from "../lib/api";

export default function ResetPasswordScreen() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleReset = async () => {
    if (!email.trim() || !resetCode.trim() || newPassword.length < 8) {
      Alert.alert(
        "Check your details",
        "Enter your work email, the reset code from your admin, and a new password (min 8 characters)."
      );
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest("/auth/reset-password", {
        method: "POST",
        skipAuth: true,
        body: JSON.stringify({
          email: email.trim(),
          resetCode: resetCode.trim(),
          newPassword,
        }),
      });
      Alert.alert(
        "Password updated",
        "You can now sign in with your new password.",
        [{ text: "Sign In", onPress: () => router.replace("/login") }]
      );
    } catch (err) {
      Alert.alert(
        "Reset failed",
        err instanceof Error ? err.message : "Invalid or expired reset code"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-surface">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View className="flex-1 justify-between px-6 pt-4 pb-8">
          <ScrollView
            className="flex-1"
            contentContainerClassName="gap-7 pb-6"
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View className="flex-row items-center pt-1">
              <Pressable
                onPress={() => router.back()}
                accessibilityLabel="Go back"
                className="-ml-2 h-9 w-9 items-center justify-center rounded-full active:bg-surface-tonal"
              >
                <ArrowLeft size={20} color="#09090B" strokeWidth={1.5} />
              </Pressable>
            </View>

            <View className="gap-2">
              <Text className="font-semibold text-[28px] leading-[34px] tracking-[-0.03em] text-on-surface">
                Reset password
              </Text>
              <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted">
                Request a one-time reset code from your workspace admin.
              </Text>
            </View>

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
                  Reset Code
                </Text>
                <TextInput
                  value={resetCode}
                  onChangeText={setResetCode}
                  placeholder="RST-..."
                  placeholderTextColor="#71717A"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] leading-5 tracking-wider uppercase text-on-surface-tonal"
                  style={{ fontVariant: ["tabular-nums"] }}
                />
              </View>

              <View className="gap-1">
                <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted">
                  New Password
                </Text>
                <View className="flex-row items-center rounded-2xl bg-surface-tonal">
                  <TextInput
                    value={newPassword}
                    onChangeText={setNewPassword}
                    placeholder="Minimum 8 characters"
                    placeholderTextColor="#71717A"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoComplete="new-password"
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
            </View>
          </ScrollView>

          <View className="pt-4">
            <Pressable
              onPress={handleReset}
              disabled={submitting}
              className="w-full items-center justify-center rounded-full bg-primary py-3.5 active:opacity-85 disabled:opacity-60"
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-primary">
                  Reset Password
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

