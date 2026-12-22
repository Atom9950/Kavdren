import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Plus,
} from "lucide-react-native";
import { SiteCoreHeader } from "../../components/SiteCoreHeader";
import { HairlineDivider } from "../../components/HairlineDivider";
import { EmptyProjectsIllustration } from "../../components/EmptyProjectsIllustration";
import { useAuth } from "../../contexts/AuthContext";
import { apiRequest } from "../../lib/api";

type ProjectStatus = "on_track" | "paused" | "closed";

interface FeedProject {
  id: string;
  code: string;
  name: string;
  clientName: string | null;
  clientCompany: string | null;
  location: string | null;
  status: ProjectStatus;
  workersRecruited: number;
  photoUrls: string[];
  updatedAt: string;
  manager: { id: string; name: string };
  storeManager: { id: string; name: string } | null;
  dailyLogs?: {
    id: string;
    date: string;
    laborCount: number;
    workSummary: string;
    photoUrls: string[];
  }[];
  _count?: {
    issues: number;
    materialRequests: number;
  };
}

interface IssueItem {
  id: string;
  title: string;
  status: "open" | "in_progress" | "resolved";
  project: { code: string; name: string };
}

interface CarouselSlide {
  key: string;
  badgeText: string;
  title: string;
  subtitle: string;
  icon: "approval" | "issue" | "site";
  onPress: () => void;
}

const STATUS_LABEL: Record<ProjectStatus, string> = {
  on_track: "On Track",
  paused: "Paused",
  closed: "Closed",
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `Updated ${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `Updated ${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `Updated ${days}d ago`;
}

export default function HomeScreen() {
  const { width: screenWidth } = useWindowDimensions();
  const router = useRouter();
  const { user } = useAuth();

  const role = user?.role || "site_store";
  const isAdmin = role === "admin";
  const canApprove = role === "admin" || role === "manager";

  const [projects, setProjects] = useState<FeedProject[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [latestApprovalText, setLatestApprovalText] = useState(
    "All caught up · No pending items"
  );
  const [openIssues, setOpenIssues] = useState<IssueItem[]>([]);
  const [activeSlide, setActiveSlide] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadHome = useCallback(async () => {
    try {
      const requests: Promise<unknown>[] = [
        apiRequest<{ projects: FeedProject[] }>("/projects"),
        apiRequest<{ issues: IssueItem[] }>("/issues"),
      ];

      if (canApprove) {
        requests.push(
          apiRequest<{
            requests: {
              id: string;
              code: string;
              status: string;
              project: { name: string };
            }[];
          }>("/inventory/requests"),
          apiRequest<{
            orders: {
              id: string;
              code: string;
              totalAmount: string;
              status: string;
              vendor: { name: string };
            }[];
          }>("/finance/orders")
        );
      }

      const results = await Promise.all(requests);
      const projectsRes = results[0] as { projects: FeedProject[] };
      const issuesRes = results[1] as { issues: IssueItem[] };

      setProjects(projectsRes.projects);
      setOpenIssues(issuesRes.issues.filter((i) => i.status !== "resolved"));

      if (canApprove) {
        const mrRes = results[2] as {
          requests: {
            id: string;
            code: string;
            status: string;
            project: { name: string };
          }[];
        };
        const poRes = results[3] as {
          orders: {
            id: string;
            code: string;
            totalAmount: string;
            status: string;
            vendor: { name: string };
          }[];
        };

        const pendingMRs = mrRes.requests.filter((r) => r.status === "pending");
        const pendingPOs = poRes.orders.filter((o) => o.status === "pending");
        const total = pendingMRs.length + pendingPOs.length;
        setPendingCount(total);

        if (pendingPOs[0]) {
          setLatestApprovalText(
            `${pendingPOs[0].code} · ${pendingPOs[0].vendor.name} · $${Number(
              pendingPOs[0].totalAmount
            ).toLocaleString()}`
          );
        } else if (pendingMRs[0]) {
          setLatestApprovalText(
            `${pendingMRs[0].code} · ${pendingMRs[0].project.name}`
          );
        } else {
          setLatestApprovalText("All caught up · No pending items");
        }
      }
    } catch {
      // Keep existing state on transient errors
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [canApprove]);

  useFocusEffect(
    useCallback(() => {
      loadHome();
    }, [loadHome])
  );

  const slides: CarouselSlide[] = useMemo(() => {
    const list: CarouselSlide[] = [];

    if (canApprove) {
      list.push({
        key: "approvals",
        badgeText: `${pendingCount}`,
        title: "Needs Approval",
        subtitle: latestApprovalText,
        icon: "approval",
        onPress: () => router.push("/approvals"),
      });
    }

    list.push({
      key: "issues",
      badgeText: `${openIssues.length}`,
      title: "Recent Site Issues",
      subtitle: openIssues[0]
        ? `${openIssues[0].project.code} · ${openIssues[0].title}`
        : "No open site issues reported",
      icon: "issue",
      onPress: () => {
        if (projects[0]) {
          router.push(`/sites/${projects[0].id}`);
        } else {
          router.push("/(tabs)/sites");
        }
      },
    });

    const activeSitesCount = projects.filter((p) => p.status !== "closed").length;
    list.push({
      key: "sites",
      badgeText: `${activeSitesCount}`,
      title: "Active Sites",
      subtitle: projects[0]
        ? `${projects[0].code} · ${projects[0].name}`
        : "Tap to view or create sites",
      icon: "site",
      onPress: () => router.push("/(tabs)/sites"),
    });

    return list;
  }, [
    canApprove,
    pendingCount,
    latestApprovalText,
    openIssues,
    projects,
    router,
  ]);

  const handleCarouselScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = e.nativeEvent.contentOffset.x;
    const idx = Math.round(offsetX / screenWidth);
    if (idx !== activeSlide && idx >= 0 && idx < slides.length) {
      setActiveSlide(idx);
    }
  };

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-surface">
      <ScrollView
        className="flex-1 bg-surface"
        contentContainerClassName="flex-grow px-5 pt-2 pb-10 gap-5"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadHome();
            }}
          />
        }
      >
        {/* 1. Top Bar */}
        <SiteCoreHeader
          onPressNotifications={() =>
            Alert.alert("Notifications", "All site alerts are up to date.")
          }
        />

        {/* 2. Strava-Style Carousel (Needs Approval, Recent Site Issues, Active Sites) */}
        <View className="gap-3.5">
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={handleCarouselScroll}
            decelerationRate="fast"
            className="-mx-5"
          >
            {slides.map((slide) => (
              <Pressable
                key={slide.key}
                onPress={slide.onPress}
                style={{ width: screenWidth }}
                className="flex-row items-center gap-4 px-5 py-1.5 active:opacity-80"
              >
                {/* Strava-style stacked deck badge */}
                <View className="relative h-[68px] w-[68px] items-center justify-center shrink-0">
                  <View
                    className="absolute h-16 w-16 rounded-2xl bg-divider"
                    style={{ transform: [{ rotate: "-6deg" }, { translateX: -2 }] }}
                  />
                  <View
                    className="absolute h-16 w-16 rounded-2xl bg-surface-tonal-hover"
                    style={{ transform: [{ rotate: "5deg" }, { translateX: 2 }] }}
                  />
                  <View className="h-16 w-16 items-center justify-center gap-1 rounded-2xl bg-primary">
                    {slide.icon === "approval" && (
                      <ClipboardCheck
                        size={22}
                        color="#FFFFFF"
                        strokeWidth={1.75}
                      />
                    )}
                    {slide.icon === "issue" &&
                      (openIssues.length > 0 ? (
                        <AlertCircle
                          size={22}
                          color="#FFFFFF"
                          strokeWidth={1.75}
                        />
                      ) : (
                        <CheckCircle2
                          size={22}
                          color="#FFFFFF"
                          strokeWidth={1.75}
                        />
                      ))}
                    {slide.icon === "site" && (
                      <Building2
                        size={22}
                        color="#FFFFFF"
                        strokeWidth={1.75}
                      />
                    )}
                    <Text
                      className="font-semibold text-[12px] leading-[14px] text-on-primary"
                      style={{ fontVariant: ["tabular-nums"] }}
                    >
                      {slide.badgeText}
                    </Text>
                  </View>
                </View>

                <View className="flex-1 gap-1">
                  <Text
                    numberOfLines={1}
                    className="font-semibold text-[17px] leading-[22px] tracking-[-0.025em] text-on-surface"
                  >
                    {slide.title}
                  </Text>
                  <Text
                    numberOfLines={2}
                    className="font-sans text-[13px] leading-[18px] text-on-surface-muted"
                  >
                    {slide.subtitle}
                  </Text>
                </View>

                <ChevronRight size={18} color="#71717A" strokeWidth={1.75} />
              </Pressable>
            ))}
          </ScrollView>

          {slides.length > 1 && (
            <View className="flex-row items-center justify-center gap-2">
              {slides.map((s, idx) => (
                <View
                  key={s.key}
                  className={`h-1.5 w-1.5 rounded-full ${
                    idx === activeSlide ? "bg-primary" : "bg-divider"
                  }`}
                />
              ))}
            </View>
          )}
        </View>

        <HairlineDivider />

        {/* 3. Empty State vs. Strava-Style Project Feed */}
        {loading ? (
          <View className="flex-1 items-center justify-center py-12">
            <ActivityIndicator color="#09090B" />
          </View>
        ) : projects.length === 0 ? (
          <View className="flex-1 items-center justify-center px-4 py-8 gap-4">
            <EmptyProjectsIllustration />

            <View className="items-center gap-1 max-w-[300px]">
              <Text className="font-semibold text-[28px] leading-[34px] tracking-[-0.03em] text-on-surface text-center">
                No active projects
              </Text>
              <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted text-center">
                {isAdmin
                  ? "Create your first site to start tracking daily logs, stock requests, and approvals."
                  : "Projects assigned to you will appear here once your admin creates a site."}
              </Text>
            </View>

            {isAdmin && (
              <Pressable
                onPress={() => router.push("/new-site")}
                className="flex-row items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 active:opacity-90"
              >
                <Plus size={16} color="#FFFFFF" strokeWidth={1.5} />
                <Text className="font-medium text-[15px] leading-[20px] tracking-[-0.01em] text-on-primary">
                  Create Project
                </Text>
              </Pressable>
            )}
          </View>
        ) : (
          <View className="gap-6">
            {projects.map((project, idx) => {
              const latestLog = project.dailyLogs?.[0];
              const coverPhoto =
                latestLog?.photoUrls?.[0] || project.photoUrls?.[0] || null;
              const workersToday =
                latestLog?.laborCount ?? project.workersRecruited ?? 0;
              const issueCount = project._count?.issues ?? 0;
              const requestCount = project._count?.materialRequests ?? 0;
              const clientLocation = [
                project.clientCompany || project.clientName,
                project.location,
              ]
                .filter(Boolean)
                .join(" · ");

              return (
                <View key={project.id}>
                  <Pressable
                    onPress={() => router.push(`/sites/${project.id}`)}
                    className="gap-3 pb-6 active:opacity-85"
                  >
                    {/* 1. Site Manager Avatar, Name & Last Update Time */}
                    <View className="flex-row items-center gap-2.5">
                      <View className="h-9 w-9 items-center justify-center rounded-full bg-surface-tonal">
                        <Text className="font-medium text-[12px] text-on-surface">
                          {getInitials(project.manager.name)}
                        </Text>
                      </View>
                      <View className="flex-1">
                        <Text
                          numberOfLines={1}
                          className="font-medium text-[15px] leading-5 text-on-surface"
                        >
                          {project.manager.name}
                        </Text>
                        <Text
                          className="font-sans text-[12px] leading-[16px] text-on-surface-muted"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {formatRelativeTime(
                            latestLog?.date || project.updatedAt
                          )}
                        </Text>
                      </View>
                    </View>

                    {/* 2 & 3. Project Name + Client & Location */}
                    <View className="gap-0.5">
                      <Text className="font-semibold text-[24px] leading-[30px] tracking-[-0.03em] text-on-surface">
                        {project.name}
                      </Text>
                      {clientLocation ? (
                        <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted">
                          {clientLocation}
                        </Text>
                      ) : null}
                    </View>

                    {/* 4. Large Site Photo (only when available) */}
                    {coverPhoto && (
                      <View className="h-48 w-full overflow-hidden rounded-2xl bg-surface-tonal">
                        <Image
                          source={{ uri: coverPhoto }}
                          className="h-full w-full"
                          resizeMode="cover"
                        />
                      </View>
                    )}

                    {/* 5. Three Stats in a Row */}
                    <View className="flex-row gap-3 py-1">
                      <View className="flex-1 gap-0.5">
                        <Text className="font-medium text-[12px] text-on-surface-muted">
                          Workers Today
                        </Text>
                        <Text
                          className="font-semibold text-[15px] text-on-surface"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {workersToday}
                        </Text>
                      </View>
                      <View className="flex-1 gap-0.5">
                        <Text className="font-medium text-[12px] text-on-surface-muted">
                          Open Issues
                        </Text>
                        <Text
                          className="font-semibold text-[15px] text-on-surface"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {issueCount}
                        </Text>
                      </View>
                      <View className="flex-1 gap-0.5">
                        <Text className="font-medium text-[12px] text-on-surface-muted">
                          Pending Requests
                        </Text>
                        <Text
                          className="font-semibold text-[15px] text-on-surface"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {requestCount}
                        </Text>
                      </View>
                    </View>

                    {/* 6. Latest Work Update (max 2 lines) */}
                    {latestLog?.workSummary ? (
                      <Text
                        numberOfLines={2}
                        className="font-sans text-[13px] leading-[18px] text-on-surface"
                      >
                        {latestLog.workSummary}
                      </Text>
                    ) : null}

                    {/* 7. Store Manager Name & Project Status */}
                    <View className="flex-row items-center justify-between pt-1">
                      <Text className="font-medium text-[12px] text-on-surface-muted">
                        Store: {project.storeManager?.name || "Unassigned"}
                      </Text>
                      <View className="rounded-full bg-surface-tonal px-2.5 py-1">
                        <Text className="font-medium text-[12px] text-on-surface-tonal">
                          {STATUS_LABEL[project.status]}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                  {idx < projects.length - 1 && <HairlineDivider />}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
