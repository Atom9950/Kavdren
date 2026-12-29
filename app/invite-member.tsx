import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Share as ShareIcon } from "lucide-react-native";
import { apiRequest } from "../lib/api";

interface RoleOption {
  id: string;
  name: string;
  isSystemAdmin: boolean;
}

export default function InviteMemberScreen() {
  const router = useRouter();

  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [roleId, setRoleId] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiRequest<{ roles: RoleOption[] }>("/roles")
      .then((res) => {
        setRoles(res.roles);
        const firstNonAdmin = res.roles.find((r) => !r.isSystemAdmin) ?? res.roles[0];
        if (firstNonAdmin) setRoleId(firstNonAdmin.id);
      })
      .catch(() => {});
  }, []);

  const [activeInvite, setActiveInvite] = useState<{
    email: string;
    code: string;
    roleLabel: string;
  } | null>(null);

  const handleGenerate = async () => {
    if (!name.trim() || !email.trim() || !roleId) {
      Alert.alert("Missing fields", "Enter the member's full name, work email, and role.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ inviteCode: string; expiresAt: string }>(
        "/auth/invite",
        {
          method: "POST",
          body: JSON.stringify({
            name: name.trim(),
            email: email.trim(),
            roleId,
          }),
        }
      );

      const roleLabel =
        roles.find((r) => r.id === roleId)?.name || "Member";

      setActiveInvite({
        email: email.trim().toLowerCase(),
        code: res.inviteCode,
        roleLabel,
      });
      setName("");
      setEmail("");
    } catch (err) {
      Alert.alert(
        "Invite failed",
        err instanceof Error ? err.message : "Could not generate invite code"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleShare = async () => {
    if (!activeInvite) return;
    await Share.share({
      message: `Kavdren Invite (${activeInvite.roleLabel})\nEmail: ${activeInvite.email}\nCode: ${activeInvite.code}`,
    });
  };

  return (
    <SafeAreaView className="flex-1 bg-surface">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          className="flex-1 bg-surface"
          contentContainerClassName="px-5 pt-2 pb-8 gap-6"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* 1. Modal Top Bar */}
          <View className="flex-row items-center justify-between py-2">
            <Pressable
              onPress={() => router.back()}
              className="w-16 active:opacity-70"
            >
              <Text className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface-muted">
                Cancel
              </Text>
            </Pressable>

            <Text className="font-semibold text-[15px] leading-5 tracking-[-0.02em] text-on-surface">
              Invite Member
            </Text>

            <View className="w-16" />
          </View>

          {/* 2. Borderless Tonal Inputs */}
          <View className="gap-3">
            <View className="gap-1">
              <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted">
                Full Name
              </Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Rohan Deshmukh"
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
                placeholder="rohan@kavdren.com"
                placeholderTextColor="#71717A"
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface-tonal"
              />
            </View>

            {/* 3. Role Pill Chips */}
            <View className="gap-2 pt-2">
              <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted">
                Role
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {roles.map((opt) => {
                  const active = roleId === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => setRoleId(opt.id)}
                      className={`rounded-full px-4 py-2 ${
                        active ? "bg-primary" : "bg-surface-tonal"
                      }`}
                    >
                      <Text
                        className={`font-medium text-[13px] leading-4 tracking-[-0.01em] ${
                          active ? "text-on-primary" : "text-on-surface-tonal"
                        }`}
                      >
                        {opt.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* 4. Full-width Pill CTA Button */}
            <View className="pt-3">
              <Pressable
                onPress={handleGenerate}
                disabled={submitting}
                className="w-full items-center justify-center rounded-full bg-primary py-3.5 active:opacity-85 disabled:opacity-60"
              >
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-primary">
                    Generate Invite Code
                  </Text>
                )}
              </Pressable>
            </View>
          </View>

          {/* 5. Hairline Divider & Active Invite Ready Block */}
          {activeInvite && (
            <View
              className="pt-6"
              style={{
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: "#E4E4E7",
              }}
            >
              <View className="gap-3 rounded-2xl bg-surface-tonal p-4">
                <View className="flex-row items-center justify-between">
                  <Text className="font-semibold text-[15px] leading-5 tracking-[-0.02em] text-on-surface">
                    Active Invite Ready
                  </Text>
                  <Text
                    className="font-sans text-[13px] leading-[18px] text-on-surface-tonal"
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    Expires in 48h
                  </Text>
                </View>

                <View className="gap-0.5">
                  <Text className="font-sans text-[13px] leading-[18px] text-on-surface-tonal">
                    {activeInvite.email}
                  </Text>
                  <Text
                    selectable
                    className="font-semibold text-[15px] leading-5 tracking-wider text-on-surface"
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {activeInvite.code}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between pt-1">
                  <Text className="font-sans text-[13px] leading-[18px] text-on-surface-tonal">
                    Single-use · {activeInvite.roleLabel}
                  </Text>
                  <Pressable
                    onPress={handleShare}
                    className="flex-row items-center gap-1.5 rounded-full bg-primary px-4 py-2 active:opacity-85"
                  >
                    <ShareIcon size={14} color="#FFFFFF" strokeWidth={1.5} />
                    <Text className="font-medium text-[13px] leading-4 tracking-[-0.01em] text-on-primary">
                      Share Code
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

