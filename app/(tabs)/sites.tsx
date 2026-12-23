import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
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
import {
  ArrowUpDown,
  Building2,
  Check,
  HardHat,
  Hash,
  Image as ImageIcon,
  Layers,
  MapPin,
  Search,
  User,
} from "lucide-react-native";
import { SiteCoreHeader } from "../../components/SiteCoreHeader";
import { HairlineDivider } from "../../components/HairlineDivider";
import { apiRequest } from "../../lib/api";

type SiteFilter = "active" | "paused" | "closed";
type SortMode = "deadline" | "name" | "issues";

interface ProjectItem {
  id: string;
  code: string;
  name: string;
  location: string | null;
  clientName: string | null;
  clientCompany: string | null;
  status: "on_track" | "paused" | "closed";
  phaseLabel: string | null;
  endDate: string | null;
  photoUrls: string[];
  manager: { id: string; name: string };
  dailyLogs?: { photoUrls: string[] }[];
  _count?: { issues: number };
}

export default function SitesScreen() {
  const router = useRouter();

  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<SiteFilter>("active");
  const [sortMode, setSortMode] = useState<SortMode>("deadline");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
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
    () => projects.filter((p) => p.status === "on_track"),
    [projects]
  );

  const pausedList = useMemo(
    () => projects.filter((p) => p.status === "paused"),
    [projects]
  );

  const closedList = useMemo(
    () => projects.filter((p) => p.status === "closed"),
    [projects]
  );

  const filteredSites = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base =
      filter === "active"
        ? activeList
        : filter === "paused"
        ? pausedList
        : closedList;

    const searched = q
      ? base.filter(
          (site) =>
            site.name.toLowerCase().includes(q) ||
            site.code.toLowerCase().includes(q) ||
            (site.location || "").toLowerCase().includes(q) ||
            (site.phaseLabel || "").toLowerCase().includes(q) ||
            (site.clientCompany || "").toLowerCase().includes(q) ||
            (site.clientName || "").toLowerCase().includes(q) ||
            site.manager.name.toLowerCase().includes(q)
        )
      : [...base];

    searched.sort((a, b) => {
      if (sortMode === "name") {
        return a.name.localeCompare(b.name);
      }
      if (sortMode === "issues") {
        return (b._count?.issues ?? 0) - (a._count?.issues ?? 0);
      }
      const aTime = a.endDate
        ? new Date(a.endDate).getTime()
        : Number.MAX_SAFE_INTEGER;
      const bTime = b.endDate
        ? new Date(b.endDate).getTime()
        : Number.MAX_SAFE_INTEGER;
      return aTime - bTime;
    });

    return searched;
  }, [activeList, pausedList, closedList, filter, query, sortMode]);

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-surface">
      <ScrollView
        className="flex-1 bg-surface"
        contentContainerClassName="px-5 pt-2 pb-8 gap-4"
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
        {/* Top Bar */}
        <SiteCoreHeader
          onPressNotifications={() =>
            Alert.alert("Notifications", "All site alerts are up to date.")
          }
        />

        {/* Title + Sort Button */}
        <View className="flex-row items-center justify-between">
          <Text className="font-semibold text-[28px] leading-[34px] tracking-[-0.03em] text-on-surface">
            Sites
          </Text>
          <Pressable
            onPress={() => setSortMenuOpen(true)}
            accessibilityLabel="Sort sites"
            className="h-9 w-9 items-center justify-center rounded-full active:bg-surface-tonal"
          >
            <ArrowUpDown size={20} color="#09090B" strokeWidth={1.75} />
          </Pressable>
        </View>

        {/* Tonal Pill Search Bar */}
        <View className="flex-row items-center gap-2.5 rounded-full bg-surface-tonal px-4 py-3">
          <Search size={16} color="#71717A" strokeWidth={1.5} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search name, code or location"
            placeholderTextColor="#71717A"
            className="flex-1 p-0 font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface-tonal"
          />
        </View>

        {/* Full-Width Equal Tabs: On track, Paused, Closed */}
        <View
          className="flex-row"
          style={{
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: "#E4E4E7",
          }}
        >
          {(
            [
              { id: "active", label: "On track" },
              { id: "paused", label: "Paused" },
              { id: "closed", label: "Closed" },
            ] as const
          ).map((tab) => {
            const isSelected = filter === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => setFilter(tab.id)}
                className="flex-1 items-center pb-2.5"
                style={{
                  borderBottomWidth: 2,
                  borderBottomColor: isSelected ? "#09090B" : "transparent",
                  marginBottom: -1,
                }}
              >
                <Text
                  className={`font-medium text-[14px] leading-5 ${
                    isSelected ? "text-on-surface" : "text-on-surface-muted"
                  }`}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Site Cards List */}
        {loading ? (
          <View className="items-center py-10">
            <ActivityIndicator color="#09090B" />
          </View>
        ) : filteredSites.length === 0 ? (
          <Text className="py-6 font-sans text-[13px] text-on-surface-muted">
            {projects.length === 0
              ? "No sites yet. Use the + button below to create one."
              : "No sites match this filter."}
          </Text>
        ) : (
          <View className="gap-4 pt-1">
            {filteredSites.map((site) => {
              const cardPhotos = Array.from(
                new Set([
                  ...(site.photoUrls || []),
                  ...(site.dailyLogs?.[0]?.photoUrls || []),
                ])
              );
              const thumb = cardPhotos[0];
              const clientDisplay =
                site.clientCompany || site.clientName || "—";

              return (
                <Pressable
                  key={site.id}
                  onPress={() => router.push(`/sites/${site.id}`)}
                  className="overflow-hidden rounded-2xl bg-surface active:opacity-85"
                  style={{
                    borderWidth: StyleSheet.hairlineWidth,
                    borderColor: "#E4E4E7",
                  }}
                >
                  {/* Top Image */}
                  <View className="relative h-44 w-full items-center justify-center bg-surface-tonal">
                    {thumb ? (
                      <Image
                        source={{ uri: thumb }}
                        className="h-full w-full"
                        resizeMode="cover"
                      />
                    ) : (
                      <ImageIcon
                        size={26}
                        color="#71717A"
                        strokeWidth={1.5}
                      />
                    )}

                    {cardPhotos.length > 0 ? (
                      <View
                        className="absolute top-3 right-3 flex-row items-center gap-1 rounded-full bg-surface px-2.5 py-1"
                        style={{
                          borderWidth: StyleSheet.hairlineWidth,
                          borderColor: "#E4E4E7",
                        }}
                      >
                        <ImageIcon
                          size={12}
                          color="#09090B"
                          strokeWidth={1.5}
                        />
                        <Text
                          className="font-medium text-[11px] text-on-surface"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {cardPhotos.length}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {/* Card Body */}
                  <View className="p-4 gap-3.5">
                    {/* Site Name Pill + Code Pill */}
                    <View className="flex-row items-center justify-between gap-3">
                      <View className="max-w-[70%] flex-row items-center gap-1.5 rounded-full bg-surface-tonal px-3 py-1">
                        <HardHat size={14} color="#09090B" strokeWidth={1.6} />
                        <Text
                          numberOfLines={1}
                          className="font-medium text-[14px] text-on-surface-tonal"
                        >
                          {site.name}
                        </Text>
                      </View>
                      <View className="flex-row items-center gap-1 rounded-full bg-surface-tonal px-2.5 py-1">
                        <Hash size={11} color="#09090B" strokeWidth={1.5} />
                        <Text
                          className="font-medium text-[12px] text-on-surface-tonal"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {site.code}
                        </Text>
                      </View>
                    </View>

                    <HairlineDivider />

                    {/* 2x2 Grid: Location / Phase, Client / Site Manager */}
                    <View className="gap-3">
                      <View className="flex-row justify-between gap-4">
                        <View className="flex-1 gap-0.5">
                          <View className="flex-row items-center gap-1.5">
                            <MapPin
                              size={12}
                              color="#09090B"
                              strokeWidth={1.5}
                            />
                            <Text className="font-sans text-[12px] text-on-surface-muted">
                              Location
                            </Text>
                          </View>
                          <Text
                            numberOfLines={1}
                            className="font-sans text-[14px] text-on-surface"
                          >
                            {site.location || "—"}
                          </Text>
                        </View>
                        <View className="flex-1 items-end gap-0.5">
                          <View className="flex-row items-center gap-1.5">
                            <Layers
                              size={12}
                              color="#09090B"
                              strokeWidth={1.5}
                            />
                            <Text className="font-sans text-[12px] text-on-surface-muted">
                              Phase
                            </Text>
                          </View>
                          <Text
                            numberOfLines={1}
                            className="font-sans text-[14px] text-on-surface"
                          >
                            {site.phaseLabel || "—"}
                          </Text>
                        </View>
                      </View>

                      <View className="flex-row justify-between gap-4">
                        <View className="flex-1 gap-0.5">
                          <View className="flex-row items-center gap-1.5">
                            <Building2
                              size={12}
                              color="#09090B"
                              strokeWidth={1.5}
                            />
                            <Text className="font-sans text-[12px] text-on-surface-muted">
                              Client
                            </Text>
                          </View>
                          <Text
                            numberOfLines={1}
                            className="font-sans text-[14px] text-on-surface"
                          >
                            {clientDisplay}
                          </Text>
                        </View>
                        <View className="flex-1 items-end gap-0.5">
                          <View className="flex-row items-center gap-1.5">
                            <User
                              size={12}
                              color="#09090B"
                              strokeWidth={1.5}
                            />
                            <Text className="font-sans text-[12px] text-on-surface-muted">
                              Site manager
                            </Text>
                          </View>
                          <Text
                            numberOfLines={1}
                            className="font-sans text-[14px] text-on-surface"
                          >
                            {site.manager.name}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Sort Options Modal */}
      <Modal
        visible={sortMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSortMenuOpen(false)}
      >
        <Pressable
          onPress={() => setSortMenuOpen(false)}
          className="flex-1 items-end bg-black/15 px-5 pt-32"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="w-48 overflow-hidden rounded-2xl bg-surface py-1"
            style={{
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: "#E4E4E7",
            }}
          >
            {(
              [
                { id: "deadline", label: "Deadline (Soonest)" },
                { id: "name", label: "Name (A–Z)" },
                { id: "issues", label: "Most Issues" },
              ] as const
            ).map((opt, idx) => {
              const selected = sortMode === opt.id;
              return (
                <View key={opt.id}>
                  <Pressable
                    onPress={() => {
                      setSortMode(opt.id);
                      setSortMenuOpen(false);
                    }}
                    className="flex-row items-center justify-between px-4 py-3 active:bg-surface-tonal"
                  >
                    <Text className="font-medium text-[14px] text-on-surface">
                      {opt.label}
                    </Text>
                    {selected && (
                      <Check size={14} color="#09090B" strokeWidth={1.75} />
                    )}
                  </Pressable>
                  {idx < 2 && <HairlineDivider />}
                </View>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
