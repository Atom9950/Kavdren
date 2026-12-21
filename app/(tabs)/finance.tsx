import React, { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Plus } from "lucide-react-native";
import { SiteCoreHeader } from "../../components/SiteCoreHeader";
import { HairlineDivider } from "../../components/HairlineDivider";

type FinanceTab = "approvals" | "orders" | "invoices";

interface ApprovalPO {
  id: string;
  title: string;
  meta: string;
}

const INITIAL_APPROVALS: ApprovalPO[] = [
  {
    id: "po-891",
    title: "PO #891 · UltraTech Suppliers",
    meta: "$14,200 · Accounts · 1h ago",
  },
  {
    id: "po-889",
    title: "PO #889 · Jindal Steel Works",
    meta: "$28,450 · North Yard · 4h ago",
  },
];

const RECENT_LEDGER = [
  {
    id: "inv-402",
    title: "INV-402 · Apex Concrete",
    meta: "Paid · Dec 19",
    amount: "$9,800",
  },
  {
    id: "inv-398",
    title: "INV-398 · Metro Scaffolding",
    meta: "Paid · Dec 17",
    amount: "$3,400",
  },
];

const ORDERS = [
  {
    id: "o1",
    title: "PO #891 · UltraTech Suppliers",
    meta: "Pending Approval · Dec 21",
    amount: "$14,200",
    pending: true,
  },
  {
    id: "o2",
    title: "PO #889 · Jindal Steel Works",
    meta: "Pending Approval · Dec 21",
    amount: "$28,450",
    pending: true,
  },
  {
    id: "o3",
    title: "PO #884 · Bharat Aggregates",
    meta: "Delivered · Dec 18",
    amount: "$6,120",
    pending: false,
  },
];

export default function FinanceScreen() {
  const [activeTab, setActiveTab] = useState<FinanceTab>("approvals");
  const [approvals, setApprovals] = useState<ApprovalPO[]>(INITIAL_APPROVALS);

  const handleReview = (item: ApprovalPO) => {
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
        contentContainerClassName="px-5 pt-2 pb-8 gap-6"
        showsVerticalScrollIndicator={false}
      >
        <SiteCoreHeader />

        {/* Editorial Title + Add Action */}
        <View className="flex-row items-center justify-between">
          <Text className="font-semibold text-[28px] leading-[34px] tracking-[-0.03em] text-on-surface">
            Finance
          </Text>
          <Pressable
            onPress={() =>
              Alert.alert("New Purchase Order", "Create PO modal.")
            }
            accessibilityLabel="New purchase order"
            className="h-9 w-9 items-center justify-center rounded-full bg-surface-tonal active:bg-surface-tonal-hover"
          >
            <Plus size={16} color="#09090B" strokeWidth={1.5} />
          </Pressable>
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
                { id: "approvals", label: `Approvals (${approvals.length})` },
                { id: "orders", label: "Orders" },
                { id: "invoices", label: "Invoices" },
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

          {activeTab === "approvals" && (
            <View>
              {approvals.length === 0 ? (
                <Text className="py-4 font-sans text-[13px] text-on-surface-muted">
                  All purchase orders reviewed.
                </Text>
              ) : (
                approvals.map((item) => (
                  <View key={item.id}>
                    <View className="flex-row items-center justify-between gap-3 py-4">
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
                    <HairlineDivider />
                  </View>
                ))
              )}

              {/* Recent Settled Ledger */}
              <View className="pt-6 gap-1">
                <Text className="font-semibold text-[15px] leading-5 tracking-[-0.02em] text-on-surface">
                  Recent Ledger
                </Text>
                <View>
                  {RECENT_LEDGER.map((item, idx) => (
                    <View key={item.id}>
                      <View className="flex-row items-center justify-between gap-3 py-3.5">
                        <View className="flex-1 gap-0.5">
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
                        <Text
                          className="font-medium text-[15px] leading-5 text-on-surface"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {item.amount}
                        </Text>
                      </View>
                      {idx < RECENT_LEDGER.length - 1 && <HairlineDivider />}
                    </View>
                  ))}
                </View>
              </View>
            </View>
          )}

          {activeTab === "orders" && (
            <View>
              {ORDERS.map((order, idx) => (
                <View key={order.id}>
                  <View className="flex-row items-center justify-between gap-3 py-4">
                    <View className="flex-1 gap-0.5">
                      <Text className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface">
                        {order.title}
                      </Text>
                      <Text
                        className="font-sans text-[13px] leading-[18px] text-on-surface-muted"
                        style={{ fontVariant: ["tabular-nums"] }}
                      >
                        {order.meta}
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-1.5">
                      {order.pending && (
                        <View className="h-1.5 w-1.5 rounded-full bg-accent" />
                      )}
                      <Text
                        className="font-medium text-[15px] leading-5 text-on-surface"
                        style={{ fontVariant: ["tabular-nums"] }}
                      >
                        {order.amount}
                      </Text>
                    </View>
                  </View>
                  {idx < ORDERS.length - 1 && <HairlineDivider />}
                </View>
              ))}
            </View>
          )}

          {activeTab === "invoices" && (
            <View>
              {RECENT_LEDGER.map((inv, idx) => (
                <View key={inv.id}>
                  <View className="flex-row items-center justify-between gap-3 py-4">
                    <View className="flex-1 gap-0.5">
                      <Text className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface">
                        {inv.title}
                      </Text>
                      <Text
                        className="font-sans text-[13px] leading-[18px] text-on-surface-muted"
                        style={{ fontVariant: ["tabular-nums"] }}
                      >
                        {inv.meta}
                      </Text>
                    </View>
                    <Text
                      className="font-medium text-[15px] leading-5 text-on-surface"
                      style={{ fontVariant: ["tabular-nums"] }}
                    >
                      {inv.amount}
                    </Text>
                  </View>
                  {idx < RECENT_LEDGER.length - 1 && <HairlineDivider />}
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
