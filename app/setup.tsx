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
import { Eye, EyeOff } from "lucide-react-native";
import { KavdrenLogo } from "../components/KavdrenLogo";
import { useAuth } from "../contexts/AuthContext";

export default function SetupScreen() {
  const { setupAdmin } = useAuth();

  const [companyName, setCompanyName] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSetup = async () => {
    if (
      !companyName.trim() ||
      !name.trim() ||
      !email.trim() ||
      password.length < 8
    ) {
      Alert.alert(
        "Check your details",
        "Fill in all fields and use a password of at least 8 characters."
      );
      return;
    }

    setSubmitting(true);
    try {
      await setupAdmin({
        companyName: companyName.trim(),
        name: name.trim(),
        email: email.trim(),
        password,
      });
    } catch (err) {
      Alert.alert(
        "Setup failed",
        err instanceof Error ? err.message : "Could not initialize workspace"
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
            {/* 1. Top Row */}
            <View className="flex-row items-center justify-between pt-2">
              <KavdrenLogo size={28} />
              <View className="flex-row items-center gap-1.5">
                <View className="h-1.5 w-1.5 rounded-full bg-accent" />
                <Text className="font-medium text-[12px] leading-[14px] text-on-surface">
                  First-time setup
                </Text>
              </View>
            </View>

            {/* 2. Editorial Title */}
            <View className="gap-2">
              <Text className="font-semibold text-[28px] leading-[34px] tracking-[-0.03em] text-on-surface">
                Create workspace admin
              </Text>
              <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted">
                This screen locks permanently once your first admin is created.
              </Text>
            </View>

            {/* 3. Borderless Tonal Inputs */}
            <View className="gap-3">
              <View className="gap-1">
                <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted">
                  Company Name
                </Text>
                <TextInput
                  value={companyName}
                  onChangeText={setCompanyName}
                  placeholder="Kavdren Infrastructure"
                  placeholderTextColor="#71717A"
                  className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface-tonal"
                />
              </View>

              <View className="gap-1">
                <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted">
                  Admin Name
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
              onPress={handleSetup}
              disabled={submitting}
              className="w-full items-center justify-center rounded-full bg-primary py-3.5 active:opacity-85 disabled:opacity-60"
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-primary">
                  Create Admin & Continue
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

