import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Plus } from "lucide-react-native";
import { SiteCoreHeader } from "../../components/SiteCoreHeader";
import { HairlineDivider } from "../../components/HairlineDivider";
import { useAuth } from "../../contexts/AuthContext";
import { apiRequest } from "../../lib/api";

type FinanceTab = "approvals" | "orders" | "invoices";

interface PurchaseOrder {
  id: string;
  code: string;
  totalAmount: string;
  status: "pending" | "approved" | "rejected" | "delivered";
  vendor: { id: string; name: string };
  project: { id: string; name: string; code: string };
}

interface Invoice {
  id: string;
  invoiceNumber: string;
  partyName: string;
  total: string;
  status: "draft" | "sent" | "paid";
  project: { id: string; name: string; code: string };
}

function formatMoney(val: string): string {
  const num = Number(val);
  if (Number.isNaN(num)) return `$${val}`;
  return `$${num.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export default function FinanceScreen() {
  const { can } = useAuth();
  const canViewOrders = can("finance.orders_view");
  const canViewInvoices = can("finance.invoices_view");
  const canApprove = can("finance.orders_approve");
  const canMarkPaid = can("finance.invoices_pay");

  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<FinanceTab>(
    canApprove ? "approvals" : "orders"
  );

  const loadFinance = useCallback(async () => {
    try {
      const [ordersRes, invoicesRes] = await Promise.all([
        canViewOrders
          ? apiRequest<{ orders: PurchaseOrder[] }>("/finance/orders")
          : Promise.resolve({ orders: [] }),
        canViewInvoices
          ? apiRequest<{ invoices: Invoice[] }>("/finance/invoices")
          : Promise.resolve({ invoices: [] }),
      ]);
      setOrders(ordersRes.orders);
      setInvoices(invoicesRes.invoices);
    } catch (err) {
      Alert.alert(
        "Failed to load finance",
        err instanceof Error ? err.message : "Could not fetch finance data"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [canViewOrders, canViewInvoices]);

  useFocusEffect(
    useCallback(() => {
      loadFinance();
    }, [loadFinance])
  );

  const pendingOrders = useMemo(
    () => orders.filter((o) => o.status === "pending"),
    [orders]
  );

  const paidInvoices = useMemo(
    () => invoices.filter((i) => i.status === "paid"),
    [invoices]
  );

  const handleOrderAction = async (
    order: PurchaseOrder,
    action: "approve" | "reject" | "deliver"
  ) => {
    try {
      await apiRequest(`/finance/orders/${order.id}/${action}`, {
        method: "POST",
      });
      await loadFinance();
    } catch (err) {
      Alert.alert(
        "Action failed",
        err instanceof Error ? err.message : `Could not ${action} order`
      );
    }
  };

  const handleReview = (order: PurchaseOrder) => {
    Alert.alert(
      `${order.code} · ${order.vendor.name}`,
      `${formatMoney(order.totalAmount)} · ${order.project.name}`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reject",
          style: "destructive",
          onPress: () => handleOrderAction(order, "reject"),
        },
        {
          text: "Approve",
          onPress: () => handleOrderAction(order, "approve"),
        },
      ]
    );
  };

  const handleOrderPress = (order: PurchaseOrder) => {
    if (order.status === "approved") {
      Alert.alert(order.code, "Mark this purchase order as delivered?", [
        { text: "Cancel", style: "cancel" },
        {
          text: "Mark Delivered",
          onPress: () => handleOrderAction(order, "deliver"),
        },
      ]);
    } else if (order.status === "pending" && canApprove) {
      handleReview(order);
    }
  };

  const handleInvoicePress = (inv: Invoice) => {
    if (!canMarkPaid || inv.status === "paid") return;
    Alert.alert(
      `${inv.invoiceNumber} · ${inv.partyName}`,
      `Mark ${formatMoney(inv.total)} as paid?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Mark Paid",
          onPress: async () => {
            try {
              await apiRequest(`/finance/invoices/${inv.id}/paid`, {
                method: "POST",
              });
              await loadFinance();
            } catch (err) {
              Alert.alert(
                "Update failed",
                err instanceof Error ? err.message : "Could not mark paid"
              );
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-surface">
      <ScrollView
        className="flex-1 bg-surface"
        contentContainerClassName="px-5 pt-2 pb-8 gap-6"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadFinance();
            }}
          />
        }
      >
        <SiteCoreHeader />

        {/* Editorial Title + Add Action */}
        <View className="flex-row items-center justify-between">
          <Text className="font-semibold text-[28px] leading-[34px] tracking-[-0.03em] text-on-surface">
            Finance
          </Text>
          <Pressable
            onPress={() =>
              Alert.alert(
                "New PO / Invoice",
                "Use /api/finance/orders or /api/finance/invoices to create records."
              )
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
                ...(canApprove
                  ? [
                      {
                        id: "approvals" as const,
                        label: `Approvals (${pendingOrders.length})`,
                      },
                    ]
                  : []),
                { id: "orders" as const, label: "Orders" },
                { id: "invoices" as const, label: "Invoices" },
              ]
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
          ) : (
            <>
              {activeTab === "approvals" && (
                <View>
                  {pendingOrders.length === 0 ? (
                    <Text className="py-4 font-sans text-[13px] text-on-surface-muted">
                      All purchase orders reviewed.
                    </Text>
                  ) : (
                    pendingOrders.map((item) => (
                      <View key={item.id}>
                        <View className="flex-row items-center justify-between gap-3 py-4">
                          <View className="flex-1 gap-0.5">
                            <Text
                              numberOfLines={1}
                              className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface"
                            >
                              {item.code} · {item.vendor.name}
                            </Text>
                            <Text
                              numberOfLines={1}
                              className="font-sans text-[13px] leading-[18px] text-on-surface-muted"
                              style={{ fontVariant: ["tabular-nums"] }}
                            >
                              {formatMoney(item.totalAmount)} · {item.project.name}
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
                  <View className="gap-1 pt-6">
                    <Text className="font-semibold text-[15px] leading-5 tracking-[-0.02em] text-on-surface">
                      Recent Ledger
                    </Text>
                    {paidInvoices.length === 0 ? (
                      <Text className="py-3 font-sans text-[13px] text-on-surface-muted">
                        No settled invoices yet.
                      </Text>
                    ) : (
                      <View>
                        {paidInvoices.map((item, idx) => (
                          <View key={item.id}>
                            <View className="flex-row items-center justify-between gap-3 py-3.5">
                              <View className="flex-1 gap-0.5">
                                <Text className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface">
                                  {item.invoiceNumber} · {item.partyName}
                                </Text>
                                <Text
                                  className="font-sans text-[13px] leading-[18px] text-on-surface-muted"
                                  style={{ fontVariant: ["tabular-nums"] }}
                                >
                                  Paid · {item.project.code}
                                </Text>
                              </View>
                              <Text
                                className="font-medium text-[15px] leading-5 text-on-surface"
                                style={{ fontVariant: ["tabular-nums"] }}
                              >
                                {formatMoney(item.total)}
                              </Text>
                            </View>
                            {idx < paidInvoices.length - 1 && <HairlineDivider />}
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                </View>
              )}

              {activeTab === "orders" && (
                <View>
                  {orders.length === 0 ? (
                    <Text className="py-6 font-sans text-[13px] text-on-surface-muted">
                      No purchase orders yet.
                    </Text>
                  ) : (
                    orders.map((order, idx) => (
                      <View key={order.id}>
                        <Pressable
                          onPress={() => handleOrderPress(order)}
                          className="flex-row items-center justify-between gap-3 py-4 active:opacity-75"
                        >
                          <View className="flex-1 gap-0.5">
                            <Text className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface">
                              {order.code} · {order.vendor.name}
                            </Text>
                            <Text
                              className="font-sans text-[13px] leading-[18px] text-on-surface-muted capitalize"
                              style={{ fontVariant: ["tabular-nums"] }}
                            >
                              {order.status} · {order.project.code}
                            </Text>
                          </View>
                          <View className="flex-row items-center gap-1.5">
                            {order.status === "pending" && (
                              <View className="h-1.5 w-1.5 rounded-full bg-accent" />
                            )}
                            <Text
                              className="font-medium text-[15px] leading-5 text-on-surface"
                              style={{ fontVariant: ["tabular-nums"] }}
                            >
                              {formatMoney(order.totalAmount)}
                            </Text>
                          </View>
                        </Pressable>
                        {idx < orders.length - 1 && <HairlineDivider />}
                      </View>
                    ))
                  )}
                </View>
              )}

              {activeTab === "invoices" && (
                <View>
                  {invoices.length === 0 ? (
                    <Text className="py-6 font-sans text-[13px] text-on-surface-muted">
                      No invoices yet.
                    </Text>
                  ) : (
                    invoices.map((inv, idx) => (
                      <View key={inv.id}>
                        <Pressable
                          onPress={() => handleInvoicePress(inv)}
                          className="flex-row items-center justify-between gap-3 py-4 active:opacity-75"
                        >
                          <View className="flex-1 gap-0.5">
                            <Text className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface">
                              {inv.invoiceNumber} · {inv.partyName}
                            </Text>
                            <Text
                              className="font-sans text-[13px] leading-[18px] text-on-surface-muted capitalize"
                              style={{ fontVariant: ["tabular-nums"] }}
                            >
                              {inv.status} · {inv.project.code}
                            </Text>
                          </View>
                          <Text
                            className="font-medium text-[15px] leading-5 text-on-surface"
                            style={{ fontVariant: ["tabular-nums"] }}
                          >
                            {formatMoney(inv.total)}
                          </Text>
                        </Pressable>
                        {idx < invoices.length - 1 && <HairlineDivider />}
                      </View>
                    ))
                  )}
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
