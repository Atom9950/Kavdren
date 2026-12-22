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
import { ArrowLeft, Search } from "lucide-react-native";
import { apiRequest } from "../lib/api";
import { HairlineDivider } from "../components/HairlineDivider";

type ApprovalTab = "all" | "po" | "mr";

interface InboxItem {
  id: string;
  kind: "mr" | "po";
  code: string;
  title: string;
  meta: string;
  amountNum: number;
}

export default function ApprovalsInboxScreen() {
  const router = useRouter();

  const [items, setItems] = useState<InboxItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ApprovalTab>("all");
  const [query, setQuery] = useState("");

  const loadApprovals = useCallback(async () => {
    try {
      const [mrRes, poRes] = await Promise.all([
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
        }>("/finance/orders"),
      ]);

      const pendingMRs: InboxItem[] = mrRes.requests
        .filter((r) => r.status === "pending")
        .map((r) => ({
          id: r.id,
          kind: "mr",
          code: r.code,
          title: `${r.code} · ${r.project.name}`,
          meta: `Material Request · ${r.requestedBy.name}`,
          amountNum: 0,
        }));

      const pendingPOs: InboxItem[] = poRes.orders
        .filter((o) => o.status === "pending")
        .map((o) => ({
          id: o.id,
          kind: "po",
          code: o.code,
          title: `${o.code} · ${o.vendor.name}`,
          meta: `$${Number(o.totalAmount).toLocaleString()} · ${o.project.name}`,
          amountNum: Number(o.totalAmount) || 0,
        }));

      // Show highest-value orders first, then material requests
      pendingPOs.sort((a, b) => b.amountNum - a.amountNum);
      setItems([...pendingPOs, ...pendingMRs]);
    } catch (err) {
      Alert.alert(
        "Failed to load approvals",
        err instanceof Error ? err.message : "Could not fetch pending items"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadApprovals();
    }, [loadApprovals])
  );

  const poCount = useMemo(
    () => items.filter((i) => i.kind === "po").length,
    [items]
  );
  const mrCount = useMemo(
    () => items.filter((i) => i.kind === "mr").length,
    [items]
  );

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (activeTab !== "all" && item.kind !== activeTab) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.meta.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q)
      );
    });
  }, [items, activeTab, query]);

  const handleDecision = async (
    item: InboxItem,
    action: "approve" | "reject"
  ) => {
    setBusyId(item.id);
    try {
      const endpoint =
        item.kind === "mr"
          ? `/inventory/requests/${item.id}/${action}`
          : `/finance/orders/${item.id}/${action}`;
      await apiRequest(endpoint, { method: "POST" });
      setItems((prev) => prev.filter((entry) => entry.id !== item.id));
    } catch (err) {
      Alert.alert(
        "Action failed",
        err instanceof Error ? err.message : `Could not ${action}`
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-surface">
      <ScrollView
        className="flex-1 bg-surface"
        contentContainerClassName="px-5 pt-2 pb-10 gap-6"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadApprovals();
            }}
          />
        }
      >
        {/* Top Bar */}
        <View className="flex-row items-center justify-between pt-2">
          <Pressable
            onPress={() => router.back()}
            accessibilityLabel="Go back"
            className="-ml-2 h-9 w-9 items-center justify-center rounded-full active:bg-surface-tonal"
          >
            <ArrowLeft size={20} color="#09090B" strokeWidth={1.5} />
          </Pressable>

          <View className="flex-row items-center gap-1.5">
            {items.length > 0 && (
              <View className="h-1.5 w-1.5 rounded-full bg-accent" />
            )}
            <Text
              className="font-medium text-[13px] text-on-surface"
              style={{ fontVariant: ["tabular-nums"] }}
            >
              {items.length} pending
            </Text>
          </View>
        </View>

        {/* Editorial Title */}
        <View className="gap-1">
          <Text className="font-semibold text-[28px] leading-[34px] tracking-[-0.03em] text-on-surface">
            Approvals
          </Text>
          <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted">
            Review pending purchase orders and material requests.
          </Text>
        </View>

        {/* Search Bar */}
        <View className="flex-row items-center gap-2 rounded-full bg-surface-tonal px-4 py-2.5">
          <Search size={16} color="#71717A" strokeWidth={1.5} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search code, site, or vendor..."
            placeholderTextColor="#71717A"
            autoCapitalize="none"
            className="flex-1 p-0 font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface-tonal"
          />
        </View>

        {/* Segmented Tabs */}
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
                { id: "all", label: `All (${items.length})` },
                { id: "po", label: `Orders (${poCount})` },
                { id: "mr", label: `Materials (${mrCount})` },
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
          ) : filteredItems.length === 0 ? (
            <Text className="py-6 font-sans text-[13px] text-on-surface-muted">
              All caught up. No pending items match this filter.
            </Text>
          ) : (
            <View>
              {filteredItems.map((item, idx) => {
                const isBusy = busyId === item.id;
                return (
                  <View key={item.id}>
                    <View className="gap-3 py-4">
                      <View className="gap-0.5">
                        <Text className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface">
                          {item.title}
                        </Text>
                        <Text
                          className="font-sans text-[13px] leading-[18px] text-on-surface-muted"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {item.meta}
                        </Text>
                      </View>

                      <View className="flex-row items-center gap-2">
                        <Pressable
                          onPress={() => handleDecision(item, "reject")}
                          disabled={isBusy}
                          className="flex-1 items-center justify-center rounded-full bg-surface-tonal py-2 active:bg-surface-tonal-hover disabled:opacity-50"
                        >
                          <Text className="font-medium text-[13px] leading-4 text-on-surface-tonal">
                            Reject
                          </Text>
                        </Pressable>

                        <Pressable
                          onPress={() => handleDecision(item, "approve")}
                          disabled={isBusy}
                          className="flex-1 items-center justify-center rounded-full bg-primary py-2 active:opacity-85 disabled:opacity-50"
                        >
                          {isBusy ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : (
                            <Text className="font-medium text-[13px] leading-4 text-on-primary">
                              Approve
                            </Text>
                          )}
                        </Pressable>
                      </View>
                    </View>
                    {idx < filteredItems.length - 1 && <HairlineDivider />}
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

