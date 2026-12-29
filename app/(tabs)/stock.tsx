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
import { Plus, Search } from "lucide-react-native";
import { SiteCoreHeader } from "../../components/SiteCoreHeader";
import { HairlineDivider } from "../../components/HairlineDivider";
import { useAuth } from "../../contexts/AuthContext";
import { apiRequest } from "../../lib/api";

type StockTab = "all" | "low" | "requests";

interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  location: string;
  unit: string;
  quantity: number;
  minThreshold: number;
}

interface MaterialRequest {
  id: string;
  code: string;
  status: "pending" | "approved" | "rejected" | "issued";
  project: { id: string; name: string; code: string };
  requestedBy: { id: string; name: string };
  items: { id: string; quantity: number; inventoryItem: InventoryItem }[];
}

export default function StockScreen() {
  const router = useRouter();
  const { can } = useAuth();
  const canEditStock =
    can("inventory.create") ||
    can("inventory.edit") ||
    can("inventory.central_edit");
  const canApprove = can("material_requests.approve");

  const [items, setItems] = useState<InventoryItem[]>([]);
  const [requests, setRequests] = useState<MaterialRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<StockTab>("all");
  const [query, setQuery] = useState("");

  const loadData = useCallback(async () => {
    try {
      const [stockRes, reqRes] = await Promise.all([
        apiRequest<{ items: InventoryItem[] }>("/inventory"),
        apiRequest<{ requests: MaterialRequest[] }>("/inventory/requests"),
      ]);
      setItems(stockRes.items);
      setRequests(reqRes.requests);
    } catch (err) {
      Alert.alert(
        "Failed to load stock",
        err instanceof Error ? err.message : "Could not fetch inventory"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const lowItems = useMemo(
    () => items.filter((item) => item.quantity <= item.minThreshold),
    [items]
  );

  const filteredStock = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = activeTab === "low" ? lowItems : items;
    if (!q) return base;
    return base.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q)
    );
  }, [activeTab, items, lowItems, query]);

  const filteredRequests = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return requests;
    return requests.filter(
      (req) =>
        req.code.toLowerCase().includes(q) ||
        req.project.name.toLowerCase().includes(q) ||
        req.requestedBy.name.toLowerCase().includes(q)
    );
  }, [requests, query]);

  const handleAddStock = async (item: InventoryItem, amount: number) => {
    try {
      await apiRequest(`/inventory/${item.id}/add-stock`, {
        method: "POST",
        body: JSON.stringify({ quantity: amount }),
      });
      await loadData();
    } catch (err) {
      Alert.alert(
        "Update failed",
        err instanceof Error ? err.message : "Could not add stock"
      );
    }
  };

  const handleStockPress = (item: InventoryItem) => {
    if (!canEditStock) return;
    Alert.alert(
      item.name,
      `Current: ${item.quantity} ${item.unit} · ${item.location}`,
      [
        { text: "Cancel", style: "cancel" },
        { text: `+10 ${item.unit}`, onPress: () => handleAddStock(item, 10) },
        { text: `+50 ${item.unit}`, onPress: () => handleAddStock(item, 50) },
        { text: `+100 ${item.unit}`, onPress: () => handleAddStock(item, 100) },
      ]
    );
  };

  const handleRequestAction = async (
    req: MaterialRequest,
    action: "approve" | "reject"
  ) => {
    try {
      await apiRequest(`/inventory/requests/${req.id}/${action}`, {
        method: "POST",
      });
      await loadData();
    } catch (err) {
      Alert.alert(
        "Action failed",
        err instanceof Error ? err.message : `Could not ${action} request`
      );
    }
  };

  const handleRequestPress = (req: MaterialRequest) => {
    if (!canApprove || req.status !== "pending") return;
    Alert.alert(req.code, `${req.project.name} · ${req.requestedBy.name}`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Reject",
        style: "destructive",
        onPress: () => handleRequestAction(req, "reject"),
      },
      {
        text: "Approve",
        onPress: () => handleRequestAction(req, "approve"),
      },
    ]);
  };

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-surface">
      <ScrollView
        className="flex-1 bg-surface"
        contentContainerClassName="px-5 pt-2 pb-8 gap-6"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadData();
            }}
          />
        }
      >
        {/* Top Bar */}
        <SiteCoreHeader />

        {/* 1. Editorial Title + Add Action */}
        <View className="flex-row items-center justify-between">
          <Text className="font-semibold text-[28px] leading-[34px] tracking-[-0.03em] text-on-surface">
            Inventory
          </Text>
          {canEditStock && (
            <Pressable
              onPress={() => router.push("/new-material")}
              accessibilityLabel="Add material"
              className="h-9 w-9 items-center justify-center rounded-full bg-surface-tonal active:bg-surface-tonal-hover"
            >
              <Plus size={16} color="#09090B" strokeWidth={1.5} />
            </Pressable>
          )}
        </View>

        {/* 2. Tonal Pill Search Bar */}
        <View className="flex-row items-center gap-2 rounded-full bg-surface-tonal px-4 py-2.5">
          <Search size={16} color="#71717A" strokeWidth={1.5} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search materials or SKU..."
            placeholderTextColor="#71717A"
            className="flex-1 p-0 font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface-tonal"
          />
        </View>

        {/* 3. Segmented Text Tabs & 4. Clean Hairline List */}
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
                { id: "all", label: "All Stock" },
                { id: "low", label: `Low (${lowItems.length})` },
                { id: "requests", label: `Requests (${requests.length})` },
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
          ) : activeTab === "requests" ? (
            filteredRequests.length === 0 ? (
              <Text className="py-6 font-sans text-[13px] text-on-surface-muted">
                No material requests yet.
              </Text>
            ) : (
              <View>
                {filteredRequests.map((req, idx) => {
                  const firstItem = req.items[0];
                  const qtyLabel = firstItem
                    ? `${firstItem.quantity} ${firstItem.inventoryItem.unit}`
                    : `${req.items.length} items`;

                  return (
                    <View key={req.id}>
                      <Pressable
                        onPress={() => handleRequestPress(req)}
                        className="flex-row items-center justify-between gap-3 py-3.5 active:opacity-75"
                      >
                        <View className="flex-1 gap-0.5">
                          <Text className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface">
                            {req.project.name}
                          </Text>
                          <Text
                            className="font-sans text-[13px] leading-[18px] text-on-surface-muted capitalize"
                            style={{ fontVariant: ["tabular-nums"] }}
                          >
                            {req.code} · {req.requestedBy.name} · {req.status}
                          </Text>
                        </View>
                        <Text
                          className="font-medium text-[15px] leading-5 text-on-surface"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {qtyLabel}
                        </Text>
                      </Pressable>
                      {idx < filteredRequests.length - 1 && <HairlineDivider />}
                    </View>
                  );
                })}
              </View>
            )
          ) : filteredStock.length === 0 ? (
            <Text className="py-6 font-sans text-[13px] text-on-surface-muted">
              {items.length === 0
                ? "No materials yet. Tap + to add stock."
                : "No materials match this filter."}
            </Text>
          ) : (
            <View>
              {filteredStock.map((item, idx) => {
                const isLow = item.quantity <= item.minThreshold;
                return (
                  <View key={item.id}>
                    <Pressable
                      onPress={() => handleStockPress(item)}
                      className="flex-row items-center justify-between gap-3 py-3.5 active:opacity-75"
                    >
                      <View className="flex-1 gap-0.5">
                        <Text className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface">
                          {item.name}
                        </Text>
                        <Text
                          className="font-sans text-[13px] leading-[18px] text-on-surface-muted"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {item.location} · {item.sku}
                        </Text>
                      </View>

                      <View className="flex-row items-center gap-1.5">
                        {isLow && (
                          <View className="h-1.5 w-1.5 rounded-full bg-accent" />
                        )}
                        <Text
                          className="font-medium text-[15px] leading-5 text-on-surface"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {item.quantity} {item.unit}
                          {isLow ? " · Low" : ""}
                        </Text>
                      </View>
                    </Pressable>
                    {idx < filteredStock.length - 1 && <HairlineDivider />}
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
