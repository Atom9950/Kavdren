import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import {
  ChevronRight,
  Image as ImageIcon,
  Plus,
} from "lucide-react-native";
import { SiteCoreHeader } from "../../components/SiteCoreHeader";
import { HairlineDivider } from "../../components/HairlineDivider";
import { EmptyProjectsIllustration } from "../../components/EmptyProjectsIllustration";
import {
  ApprovalDeckIcon,
  IssueDeckIcon,
  SitesDeckIcon,
} from "../../components/CarouselIcons";
import {
  CompanyCardIcon,
  LocationCardIcon,
} from "../../components/CardIcons";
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
  projectType: string | null;
  phaseLabel: string | null;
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

function buildLiveSummary(
  project: FeedProject,
  workersToday: number,
  issueCount: number,
  requestCount: number
): string {
  const phase = project.phaseLabel?.trim() || "Active";
  const latestSummary = project.dailyLogs?.[0]?.workSummary
    ?.trim()
    .replace(/[.]+$/, "");

  const tail =
    issueCount > 0 && requestCount > 0
      ? `${issueCount} open ${issueCount === 1 ? "issue" : "issues"} and ${requestCount} pending ${requestCount === 1 ? "request" : "requests"}`
      : issueCount > 0
      ? `${issueCount} open ${issueCount === 1 ? "issue" : "issues"} awaiting resolution`
      : requestCount > 0
      ? `${requestCount} material ${requestCount === 1 ? "request" : "requests"} awaiting approval`
      : "no open issues or pending stock requests";

  if (project.status === "closed") {
    return `${phase} phase completed with ${workersToday} workers on site; project closed with ${
      issueCount === 0
        ? "all site issues resolved"
        : `${issueCount} open ${issueCount === 1 ? "issue" : "issues"} remaining`
    }.`;
  }

  if (project.status === "paused") {
    return `Site work paused during ${phase} phase; ${workersToday} workers assigned and ${tail}.`;
  }

  if (latestSummary) {
    return `${latestSummary}; ${workersToday} workers active with ${tail}.`;
  }

  return `${phase} phase underway with ${workersToday} workers on site; ${tail}.`;
}

function FeedPhotoCarousel({
  photos,
  cardWidth,
  onPressPhoto,
}: {
  photos: string[];
  cardWidth: number;
  onPressPhoto: () => void;
}) {
  const [activeIdx, setActiveIdx] = useState(0);

  if (photos.length === 0) return null;

  if (photos.length === 1) {
    return (
      <Pressable
        onPress={onPressPhoto}
        className="relative h-64 w-full overflow-hidden rounded-2xl bg-surface-tonal"
      >
        <Image
          source={{ uri: photos[0] }}
          className="h-full w-full"
          resizeMode="cover"
        />
        <View
          className="pointer-events-none absolute top-3 right-3 flex-row items-center gap-1 rounded-full bg-surface px-2.5 py-1"
          style={{
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: "#E4E4E7",
          }}
        >
          <ImageIcon size={12} color="#09090B" strokeWidth={1.5} />
          <Text
            className="font-medium text-[11px] text-on-surface"
            style={{ fontVariant: ["tabular-nums"] }}
          >
            1/1
          </Text>
        </View>
      </Pressable>
    );
  }

  return (
    <View className="relative h-64 w-full overflow-hidden rounded-2xl bg-surface-tonal">
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        onMomentumScrollEnd={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
          const idx = Math.round(e.nativeEvent.contentOffset.x / cardWidth);
          if (idx >= 0 && idx < photos.length) {
            setActiveIdx(idx);
          }
        }}
      >
        {photos.map((uri, idx) => (
          <Pressable
            key={`${uri}-${idx}`}
            onPress={onPressPhoto}
            style={{ width: cardWidth, height: 256 }}
          >
            <Image
              source={{ uri }}
              style={{ width: cardWidth, height: 256 }}
              resizeMode="cover"
            />
          </Pressable>
        ))}
      </ScrollView>

      <View
        className="pointer-events-none absolute top-3 right-3 flex-row items-center gap-1 rounded-full bg-surface px-2.5 py-1"
        style={{
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: "#E4E4E7",
        }}
      >
        <ImageIcon size={12} color="#09090B" strokeWidth={1.5} />
        <Text
          className="font-medium text-[11px] text-on-surface"
          style={{ fontVariant: ["tabular-nums"] }}
        >
          {activeIdx + 1}/{photos.length}
        </Text>
      </View>
    </View>
  );
}

export default function HomeScreen() {
  const { width: screenWidth } = useWindowDimensions();
  const router = useRouter();
  const { user, isAdmin, can } = useAuth();
  const canCreateSite = can("projects.create");
  const canApprove =
    can("material_requests.approve") || can("finance.orders_approve");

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

  const lastSlideRef = useRef(0);

  const handleCarouselScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = e.nativeEvent.contentOffset.x;
    const idx = Math.round(offsetX / screenWidth);
    if (idx !== lastSlideRef.current && idx >= 0 && idx < slides.length) {
      lastSlideRef.current = idx;
      setActiveSlide(idx);
      if (Platform.OS === "android") {
        Haptics.performAndroidHapticsAsync(
          Haptics.AndroidHaptics.Context_Click
        ).catch(() => {});
      } else {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      }
    }
  };

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-surface">
      <ScrollView
        className="flex-1 bg-surface"
        contentContainerClassName="flex-grow px-5 pt-2 pb-10"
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
        {/* 1 & 2. Top Bar + Strava-Style Carousel */}
        <View className="gap-7 pb-5">
          <SiteCoreHeader
            onPressNotifications={() =>
              Alert.alert("Notifications", "All site alerts are up to date.")
            }
          />

          <View className="gap-4">
          <ScrollView
            horizontal
            pagingEnabled
            nestedScrollEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={handleCarouselScroll}
            scrollEventThrottle={16}
            decelerationRate="normal"
            className="-mx-5"
          >
            {slides.map((slide) => (
              <Pressable
                key={slide.key}
                onPress={slide.onPress}
                style={{ width: screenWidth }}
                className="flex-row items-center gap-4 px-5 py-4 active:opacity-80"
              >
                {/* Strava-style stacked deck badge */}
                <View className="relative h-[76px] w-[76px] items-center justify-center shrink-0">
                  <View
                    className="absolute h-[70px] w-[70px] rounded-2xl bg-divider"
                    style={{ transform: [{ rotate: "-6deg" }, { translateX: -2 }] }}
                  />
                  <View
                    className="absolute h-[70px] w-[70px] rounded-2xl bg-surface-tonal-hover"
                    style={{ transform: [{ rotate: "5deg" }, { translateX: 2 }] }}
                  />
                  <View className="h-[70px] w-[70px] items-center justify-center rounded-2xl bg-primary">
                    {slide.icon === "approval" && <ApprovalDeckIcon />}
                    {slide.icon === "issue" && (
                      <IssueDeckIcon hasIssues={openIssues.length > 0} />
                    )}
                    {slide.icon === "site" && <SitesDeckIcon />}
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
        </View>

        <View className="-mx-5">
          <HairlineDivider />
        </View>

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

            {canCreateSite && (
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
          <View className="pt-4 gap-6">
            {projects.map((project, idx) => {
              const latestLog = project.dailyLogs?.[0];
              const cardPhotos = Array.from(
                new Set([
                  ...(latestLog?.photoUrls || []),
                  ...(project.photoUrls || []),
                ])
              );
              const workersToday =
                latestLog?.laborCount ?? project.workersRecruited ?? 0;
              const issueCount = project._count?.issues ?? 0;
              const requestCount = project._count?.materialRequests ?? 0;
              const companyLabel = project.clientCompany || project.clientName;

              return (
                <View key={project.id}>
                  <Pressable
                    onPress={() => router.push(`/sites/${project.id}`)}
                    className="gap-3 pb-6 active:opacity-85"
                  >
                    {/* 1. Site manager avatar, name & last update time */}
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
                          className="font-medium text-[12px] leading-[16px] text-on-surface-muted"
                          style={{ fontFamily: "PlusJakartaSans_500Medium" }}
                        >
                          Site Manager
                        </Text>
                      </View>
                    </View>

                    {/* 2 & 3. Project Name (large, bold) + Client Name & Location */}
                    <View className="gap-1">
                      <Text className="font-semibold text-[28px] leading-[34px] tracking-[-0.03em] text-on-surface">
                        {project.projectType
                          ? `${project.name} — ${project.projectType}`
                          : project.name}
                      </Text>
                      {(companyLabel || project.location) ? (
                        <View className="flex-row flex-wrap items-center gap-x-3.5 gap-y-1 pt-0.5">
                          {companyLabel ? (
                            <View className="flex-row items-center gap-1.5">
                              <CompanyCardIcon size={14} />
                              <Text
                                className="font-medium text-[13px] leading-[18px] text-on-surface-muted"
                                style={{ fontFamily: "PlusJakartaSans_500Medium" }}
                              >
                                {companyLabel}
                              </Text>
                            </View>
                          ) : null}
                          {project.location ? (
                            <View className="flex-row items-center gap-1.5">
                              <LocationCardIcon size={14} />
                              <Text
                                className="font-medium text-[13px] leading-[18px] text-on-surface-muted"
                                style={{ fontFamily: "PlusJakartaSans_500Medium" }}
                              >
                                {project.location}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                      ) : null}
                    </View>

                    {/* 4. Large Site Photo (only when available) */}
                    {cardPhotos.length > 0 ? (
                      <FeedPhotoCarousel
                        photos={cardPhotos}
                        cardWidth={screenWidth - 40}
                        onPressPhoto={() => router.push(`/sites/${project.id}`)}
                      />
                    ) : null}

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

                    {/* 6. Live Dynamic Work Summary (max 2 lines) */}
                    <Text
                      numberOfLines={2}
                      className="font-sans text-[13px] leading-[18px] text-on-surface"
                    >
                      {buildLiveSummary(
                        project,
                        workersToday,
                        issueCount,
                        requestCount
                      )}
                    </Text>

                    {/* 7. Store Manager Name & Project Status */}
                    <View className="flex-row items-center justify-between pt-1">
                      <Text
                        className="font-medium text-[12px] text-on-surface-muted"
                        style={{ fontFamily: "PlusJakartaSans_500Medium" }}
                      >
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
