import React, { useCallback, useState } from "react";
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
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import {
  AlertCircle,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Plus,
} from "lucide-react-native";
import { apiRequest } from "../../lib/api";
import { useAuth } from "../../contexts/AuthContext";
import { HairlineDivider } from "../../components/HairlineDivider";

type ProjectStatus = "on_track" | "paused" | "closed";
type InfoTab = "site" | "client";
type DetailTab = "logs" | "issues";

interface DailyLog {
  id: string;
  date: string;
  laborCount: number;
  workSummary: string;
  photoUrls: string[];
}

interface IssueItem {
  id: string;
  title: string;
  priority: string;
  status: "open" | "in_progress" | "resolved";
  createdAt: string;
}

interface ProjectDetail {
  id: string;
  code: string;
  name: string;
  clientName: string | null;
  clientFirstName: string | null;
  clientLastName: string | null;
  clientCompany: string | null;
  clientPhone: string | null;
  clientEmail: string | null;
  clientLocation: string | null;
  clientGstin: string | null;
  currency: string;
  contractType: string | null;
  paymentTerms: string | null;
  projectType: string | null;
  location: string | null;
  sitePhone: string | null;
  status: ProjectStatus;
  phaseLabel: string | null;
  budget: string | null;
  workersRecruited: number;
  workerBatchName: string | null;
  photoUrls: string[];
  startDate: string;
  endDate: string | null;
  manager: { id: string; name: string };
  storeManager: { id: string; name: string } | null;
  dailyLogs: DailyLog[];
  issues: IssueItem[];
}

const CURRENCY_SYMBOL: Record<string, string> = {
  INR: "₹",
  USD: "$",
  EUR: "€",
  AED: "AED ",
};

const STATUS_LABEL: Record<ProjectStatus, string> = {
  on_track: "On Track",
  paused: "Paused",
  closed: "Closed",
};

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function SiteDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const canManage = user?.role === "admin" || user?.role === "manager";

  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [infoTab, setInfoTab] = useState<InfoTab>("site");
  const [activeTab, setActiveTab] = useState<DetailTab>("logs");
  const [photoIdx, setPhotoIdx] = useState(0);
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);

  const loadProject = useCallback(async () => {
    if (!id) return;
    try {
      const data = await apiRequest<{ project: ProjectDetail }>(
        `/projects/${id}`
      );
      setProject(data.project);
    } catch (err) {
      Alert.alert(
        "Failed to load site",
        err instanceof Error ? err.message : "Could not fetch site details"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      loadProject();
    }, [loadProject])
  );

  const handleAddPhoto = async () => {
    if (!project) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Permission required",
        "Allow photo library access to add site photos."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });

    const uri = result.assets?.[0]?.uri;
    if (result.canceled || !uri) return;

    try {
      await apiRequest(`/projects/${project.id}/photos`, {
        method: "POST",
        body: JSON.stringify({ photoUrl: uri }),
      });
      await loadProject();
      setPhotoIdx(project.photoUrls.length);
    } catch (err) {
      Alert.alert(
        "Photo failed",
        err instanceof Error ? err.message : "Could not add photo"
      );
    }
  };

  const handleSelectStatus = async (status: ProjectStatus) => {
    setStatusMenuOpen(false);
    if (!project || !canManage || status === project.status) return;
    try {
      await apiRequest(`/projects/${project.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await loadProject();
    } catch (err) {
      Alert.alert(
        "Update failed",
        err instanceof Error ? err.message : "Could not update status"
      );
    }
  };

  if (loading || !project) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-surface">
        <ActivityIndicator color="#09090B" />
      </SafeAreaView>
    );
  }

  const subtitleParts = [
    project.clientName,
    project.projectType,
    project.phaseLabel,
    project.location,
  ].filter(Boolean);

  const photos = project.photoUrls || [];
  const currentPhoto = photos[photoIdx] || photos[0];
  const workersBatch = project.workerBatchName
    ? `${project.workersRecruited} · ${project.workerBatchName}`
    : `${project.workersRecruited}`;
  const currencySymbol = CURRENCY_SYMBOL[project.currency] || `${project.currency} `;
  const budgetLabel = project.budget
    ? `${currencySymbol}${Number(project.budget).toLocaleString("en-US", { maximumFractionDigits: 2 })}`
    : "—";
  const clientFullName =
    [project.clientFirstName, project.clientLastName].filter(Boolean).join(" ") ||
    project.clientName ||
    "—";

  return (
    <SafeAreaView className="flex-1 bg-surface">
      <ScrollView
        className="flex-1 bg-surface"
        contentContainerClassName="px-5 pt-2 pb-10 gap-6"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadProject();
            }}
          />
        }
      >
        {/* 1. Top Bar */}
        <View className="flex-row items-center justify-between pt-2">
          <Pressable
            onPress={() => router.back()}
            accessibilityLabel="Back to Sites"
            className="-ml-2 h-9 w-9 items-center justify-center rounded-full active:bg-surface-tonal"
          >
            <ChevronLeft size={22} color="#09090B" strokeWidth={1.5} />
          </Pressable>

          <View className="flex-row items-center gap-2">
            <View className="rounded-full bg-surface-tonal px-3 py-1">
              <Text
                className="font-medium text-[12px] text-on-surface-tonal"
                style={{ fontVariant: ["tabular-nums"] }}
              >
                {project.code}
              </Text>
            </View>
            <Pressable
              onPress={canManage ? () => setStatusMenuOpen(true) : undefined}
              disabled={!canManage}
              accessibilityLabel="Change site status"
              className="flex-row items-center gap-1 rounded-full bg-surface-tonal px-3 py-1 active:bg-surface-tonal-hover"
            >
              <Text className="font-medium text-[12px] text-on-surface-tonal">
                {STATUS_LABEL[project.status]}
              </Text>
              {canManage && (
                <ChevronDown size={12} color="#71717A" strokeWidth={1.75} />
              )}
            </Pressable>
          </View>
        </View>

        {/* 2. Editorial Site Header */}
        <View className="gap-1">
          <Text className="font-semibold text-[28px] leading-[34px] tracking-[-0.03em] text-on-surface">
            {project.name}
          </Text>
          {subtitleParts.length > 0 && (
            <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted">
              {subtitleParts.join(" · ")}
            </Text>
          )}
        </View>

        {/* 3. Hero Site Photo Spotlight */}
        <View className="gap-3">
          <View className="relative h-44 w-full overflow-hidden rounded-2xl bg-surface-tonal">
            {currentPhoto ? (
              <Image
                source={{ uri: currentPhoto }}
                className="h-full w-full"
                resizeMode="cover"
              />
            ) : (
              <View className="flex-1 items-center justify-center gap-1.5">
                <Camera size={24} color="#71717A" strokeWidth={1.5} />
                <Text className="font-sans text-[13px] text-on-surface-muted">
                  No site photos yet
                </Text>
              </View>
            )}

            <View className="absolute bottom-3 left-3 right-3 flex-row items-center justify-between">
              <Pressable
                onPress={() => {
                  if (photos.length > 1) {
                    setPhotoIdx((prev) => (prev + 1) % photos.length);
                  }
                }}
                className="flex-row items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 active:opacity-85"
              >
                <ImageIcon size={14} color="#FFFFFF" strokeWidth={1.5} />
                <Text
                  className="font-medium text-[12px] text-on-primary"
                  style={{ fontVariant: ["tabular-nums"] }}
                >
                  {photos.length} {photos.length === 1 ? "Photo" : "Photos"}
                </Text>
              </Pressable>

              <Pressable
                onPress={handleAddPhoto}
                className="flex-row items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 active:bg-surface-tonal"
              >
                <Camera size={14} color="#09090B" strokeWidth={1.5} />
                <Text className="font-medium text-[12px] text-on-surface">
                  + Add Photo
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Compact 2-Pill Action Row */}
          <View className="flex-row gap-2">
            <Pressable
              onPress={() => router.push("/new-daily-log")}
              className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full bg-primary px-3 py-2.5 active:opacity-85"
            >
              <Plus size={15} color="#FFFFFF" strokeWidth={1.5} />
              <Text className="font-medium text-[13px] text-on-primary">
                Daily Log
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.push("/new-issue")}
              className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full bg-surface-tonal px-3 py-2.5 active:bg-surface-tonal-hover"
            >
              <AlertCircle size={15} color="#09090B" strokeWidth={1.5} />
              <Text className="font-medium text-[13px] text-on-surface-tonal">
                Report Issue
              </Text>
            </Pressable>
          </View>
        </View>

        {/* 4. Site & Client Info Tabs */}
        <View className="gap-3">
          <View
            className="flex-row items-center gap-6"
            style={{
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: "#E4E4E7",
            }}
          >
            {(
              [
                { id: "site", label: "Site Info" },
                { id: "client", label: "Client Info" },
              ] as const
            ).map((tab) => {
              const isActive = infoTab === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => setInfoTab(tab.id)}
                  className="pb-2.5"
                  style={{
                    borderBottomWidth: 2,
                    borderBottomColor: isActive ? "#09090B" : "transparent",
                    marginBottom: -1,
                  }}
                >
                  <Text
                    className={`font-medium text-[13px] ${
                      isActive ? "text-on-surface" : "text-on-surface-muted"
                    }`}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {infoTab === "site" ? (
            <View
              style={{
                borderTopWidth: StyleSheet.hairlineWidth,
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderColor: "#E4E4E7",
              }}
            >
              <View
                className="flex-row"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View
                  className="flex-1 gap-0.5 py-3 pr-3"
                  style={{
                    borderRightWidth: StyleSheet.hairlineWidth,
                    borderRightColor: "#E4E4E7",
                  }}
                >
                  <Text className="font-medium text-[12px] text-on-surface-muted">
                    Start Date
                  </Text>
                  <Text
                    className="font-medium text-[15px] text-on-surface"
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {formatDate(project.startDate)}
                  </Text>
                </View>
                <View className="flex-1 gap-0.5 py-3 pl-3">
                  <Text className="font-medium text-[12px] text-on-surface-muted">
                    Est. Deadline
                  </Text>
                  <Text
                    className="font-medium text-[15px] text-on-surface"
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {formatDate(project.endDate)}
                  </Text>
                </View>
              </View>

              <View
                className="flex-row"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View
                  className="flex-1 gap-0.5 py-3 pr-3"
                  style={{
                    borderRightWidth: StyleSheet.hairlineWidth,
                    borderRightColor: "#E4E4E7",
                  }}
                >
                  <Text className="font-medium text-[12px] text-on-surface-muted">
                    Workers & Batch
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="font-medium text-[15px] text-on-surface"
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {workersBatch}
                  </Text>
                </View>
                <View className="flex-1 gap-0.5 py-3 pl-3">
                  <Text className="font-medium text-[12px] text-on-surface-muted">
                    Budget
                  </Text>
                  <Text
                    className="font-medium text-[15px] text-on-surface"
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {budgetLabel}
                  </Text>
                </View>
              </View>

              <View
                className="flex-row"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View
                  className="flex-1 gap-0.5 py-3 pr-3"
                  style={{
                    borderRightWidth: StyleSheet.hairlineWidth,
                    borderRightColor: "#E4E4E7",
                  }}
                >
                  <Text className="font-medium text-[12px] text-on-surface-muted">
                    Site Manager
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="font-medium text-[15px] text-on-surface"
                  >
                    {project.manager.name}
                  </Text>
                </View>
                <View className="flex-1 gap-0.5 py-3 pl-3">
                  <Text className="font-medium text-[12px] text-on-surface-muted">
                    Store Manager
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="font-medium text-[15px] text-on-surface"
                  >
                    {project.storeManager?.name || "—"}
                  </Text>
                </View>
              </View>

              <View
                className="flex-row"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View
                  className="flex-1 gap-0.5 py-3 pr-3"
                  style={{
                    borderRightWidth: StyleSheet.hairlineWidth,
                    borderRightColor: "#E4E4E7",
                  }}
                >
                  <Text className="font-medium text-[12px] text-on-surface-muted">
                    Phase & Location
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="font-medium text-[15px] text-on-surface"
                  >
                    {[project.phaseLabel, project.location]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </Text>
                </View>
                <View className="flex-1 gap-0.5 py-3 pl-3">
                  <Text className="font-medium text-[12px] text-on-surface-muted">
                    Project Type
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="font-medium text-[15px] text-on-surface"
                  >
                    {project.projectType || "—"}
                  </Text>
                </View>
              </View>

              <View className="flex-row">
                <View
                  className="flex-1 gap-0.5 py-3 pr-3"
                  style={{
                    borderRightWidth: StyleSheet.hairlineWidth,
                    borderRightColor: "#E4E4E7",
                  }}
                >
                  <Text className="font-medium text-[12px] text-on-surface-muted">
                    Site Contact
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="font-medium text-[15px] text-on-surface"
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {project.sitePhone || "—"}
                  </Text>
                </View>
                <View className="flex-1 gap-0.5 py-3 pl-3">
                  <Text className="font-medium text-[12px] text-on-surface-muted">
                    Site Code
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="font-medium text-[15px] text-on-surface"
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {project.code}
                  </Text>
                </View>
              </View>
            </View>
          ) : (
            <View
              style={{
                borderTopWidth: StyleSheet.hairlineWidth,
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderColor: "#E4E4E7",
              }}
            >
              <View
                className="flex-row"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View
                  className="flex-1 gap-0.5 py-3 pr-3"
                  style={{
                    borderRightWidth: StyleSheet.hairlineWidth,
                    borderRightColor: "#E4E4E7",
                  }}
                >
                  <Text className="font-medium text-[12px] text-on-surface-muted">
                    Client Name
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="font-medium text-[15px] text-on-surface"
                  >
                    {clientFullName}
                  </Text>
                </View>
                <View className="flex-1 gap-0.5 py-3 pl-3">
                  <Text className="font-medium text-[12px] text-on-surface-muted">
                    Company
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="font-medium text-[15px] text-on-surface"
                  >
                    {project.clientCompany || "—"}
                  </Text>
                </View>
              </View>

              <View
                className="flex-row"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View
                  className="flex-1 gap-0.5 py-3 pr-3"
                  style={{
                    borderRightWidth: StyleSheet.hairlineWidth,
                    borderRightColor: "#E4E4E7",
                  }}
                >
                  <Text className="font-medium text-[12px] text-on-surface-muted">
                    Client Contact
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="font-medium text-[15px] text-on-surface"
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {project.clientPhone || "—"}
                  </Text>
                </View>
                <View className="flex-1 gap-0.5 py-3 pl-3">
                  <Text className="font-medium text-[12px] text-on-surface-muted">
                    Client Email
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="font-medium text-[15px] text-on-surface"
                  >
                    {project.clientEmail || "—"}
                  </Text>
                </View>
              </View>

              <View
                className="flex-row"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View
                  className="flex-1 gap-0.5 py-3 pr-3"
                  style={{
                    borderRightWidth: StyleSheet.hairlineWidth,
                    borderRightColor: "#E4E4E7",
                  }}
                >
                  <Text className="font-medium text-[12px] text-on-surface-muted">
                    Client Location
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="font-medium text-[15px] text-on-surface"
                  >
                    {project.clientLocation || "—"}
                  </Text>
                </View>
                <View className="flex-1 gap-0.5 py-3 pl-3">
                  <Text className="font-medium text-[12px] text-on-surface-muted">
                    Contract & Terms
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="font-medium text-[15px] text-on-surface"
                  >
                    {[project.contractType, project.paymentTerms]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </Text>
                </View>
              </View>

              <View className="flex-row">
                <View
                  className="flex-1 gap-0.5 py-3 pr-3"
                  style={{
                    borderRightWidth: StyleSheet.hairlineWidth,
                    borderRightColor: "#E4E4E7",
                  }}
                >
                  <Text className="font-medium text-[12px] text-on-surface-muted">
                    Budget ({project.currency})
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="font-medium text-[15px] text-on-surface"
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {budgetLabel}
                  </Text>
                </View>
                <View className="flex-1 gap-0.5 py-3 pl-3">
                  <Text className="font-medium text-[12px] text-on-surface-muted">
                    Client GSTIN
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="font-medium text-[15px] text-on-surface"
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {project.clientGstin || "—"}
                  </Text>
                </View>
              </View>
            </View>
          )}
        </View>

        {/* 5. Activity Tabs */}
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
                { id: "logs", label: `Daily Logs (${project.dailyLogs.length})` },
                { id: "issues", label: `Issues (${project.issues.length})` },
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
                    className={`font-medium text-[13px] ${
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

          {activeTab === "logs" ? (
            project.dailyLogs.length === 0 ? (
              <Text className="py-5 font-sans text-[13px] text-on-surface-muted">
                No daily logs submitted for this site yet.
              </Text>
            ) : (
              <View>
                {project.dailyLogs.map((log, idx) => (
                  <View key={log.id}>
                    <View className="flex-row items-center justify-between gap-3 py-3">
                      <View className="flex-1 gap-0.5">
                        <Text
                          numberOfLines={1}
                          className="font-medium text-[15px] text-on-surface"
                        >
                          {log.workSummary}
                        </Text>
                        <Text
                          className="font-sans text-[13px] text-on-surface-muted"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {formatShortDate(log.date)} · {log.laborCount} workers
                        </Text>
                      </View>
                      {log.photoUrls[0] ? (
                        <Image
                          source={{ uri: log.photoUrls[0] }}
                          className="h-10 w-10 rounded-lg bg-surface-tonal"
                          resizeMode="cover"
                        />
                      ) : (
                        <ChevronRight
                          size={16}
                          color="#71717A"
                          strokeWidth={1.5}
                        />
                      )}
                    </View>
                    {idx < project.dailyLogs.length - 1 && <HairlineDivider />}
                  </View>
                ))}
              </View>
            )
          ) : project.issues.length === 0 ? (
            <Text className="py-5 font-sans text-[13px] text-on-surface-muted">
              No issues reported for this site.
            </Text>
          ) : (
            <View>
              {project.issues.map((issue, idx) => (
                <View key={issue.id}>
                  <View className="flex-row items-center justify-between gap-3 py-3">
                    <View className="flex-1 flex-row items-center gap-3">
                      <View
                        className={`h-1.5 w-1.5 rounded-full ${
                          issue.status === "resolved"
                            ? "bg-primary"
                            : "bg-accent"
                        }`}
                      />
                      <View className="flex-1 gap-0.5">
                        <Text
                          numberOfLines={1}
                          className="font-medium text-[15px] text-on-surface"
                        >
                          {issue.title}
                        </Text>
                        <Text className="font-sans text-[13px] capitalize text-on-surface-muted">
                          {formatShortDate(issue.createdAt)} · {issue.priority} ·{" "}
                          {issue.status.replace("_", " ")}
                        </Text>
                      </View>
                    </View>
                    <ChevronRight
                      size={16}
                      color="#71717A"
                      strokeWidth={1.5}
                    />
                  </View>
                  {idx < project.issues.length - 1 && <HairlineDivider />}
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Status Dropdown Menu */}
      <Modal
        visible={statusMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setStatusMenuOpen(false)}
      >
        <Pressable
          onPress={() => setStatusMenuOpen(false)}
          className="flex-1 items-end bg-black/15 px-5 pt-20"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="w-48 overflow-hidden rounded-2xl bg-surface"
            style={{
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: "#E4E4E7",
            }}
          >
            {(["on_track", "paused", "closed"] as const).map((status, idx) => {
              const isSelected = project.status === status;
              return (
                <View key={status}>
                  <Pressable
                    onPress={() => handleSelectStatus(status)}
                    className="flex-row items-center justify-between px-4 py-3 active:bg-surface-tonal"
                  >
                    <Text className="font-medium text-[14px] text-on-surface">
                      {STATUS_LABEL[status]}
                    </Text>
                    {isSelected && (
                      <Check size={15} color="#09090B" strokeWidth={1.75} />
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

