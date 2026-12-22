import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
  Building2,
  CheckCircle2,
  ChevronRight,
  FileText,
  IdCard,
  Layers,
  User as UserIcon,
} from "lucide-react-native";
import { SiteCoreHeader } from "../../components/SiteCoreHeader";
import { HairlineDivider } from "../../components/HairlineDivider";
import { useAuth } from "../../contexts/AuthContext";
import { apiRequest } from "../../lib/api";

interface SiteItem {
  id: string;
  code: string;
  name: string;
  location: string | null;
  status: "on_track" | "paused" | "closed";
  phaseLabel: string | null;
  manager: { id: string; name: string };
}

interface ApprovalItem {
  id: string;
  kind: "mr" | "po";
  title: string;
  meta: string;
}

interface IssueItem {
  id: string;
  title: string;
  status: "open" | "in_progress" | "resolved";
  project: { code: string; name: string };
}

export default function HomeScreen() {
  const { width: screenWidth } = useWindowDimensions();
  const router = useRouter();
  const { user } = useAuth();

  const role = user?.role || "site_store";
  const canApprove = role === "admin" || role === "manager";

  const [sites, setSites] = useState<SiteItem[]>([]);
  const [activeSlide, setActiveSlide] = useState(0);
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [issues, setIssues] = useState<IssueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadHome = useCallback(async () => {
    try {
      const requests: Promise<unknown>[] = [
        apiRequest<{ projects: SiteItem[] }>("/projects"),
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
              requestedBy: { name: string };
            }[];
          }>("/inventory/requests"),
          apiRequest<{
            orders: {
              id: string;
              code: string;
              totalAmount: string;
              status: string;
              vendor: { name: string };
              project: { name: string };
            }[];
          }>("/finance/orders")
        );
      }

      const results = await Promise.all(requests);
      const projectsRes = results[0] as { projects: SiteItem[] };
      const issuesRes = results[1] as { issues: IssueItem[] };

      setSites(projectsRes.projects.filter((p) => p.status !== "closed"));
      setIssues(issuesRes.issues.slice(0, 5));

      if (canApprove) {
        const mrRes = results[2] as {
          requests: {
            id: string;
            code: string;
            status: string;
            project: { name: string };
            requestedBy: { name: string };
          }[];
        };
        const poRes = results[3] as {
          orders: {
            id: string;
            code: string;
            totalAmount: string;
            status: string;
            vendor: { name: string };
            project: { name: string };
          }[];
        };

        const pendingMRs: ApprovalItem[] = mrRes.requests
          .filter((r) => r.status === "pending")
          .map((r) => ({
            id: r.id,
            kind: "mr",
            title: `${r.code} · ${r.project.name}`,
            meta: `Material Request · ${r.requestedBy.name}`,
          }));

        const pendingPOs: ApprovalItem[] = poRes.orders
          .filter((o) => o.status === "pending")
          .map((o) => ({
            id: o.id,
            kind: "po",
            title: `${o.code} · ${o.vendor.name}`,
            meta: `$${Number(o.totalAmount).toLocaleString()} · ${o.project.name}`,
          }));

        setApprovals([...pendingMRs, ...pendingPOs]);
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

  const handleCarouselScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = e.nativeEvent.contentOffset.x;
    const idx = Math.round(offsetX / screenWidth);
    if (idx !== activeSlide && idx >= 0 && idx < sites.length) {
      setActiveSlide(idx);
    }
  };

  const handleDecision = async (
    item: ApprovalItem,
    action: "approve" | "reject"
  ) => {
    try {
      const endpoint =
        item.kind === "mr"
          ? `/inventory/requests/${item.id}/${action}`
          : `/finance/orders/${item.id}/${action}`;
      await apiRequest(endpoint, { method: "POST" });
      await loadHome();
    } catch (err) {
      Alert.alert(
        "Action failed",
        err instanceof Error ? err.message : `Could not ${action}`
      );
    }
  };

  const handleReview = (item: ApprovalItem) => {
    Alert.alert(item.title, item.meta, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Reject",
        style: "destructive",
        onPress: () => handleDecision(item, "reject"),
      },
      {
        text: "Approve",
        onPress: () => handleDecision(item, "approve"),
      },
    ]);
  };

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-surface">
      <ScrollView
        className="flex-1 bg-surface"
        contentContainerClassName="px-5 pt-2 pb-8 gap-7"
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

        {/* 2. Active Sites Spotlight Carousel */}
        <View className="gap-4">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <Building2 size={16} color="#09090B" strokeWidth={1.5} />
              <Text className="font-semibold text-[15px] leading-5 tracking-[-0.02em] text-on-surface">
                Active Sites
              </Text>
            </View>
            <Pressable
              onPress={() => router.push("/(tabs)/sites")}
              className="py-1 active:opacity-70"
            >
              <Text className="font-medium text-[13px] leading-4 text-on-surface-muted">
                See all
              </Text>
            </Pressable>
          </View>

          {loading ? (
            <View className="items-center py-6">
              <ActivityIndicator color="#09090B" />
            </View>
          ) : sites.length === 0 ? (
            <Pressable
              onPress={() => router.push("/new-site")}
              className="flex-row items-center justify-between rounded-2xl bg-surface-tonal p-4 active:bg-surface-tonal-hover"
            >
              <View className="gap-0.5">
                <Text className="font-medium text-[15px] text-on-surface">
                  No active sites yet
                </Text>
                <Text className="font-sans text-[13px] text-on-surface-muted">
                  Tap here to create your first site
                </Text>
              </View>
              <ChevronRight size={18} color="#09090B" strokeWidth={1.5} />
            </Pressable>
          ) : (
            <View className="gap-4">
              <ScrollView
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onMomentumScrollEnd={handleCarouselScroll}
                decelerationRate="fast"
                className="-mx-5"
              >
                {sites.map((site) => {
                  const metaItems = [
                    {
                      key: "phase",
                      Icon: IdCard,
                      text: site.phaseLabel || "Active",
                    },
                    ...(site.location
                      ? [{ key: "loc", Icon: Layers, text: site.location }]
                      : []),
                    { key: "mgr", Icon: UserIcon, text: site.manager.name },
                  ];

                  return (
                    <Pressable
                      key={site.id}
                      onPress={() => router.push(`/sites/${site.id}`)}
                      style={{ width: screenWidth }}
                      className="flex-row items-center gap-3.5 px-5 active:opacity-80"
                    >
                      <View className="h-16 w-16 items-center justify-center gap-1 rounded-2xl bg-primary px-1">
                        <Building2 size={22} color="#FFFFFF" strokeWidth={1.5} />
                        <Text
                          numberOfLines={1}
                          className="font-semibold text-[11px] tracking-wide text-on-primary"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {site.code}
                        </Text>
                      </View>

                      <View className="flex-1 gap-1.5">
                        <Text
                          numberOfLines={1}
                          className="font-semibold text-[18px] leading-6 tracking-[-0.02em] text-on-surface"
                        >
                          {site.name}
                        </Text>

                        <View className="flex-row flex-wrap items-center gap-2">
                          {metaItems.map((item, idx) => {
                            const IconComp = item.Icon;
                            return (
                              <React.Fragment key={item.key}>
                                <View className="flex-row items-center gap-1">
                                  <IconComp
                                    size={13}
                                    color="#09090B"
                                    strokeWidth={1.6}
                                  />
                                  <Text
                                    numberOfLines={1}
                                    className="font-sans text-[13px] leading-[18px] text-on-surface-muted"
                                  >
                                    {item.text}
                                  </Text>
                                </View>
                                {idx < metaItems.length - 1 && (
                                  <View className="h-3 w-[1px] bg-divider" />
                                )}
                              </React.Fragment>
                            );
                          })}
                        </View>
                      </View>

                      <View className="h-9 w-9 items-center justify-center rounded-full bg-surface-tonal">
                        <ChevronRight
                          size={16}
                          color="#09090B"
                          strokeWidth={1.75}
                        />
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {sites.length > 1 && (
                <View className="flex-row items-center justify-center gap-1.5">
                  {sites.map((s, idx) => (
                    <View
                      key={s.id}
                      className={`h-1.5 w-1.5 rounded-full ${
                        idx === activeSlide ? "bg-primary" : "bg-divider"
                      }`}
                    />
                  ))}
                </View>
              )}
            </View>
          )}
        </View>

        <HairlineDivider />

        {/* 3. Needs Your Approval Section (Admin & Manager only) */}
        {canApprove && (
          <View className="gap-2">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-2">
                <Text className="font-semibold text-[15px] leading-5 tracking-[-0.02em] text-on-surface">
                  Needs Approval
                </Text>
                <View className="flex-row items-center gap-1.5">
                  {approvals.length > 0 && (
                    <View className="h-1.5 w-1.5 rounded-full bg-accent" />
                  )}
                  <Text
                    className="font-medium text-[13px] leading-4 tracking-[-0.01em] text-on-surface"
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {approvals.length}
                  </Text>
                </View>
              </View>

              <Pressable
                onPress={() => router.push("/approvals")}
                className="py-1 active:opacity-70"
              >
                <Text className="font-medium text-[13px] leading-4 text-on-surface-muted">
                  {approvals.length > 0 ? "View all →" : "Inbox →"}
                </Text>
              </Pressable>
            </View>

            {loading ? (
              <View className="items-center py-6">
                <ActivityIndicator color="#09090B" />
              </View>
            ) : approvals.length === 0 ? (
              <Text className="py-3 font-sans text-[13px] text-on-surface-muted">
                All caught up. No pending approvals.
              </Text>
            ) : (
              <View>
                {approvals.slice(0, 5).map((item, idx, visible) => (
                  <View key={item.id}>
                    <View className="flex-row items-center justify-between gap-3 py-3.5">
                      <View className="flex-1 gap-0.5">
                        <Text
                          numberOfLines={1}
                          className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface"
                        >
                          {item.title}
                        </Text>
                        <Text
                          numberOfLines={1}
                          className="font-sans text-[13px] leading-[18px] text-on-surface-muted"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {item.meta}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => handleReview(item)}
                        className="rounded-full bg-primary px-3.5 py-1.5 active:opacity-85"
                      >
                        <Text className="font-medium text-[13px] leading-4 tracking-[-0.01em] text-on-primary">
                          Review
                        </Text>
                      </Pressable>
                    </View>
                    {idx < visible.length - 1 && <HairlineDivider />}
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* 4. Recent Site Issues */}
        <View className="gap-2">
          <Text className="font-semibold text-[15px] leading-5 tracking-[-0.02em] text-on-surface">
            Recent Site Issues
          </Text>

          {issues.length === 0 ? (
            <Text className="py-3 font-sans text-[13px] text-on-surface-muted">
              No open site issues reported.
            </Text>
          ) : (
            <View>
              {issues.map((issue, idx) => (
                <View key={issue.id}>
                  <View className="flex-row items-start gap-3 py-3.5">
                    <View className="mt-0.5">
                      {issue.status === "resolved" ? (
                        <CheckCircle2
                          size={16}
                          color="#71717A"
                          strokeWidth={1.5}
                        />
                      ) : (
                        <FileText size={16} color="#71717A" strokeWidth={1.5} />
                      )}
                    </View>
                    <View className="flex-1 gap-0.5">
                      <Text className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface">
                        {issue.title}
                      </Text>
                      <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted capitalize">
                        {issue.project.code} · {issue.status.replace("_", " ")}
                      </Text>
                    </View>
                  </View>
                  {idx < issues.length - 1 && <HairlineDivider />}
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
