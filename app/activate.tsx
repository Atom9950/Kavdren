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
import { useAuth } from "../contexts/AuthContext";

export default function ActivateScreen() {
  const router = useRouter();
  const { activateAccount } = useAuth();

  const [email, setEmail] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleActivate = async () => {
    if (!email.trim() || !inviteCode.trim() || password.length < 8) {
      Alert.alert(
        "Check your details",
        "Enter your work email, invite code, and a password (min 8 characters)."
      );
      return;
    }

    setSubmitting(true);
    try {
      await activateAccount({
        email: email.trim(),
        inviteCode: inviteCode.trim(),
        name: name.trim() || undefined,
        password,
      });
    } catch (err) {
      Alert.alert(
        "Activation failed",
        err instanceof Error ? err.message : "Invalid or expired invite code"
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
            {/* 1. Top Bar with Back Arrow */}
            <View className="flex-row items-center pt-1">
              <Pressable
                onPress={() => router.back()}
                accessibilityLabel="Go back"
                className="-ml-2 h-9 w-9 items-center justify-center rounded-full active:bg-surface-tonal"
              >
                <ArrowLeft size={20} color="#09090B" strokeWidth={1.5} />
              </Pressable>
            </View>

            {/* 2. Editorial Title */}
            <View className="gap-2">
              <Text className="font-semibold text-[28px] leading-[34px] tracking-[-0.03em] text-on-surface">
                Activate your account
              </Text>
              <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted">
                Enter your work email and the invite code from your admin.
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
                  Invite Code
                </Text>
                <TextInput
                  value={inviteCode}
                  onChangeText={setInviteCode}
                  placeholder="KAV-..."
                  placeholderTextColor="#71717A"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] leading-5 tracking-wider uppercase text-on-surface-tonal"
                  style={{ fontVariant: ["tabular-nums"] }}
                />
              </View>

              <View className="gap-1">
                <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted">
                  Full Name
                </Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Arjun Kulkarni"
                  placeholderTextColor="#71717A"
                  autoComplete="name"
                  className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface-tonal"
                />
              </View>

              <View className="gap-1">
                <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted">
                  Create Password
                </Text>
                <View className="flex-row items-center rounded-2xl bg-surface-tonal">
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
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

          {/* 4. Full-width Pill CTA Button */}
          <View className="pt-4">
            <Pressable
              onPress={handleActivate}
              disabled={submitting}
              className="w-full items-center justify-center rounded-full bg-primary py-3.5 active:opacity-85 disabled:opacity-60"
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-primary">
                  Activate & Sign In
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

