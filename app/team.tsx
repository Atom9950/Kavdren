import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { ArrowLeft, MoreHorizontal, Plus, Search } from "lucide-react-native";
import { apiRequest } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";
import { HairlineDivider } from "../components/HairlineDivider";

type FilterTab = "all" | "active" | "unassigned" | "revoked";

interface TeamUser {
  id: string;
  name: string;
  email?: string;
  roleId: string | null;
  role: {
    id: string;
    slug: string;
    name: string;
    isSystemAdmin: boolean;
  } | null;
  status: "active" | "suspended";
  lastLogin?: string | null;
  createdAt: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function TeamScreen() {
  const router = useRouter();
  const { user: currentUser } = useAuth();

  const [users, setUsers] = useState<TeamUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [query, setQuery] = useState("");

  const loadUsers = useCallback(async () => {
    try {
      const data = await apiRequest<{ users: TeamUser[] }>("/users");
      setUsers(data.users);
    } catch (err) {
      Alert.alert(
        "Failed to load team",
        err instanceof Error ? err.message : "Could not fetch users"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadUsers();
    }, [loadUsers])
  );

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      const matchesTab =
        activeTab === "all" ||
        (activeTab === "revoked" && u.status === "suspended") ||
        (activeTab === "unassigned" &&
          u.status === "active" &&
          u.role === null) ||
        (activeTab === "active" &&
          u.status === "active" &&
          u.role !== null);

      if (!matchesTab) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        (u.email ?? "").toLowerCase().includes(q) ||
        (u.role?.name ?? "No role").toLowerCase().includes(q)
      );
    });
  }, [users, activeTab, query]);

  const handleIssueResetCode = async (target: TeamUser) => {
    try {
      const res = await apiRequest<{ resetCode: string; expiresAt: string }>(
        "/auth/reset-code",
        {
          method: "POST",
          body: JSON.stringify({ email: target.email }),
        }
      );
      Alert.alert(
        "Password Reset Code",
        `Email: ${target.email}\nCode: ${res.resetCode}\n(Valid for 60 minutes)`,
        [
          { text: "Close", style: "cancel" },
          {
            text: "Share Code",
            onPress: () =>
              Share.share({
                message: `Kavdren Password Reset\nEmail: ${target.email}\nCode: ${res.resetCode}`,
              }),
          },
        ]
      );
    } catch (err) {
      Alert.alert(
        "Reset failed",
        err instanceof Error ? err.message : "Could not issue reset code"
      );
    }
  };

  const handleRevoke = async (target: TeamUser) => {
    try {
      await apiRequest(`/auth/revoke/${target.id}`, { method: "POST" });
      await loadUsers();
    } catch (err) {
      Alert.alert(
        "Revoke failed",
        err instanceof Error ? err.message : "Could not revoke access"
      );
    }
  };

  const handleAssignRole = async (target: TeamUser) => {
    try {
      const rolesRes = await apiRequest<{ roles: { id: string; name: string }[] }>(
        "/roles"
      );
      Alert.alert(
        `Assign Role · ${target.name}`,
        "Select a role for this member:",
        [
          { text: "Cancel", style: "cancel" },
          ...rolesRes.roles.map((r) => ({
            text: r.name,
            onPress: async () => {
              try {
                await apiRequest(`/users/${target.id}/role`, {
                  method: "PATCH",
                  body: JSON.stringify({ roleId: r.id }),
                });
                await loadUsers();
              } catch (err) {
                Alert.alert(
                  "Role assignment failed",
                  err instanceof Error ? err.message : "Could not update role"
                );
              }
            },
          })),
        ]
      );
    } catch (err) {
      Alert.alert(
        "Failed to load roles",
        err instanceof Error ? err.message : "Could not fetch roles"
      );
    }
  };

  const handleManageUser = (target: TeamUser) => {
    if (target.id === currentUser?.id) {
      Alert.alert(target.name, "This is your current admin account.");
      return;
    }
    if (!currentUser?.role?.isSystemAdmin) {
      return;
    }

    Alert.alert(
      target.name,
      `${target.email ? `${target.email} · ` : ""}${target.role?.name ?? "Waiting for role"}`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Assign Role",
          onPress: () => handleAssignRole(target),
        },
        ...(target.email
          ? [
              {
                text: "Issue Password Reset",
                onPress: () => handleIssueResetCode(target),
              },
            ]
          : []),
        ...(target.status === "active"
          ? [
              {
                text: "Revoke Access",
                style: "destructive" as const,
                onPress: () => handleRevoke(target),
              },
            ]
          : []),
      ]
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-surface">
      <ScrollView
        className="flex-1 bg-surface"
        contentContainerClassName="px-5 pt-2 pb-8 gap-6"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadUsers();
            }}
          />
        }
      >
        {/* 1. Top Bar */}
        <View className="flex-row items-center justify-between pt-2">
          <Pressable
            onPress={() => router.back()}
            accessibilityLabel="Go back"
            className="-ml-2 h-9 w-9 items-center justify-center rounded-full active:bg-surface-tonal"
          >
            <ArrowLeft size={20} color="#09090B" strokeWidth={1.5} />
          </Pressable>

          <Pressable
            onPress={() => router.push("/invite-member")}
            accessibilityLabel="Invite member"
            className="h-9 w-9 items-center justify-center rounded-full bg-surface-tonal active:bg-surface-tonal-hover"
          >
            <Plus size={16} color="#09090B" strokeWidth={1.5} />
          </Pressable>
        </View>

        {/* 2. Editorial Title */}
        <View className="gap-1">
          <Text className="font-semibold text-[28px] leading-[34px] tracking-[-0.03em] text-on-surface">
            Team & Access
          </Text>
          <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted">
            Manage staff roles, invites, and access.
          </Text>
        </View>

        {/* 3. Tonal Pill Search Bar */}
        <View className="flex-row items-center gap-2 rounded-full bg-surface-tonal px-4 py-2.5">
          <Search size={16} color="#71717A" strokeWidth={1.5} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search name or email..."
            placeholderTextColor="#71717A"
            autoCapitalize="none"
            className="flex-1 p-0 font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface-tonal"
          />
        </View>

        {/* 4. Segmented Text Tabs & 5. Hairline-Separated Member List */}
        <View>
          <View
            className="flex-row items-center gap-5"
            style={{
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: "#E4E4E7",
            }}
          >
            {(
              [
                { id: "all", label: `All (${users.length})` },
                { id: "active", label: "Active" },
                { id: "unassigned", label: "No Role" },
                { id: "revoked", label: "Revoked" },
              ] as const
            ).map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => setActiveTab(tab.id)}
                  className="pb-2.5"
                  style={{
                    borderBottomWidth: 2,
                    borderBottomColor: isActive ? "#09090B" : "transparent",
                    marginBottom: -1,
                  }}
                >
                  <Text
                    className={`font-medium text-[13px] leading-4 tracking-[-0.01em] ${
                      isActive ? "text-on-surface" : "text-on-surface-muted"
                    }`}
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {loading ? (
            <View className="items-center py-10">
              <ActivityIndicator color="#09090B" />
            </View>
          ) : filteredUsers.length === 0 ? (
            <Text className="py-6 font-sans text-[13px] text-on-surface-muted">
              No members match this filter.
            </Text>
          ) : (
            <View>
              {filteredUsers.map((member, idx) => (
                <View key={member.id}>
                  <Pressable
                    onPress={() => handleManageUser(member)}
                    className="flex-row items-center justify-between gap-3 py-3.5 active:opacity-75"
                  >
                    <View className="flex-1 flex-row items-center gap-3">
                      <View className="h-10 w-10 items-center justify-center rounded-full bg-surface-tonal">
                        <Text className="font-medium text-[13px] leading-4 tracking-[-0.01em] text-on-surface">
                          {getInitials(member.name)}
                        </Text>
                      </View>

                      <View className="flex-1 gap-0.5">
                        <Text
                          numberOfLines={1}
                          className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface"
                        >
                          {member.name}
                        </Text>
                        <Text
                          numberOfLines={1}
                          className="font-sans text-[13px] leading-[18px] text-on-surface-muted"
                        >
                          {member.email ? `${member.email} · ` : ""}
                          {member.role?.name ?? "Waiting for role"}
                        </Text>
                      </View>
                    </View>

                    <View className="flex-row items-center gap-2">
                      {member.status === "suspended" ? (
                        <View className="flex-row items-center gap-1.5">
                          <View className="h-1.5 w-1.5 rounded-full bg-accent" />
                          <Text className="font-sans text-[13px] leading-[18px] text-on-surface">
                            Revoked
                          </Text>
                        </View>
                      ) : (
                        <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted">
                          Active
                        </Text>
                      )}
                      <View className="h-7 w-7 items-center justify-center rounded-full">
                        <MoreHorizontal
                          size={16}
                          color="#71717A"
                          strokeWidth={1.5}
                        />
                      </View>
                    </View>
                  </Pressable>
                  {idx < filteredUsers.length - 1 && <HairlineDivider />}
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
