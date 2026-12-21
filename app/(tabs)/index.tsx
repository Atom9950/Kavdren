import React, { useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { CheckCircle2, FileText, Package, Plus } from "lucide-react-native";
import { SiteCoreHeader } from "../../components/SiteCoreHeader";
import { HairlineDivider } from "../../components/HairlineDivider";

interface ApprovalItem {
  id: string;
  title: string;
  meta: string;
}

const INITIAL_APPROVALS: ApprovalItem[] = [
  {
    id: "mr-204",
    title: "Cement & Rebar — Tower B",
    meta: "MR-204 · Rahul · 12m ago",
  },
  {
    id: "po-891",
    title: "PO #891 · UltraTech Suppliers",
    meta: "$14,200 · Accounts · 1h ago",
  },
  {
    id: "mr-201",
    title: "Steel Stirrups — North Block",
    meta: "MR-201 · Suresh · 3h ago",
  },
];

const RECENT_ACTIVITY = [
  {
    id: "act-1",
    icon: "log" as const,
    title: "Daily Log submitted · Tower B",
    meta: "24 workers · 10:42 AM",
  },
  {
    id: "act-2",
    icon: "stock" as const,
    title: "420 bags received · Central Store",
    meta: "GRN-092 · 09:15 AM",
  },
  {
    id: "act-3",
    icon: "resolved" as const,
    title: "Safety railing issue resolved · Block A",
    meta: "Yesterday",
  },
];

export default function HomeScreen() {
  const router = useRouter();
  const [approvals, setApprovals] = useState<ApprovalItem[]>(INITIAL_APPROVALS);

  const handleReview = (item: ApprovalItem) => {
    Alert.alert(item.title, item.meta, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Approve",
        onPress: () =>
          setApprovals((prev) => prev.filter((entry) => entry.id !== item.id)),
      },
    ]);
  };

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-surface">
      <ScrollView
        className="flex-1 bg-surface"
        contentContainerClassName="px-5 pt-2 pb-8 gap-7"
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Top Bar */}
        <SiteCoreHeader
          onPressNotifications={() =>
            Alert.alert("Notifications", "All site alerts are up to date.")
          }
          onPressProfile={() =>
            Alert.alert("Arjun Kumar", "Project Manager · SiteCore")
          }
        />

        {/* 2. Clean Editorial Header */}
        <View className="gap-1">
          <Text className="font-sans text-[13px] leading-[18px] tracking-[0.06em] uppercase text-on-surface-muted">
            MONDAY, DEC 21
          </Text>
          <Text className="font-semibold text-[28px] leading-[34px] tracking-[-0.03em] text-on-surface">
            Good morning, Arjun
          </Text>
        </View>

        {/* 3. Quick Actions Row */}
        <View className="flex-row gap-2">
          <Pressable
            onPress={() => router.push("/new-daily-log")}
            className="flex-1 flex-row items-center justify-center gap-1 rounded-full bg-surface-tonal px-3 py-2.5 active:bg-surface-tonal-hover"
          >
            <Plus size={16} color="#09090B" strokeWidth={1.5} />
            <Text className="font-medium text-[13px] leading-4 tracking-[-0.01em] text-on-surface-tonal">
              Daily Log
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push("/(tabs)/stock")}
            className="flex-1 flex-row items-center justify-center gap-1 rounded-full bg-surface-tonal px-3 py-2.5 active:bg-surface-tonal-hover"
          >
            <Plus size={16} color="#09090B" strokeWidth={1.5} />
            <Text className="font-medium text-[13px] leading-4 tracking-[-0.01em] text-on-surface-tonal">
              Material
            </Text>
          </Pressable>

          <Pressable
            onPress={() =>
              Alert.alert("Report Issue", "Issue reporting modal coming next.")
            }
            className="flex-1 flex-row items-center justify-center gap-1 rounded-full bg-surface-tonal px-3 py-2.5 active:bg-surface-tonal-hover"
          >
            <Plus size={16} color="#09090B" strokeWidth={1.5} />
            <Text className="font-medium text-[13px] leading-4 tracking-[-0.01em] text-on-surface-tonal">
              Issue
            </Text>
          </Pressable>
        </View>

        {/* 4. Needs Your Approval Section */}
        <View className="gap-2">
          <View className="flex-row items-center justify-between">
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

          <View>
            {approvals.length === 0 ? (
              <Text className="py-4 font-sans text-[13px] text-on-surface-muted">
                All caught up. No pending approvals.
              </Text>
            ) : (
              approvals.map((item, idx) => (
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
                  {idx < approvals.length - 1 && <HairlineDivider />}
                </View>
              ))
            )}
          </View>
        </View>

        {/* 5. Recent Site Activity Section */}
        <View className="gap-2">
          <Text className="font-semibold text-[15px] leading-5 tracking-[-0.02em] text-on-surface">
            Recent Site Activity
          </Text>

          <View>
            {RECENT_ACTIVITY.map((act, idx) => (
              <View key={act.id}>
                <View className="flex-row items-start gap-3 py-3.5">
                  <View className="mt-0.5">
                    {act.icon === "log" && (
                      <FileText size={16} color="#71717A" strokeWidth={1.5} />
                    )}
                    {act.icon === "stock" && (
                      <Package size={16} color="#71717A" strokeWidth={1.5} />
                    )}
                    {act.icon === "resolved" && (
                      <CheckCircle2
                        size={16}
                        color="#71717A"
                        strokeWidth={1.5}
                      />
                    )}
                  </View>
                  <View className="flex-1 gap-0.5">
                    <Text className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface">
                      {act.title}
                    </Text>
                    <Text
                      className="font-sans text-[13px] leading-[18px] text-on-surface-muted"
                      style={{ fontVariant: ["tabular-nums"] }}
                    >
                      {act.meta}
                    </Text>
                  </View>
                </View>
                {idx < RECENT_ACTIVITY.length - 1 && <HairlineDivider />}
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

