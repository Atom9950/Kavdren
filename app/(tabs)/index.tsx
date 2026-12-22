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
  Hash,
  Layers,
  MapPin,
  Plus,
  User,
} from "lucide-react-native";
import { SiteCoreHeader } from "../../components/SiteCoreHeader";
import { HairlineDivider } from "../../components/HairlineDivider";
import { EmptyProjectsIllustration } from "../../components/EmptyProjectsIllustration";
import {
  ApprovalDeckIcon,
  IssueDeckIcon,
  SitesDeckIcon,
} from "../../components/CarouselIcons";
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

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `Updated ${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `Updated ${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `Updated ${days}d ago`;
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
        className="h-72 w-full overflow-hidden rounded-2xl bg-surface-tonal"
      >
        <Image
          source={{ uri: photos[0] }}
          className="h-full w-full"
          resizeMode="cover"
        />
      </Pressable>
    );
  }

  return (
    <View className="relative h-72 w-full overflow-hidden rounded-2xl bg-surface-tonal">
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
            style={{ width: cardWidth, height: 288 }}
          >
            <Image
              source={{ uri }}
              style={{ width: cardWidth, height: 288 }}
              resizeMode="cover"
            />
          </Pressable>
        ))}
      </ScrollView>

      <View className="pointer-events-none absolute top-3 right-3 rounded-full bg-primary/80 px-2.5 py-1">
        <Text
          className="font-medium text-[11px] text-on-primary"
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
          <View className="flex-1 -mx-5 -mb-10 bg-surface-tonal pt-1 pb-10 gap-2.5">
            {projects.map((project) => {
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
              const clientLocation = [
                project.clientCompany || project.clientName,
                project.location,
              ]
                .filter(Boolean)
                .join(" · ");

              return (
                <Pressable
                  key={project.id}
                  onPress={() => router.push(`/sites/${project.id}`)}
                  className="bg-surface px-5 py-5 gap-3 active:opacity-90"
                >
                    {/* 1. Strava-Style Header: Avatar + Manager + Time + Location */}
                    <View className="flex-row items-start gap-3">
                      <View className="h-10 w-10 items-center justify-center rounded-full bg-surface-tonal">
                        <Text className="font-semibold text-[13px] text-on-surface">
                          {getInitials(project.manager.name)}
                        </Text>
                      </View>
                      <View className="flex-1 gap-0.5">
                        <Text
                          numberOfLines={1}
                          className="font-semibold text-[15px] leading-5 text-on-surface"
                        >
                          {project.manager.name}
                        </Text>
                        <View className="flex-row flex-wrap items-center gap-x-2.5 gap-y-0.5 pt-0.5">
                          <View className="flex-row items-center gap-1">
                            <Hash size={12} color="#71717A" strokeWidth={1.5} />
                            <Text
                              className="font-sans text-[12px] leading-[16px] text-on-surface-muted"
                              style={{ fontVariant: ["tabular-nums"] }}
                            >
                              {project.code}
                            </Text>
                          </View>

                          {project.location ? (
                            <View className="flex-row items-center gap-1">
                              <MapPin
                                size={12}
                                color="#71717A"
                                strokeWidth={1.5}
                              />
                              <Text
                                numberOfLines={1}
                                className="font-sans text-[12px] leading-[16px] text-on-surface-muted"
                              >
                                {project.location}
                              </Text>
                            </View>
                          ) : null}
                        </View>

                        {project.clientCompany || project.clientName ? (
                          <View className="flex-row flex-wrap items-center gap-x-2.5 gap-y-0.5 pt-0.5">
                            {project.clientCompany ? (
                              <View className="flex-row items-center gap-1">
                                <Building2
                                  size={12}
                                  color="#71717A"
                                  strokeWidth={1.5}
                                />
                                <Text
                                  numberOfLines={1}
                                  className="font-sans text-[12px] leading-[16px] text-on-surface-muted"
                                >
                                  {project.clientCompany}
                                </Text>
                              </View>
                            ) : null}

                            {project.clientName ? (
                              <View className="flex-row items-center gap-1">
                                <User
                                  size={12}
                                  color="#71717A"
                                  strokeWidth={1.5}
                                />
                                <Text
                                  numberOfLines={1}
                                  className="font-sans text-[12px] leading-[16px] text-on-surface-muted"
                                >
                                  {project.clientName}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                        ) : null}
                      </View>
                    </View>

                    {/* 2. Bold Project Name */}
                    <Text className="font-semibold text-[22px] leading-[28px] tracking-[-0.025em] text-on-surface">
                      {project.name}
                    </Text>

                    {/* 3. Three Stats in a Row (Right below title) */}
                    <View className="flex-row gap-3">
                      <View className="flex-1 gap-0.5">
                        <Text className="font-sans text-[12px] text-on-surface-muted">
                          Workers Today
                        </Text>
                        <Text
                          className="font-semibold text-[18px] leading-[22px] text-on-surface"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {workersToday}
                        </Text>
                      </View>
                      <View className="flex-1 gap-0.5">
                        <Text className="font-sans text-[12px] text-on-surface-muted">
                          Open Issues
                        </Text>
                        <Text
                          className="font-semibold text-[18px] leading-[22px] text-on-surface"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {issueCount}
                        </Text>
                      </View>
                      <View className="flex-1 gap-0.5">
                        <Text className="font-sans text-[12px] text-on-surface-muted">
                          Pending Requests
                        </Text>
                        <Text
                          className="font-semibold text-[18px] leading-[22px] text-on-surface"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {requestCount}
                        </Text>
                      </View>
                    </View>

                    {/* 4. Phase Banner (Strava highlight card style) */}
                    {project.phaseLabel ? (
                      <View className="flex-row items-center gap-2.5 rounded-xl bg-surface-tonal px-3.5 py-2.5">
                        <Layers size={16} color="#09090B" strokeWidth={1.5} />
                        <Text
                          numberOfLines={1}
                          className="flex-1 font-sans text-[14px] leading-[20px] text-on-surface"
                        >
                          {project.phaseLabel}
                        </Text>
                      </View>
                    ) : null}

                    {/* 5. Swipeable Site Photos */}
                    <FeedPhotoCarousel
                      photos={cardPhotos}
                      cardWidth={screenWidth - 40}
                      onPressPhoto={() => router.push(`/sites/${project.id}`)}
                    />

                    {/* 6. Latest Work Update (max 2 lines) */}
                    {latestLog?.workSummary ? (
                      <Text
                        numberOfLines={2}
                        className="font-sans text-[14px] leading-[20px] text-on-surface"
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
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
