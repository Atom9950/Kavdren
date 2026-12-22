import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Plus, Search } from "lucide-react-native";
import { SiteCoreHeader } from "../../components/SiteCoreHeader";
import { HairlineDivider } from "../../components/HairlineDivider";
import { useAuth } from "../../contexts/AuthContext";
import { apiRequest } from "../../lib/api";

type SiteTab = "active" | "completed";

interface ProjectItem {
  id: string;
  code: string;
  name: string;
  location: string | null;
  status: "on_track" | "paused" | "closed";
  phaseLabel: string | null;
  manager: { id: string; name: string };
}

export default function SitesScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const canCreateSite = user?.role === "admin" || user?.role === "manager";

  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<SiteTab>("active");
  const [query, setQuery] = useState("");

  const loadProjects = useCallback(async () => {
    try {
      const data = await apiRequest<{ projects: ProjectItem[] }>("/projects");
      setProjects(data.projects);
    } catch (err) {
      Alert.alert(
        "Failed to load sites",
        err instanceof Error ? err.message : "Could not fetch projects"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadProjects();
    }, [loadProjects])
  );

  const activeList = useMemo(
    () => projects.filter((p) => p.status !== "closed"),
    [projects]
  );
  const completedList = useMemo(
    () => projects.filter((p) => p.status === "closed"),
    [projects]
  );

  const filteredSites = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = activeTab === "active" ? activeList : completedList;
    if (!q) return list;
    return list.filter(
      (site) =>
        site.name.toLowerCase().includes(q) ||
        site.code.toLowerCase().includes(q) ||
        (site.location || "").toLowerCase().includes(q) ||
        site.manager.name.toLowerCase().includes(q)
    );
  }, [activeTab, activeList, completedList, query]);

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-surface">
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
              loadProjects();
            }}
          />
        }
      >
        <SiteCoreHeader />

        {/* Editorial Title + Add Action */}
        <View className="flex-row items-center justify-between">
          <Text className="font-semibold text-[28px] leading-[34px] tracking-[-0.03em] text-on-surface">
            Sites
          </Text>
          {canCreateSite && (
            <Pressable
              onPress={() => router.push("/new-site")}
              accessibilityLabel="Add site"
              className="h-9 w-9 items-center justify-center rounded-full bg-surface-tonal active:bg-surface-tonal-hover"
            >
              <Plus size={16} color="#09090B" strokeWidth={1.5} />
            </Pressable>
          )}
        </View>

        {/* Tonal Pill Search Bar */}
        <View className="flex-row items-center gap-2 rounded-full bg-surface-tonal px-4 py-2.5">
          <Search size={16} color="#71717A" strokeWidth={1.5} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search sites or blocks..."
            placeholderTextColor="#71717A"
            className="flex-1 p-0 font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface-tonal"
          />
        </View>

        {/* Segmented Text Tabs & Hairline List */}
        <View>
          <View
            className="flex-row items-center gap-6"
            style={{
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: "#E4E4E7",
            }}
          >
            {(
              [
                { id: "active", label: `Active (${activeList.length})` },
                { id: "completed", label: `Closed (${completedList.length})` },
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
          ) : filteredSites.length === 0 ? (
            <Text className="py-6 font-sans text-[13px] text-on-surface-muted">
              {projects.length === 0
                ? "No sites yet. Tap + to create your first site."
                : "No sites match this filter."}
            </Text>
          ) : (
            <View>
              {filteredSites.map((site, idx) => {
                const isPaused = site.status === "paused";
                const statusText =
                  site.status === "closed"
                    ? "Closed"
                    : isPaused
                    ? "Paused"
                    : "On Track";
                const metaParts = [
                  site.code,
                  site.manager.name,
                  site.phaseLabel || site.location,
                ].filter(Boolean);

                return (
                  <View key={site.id}>
                    <Pressable
                      onPress={() => router.push(`/sites/${site.id}`)}
                      className="flex-row items-center justify-between gap-3 py-4 active:opacity-75"
                    >
                      <View className="flex-1 gap-0.5">
                        <Text className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface">
                          {site.name}
                        </Text>
                        <Text
                          className="font-sans text-[13px] leading-[18px] text-on-surface-muted"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {metaParts.join(" · ")}
                        </Text>
                      </View>

                      <View className="flex-row items-center gap-1.5">
                        {isPaused && (
                          <View className="h-1.5 w-1.5 rounded-full bg-accent" />
                        )}
                        <Text
                          className={`font-sans text-[13px] leading-[18px] ${
                            isPaused
                              ? "text-on-surface"
                              : "text-on-surface-muted"
                          }`}
                        >
                          {statusText}
                        </Text>
                      </View>
                    </Pressable>
                    {idx < filteredSites.length - 1 && <HairlineDivider />}
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
