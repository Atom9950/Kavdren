import React, { useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Plus, Search } from "lucide-react-native";
import { SiteCoreHeader } from "../../components/SiteCoreHeader";
import { HairlineDivider } from "../../components/HairlineDivider";

type StockTab = "all" | "low" | "requests";

interface StockItem {
  id: string;
  name: string;
  locationSku: string;
  quantityLabel: string;
  isLow?: boolean;
}

interface RequestItem {
  id: string;
  title: string;
  meta: string;
  quantityLabel: string;
}

const ALL_STOCK: StockItem[] = [
  {
    id: "s1",
    name: "OPC 53 Grade Cement",
    locationSku: "Central Store · SKU-104",
    quantityLabel: "420 bags",
  },
  {
    id: "s2",
    name: "TMT Rebar 16mm Fe-550D",
    locationSku: "North Yard · SKU-208",
    quantityLabel: "85 tons · Low",
    isLow: true,
  },
  {
    id: "s3",
    name: "River Sand (Washed)",
    locationSku: "Tower B Bay · SKU-119",
    quantityLabel: "64 m³",
  },
  {
    id: "s4",
    name: "AAC Blocks 200mm",
    locationSku: "Block A Store · SKU-312",
    quantityLabel: "140 pcs · Low",
    isLow: true,
  },
  {
    id: "s5",
    name: "20mm Crushed Aggregate",
    locationSku: "Central Store · SKU-125",
    quantityLabel: "112 tons",
  },
  {
    id: "s6",
    name: "8mm Steel Stirrups",
    locationSku: "North Block · SKU-214",
    quantityLabel: "18 bdl · Low",
    isLow: true,
  },
  {
    id: "s7",
    name: "Waterproofing Membrane",
    locationSku: "Tower B Bay · SKU-402",
    quantityLabel: "36 rolls",
  },
];

const REQUESTS: RequestItem[] = [
  {
    id: "r1",
    title: "Cement & Rebar — Tower B",
    meta: "MR-204 · Rahul · Pending",
    quantityLabel: "180 bags",
  },
  {
    id: "r2",
    title: "Steel Stirrups — North Block",
    meta: "MR-201 · Suresh · Pending",
    quantityLabel: "40 bdl",
  },
  {
    id: "r3",
    title: "AAC Blocks 200mm — Block A",
    meta: "MR-199 · Vikram · Approved",
    quantityLabel: "600 pcs",
  },
  {
    id: "r4",
    title: "Binding Wire — Tower B",
    meta: "MR-197 · Rahul · In Transit",
    quantityLabel: "25 coils",
  },
];

export default function StockScreen() {
  const [activeTab, setActiveTab] = useState<StockTab>("all");
  const [query, setQuery] = useState("");

  const filteredStock = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base =
      activeTab === "low" ? ALL_STOCK.filter((item) => item.isLow) : ALL_STOCK;
    if (!q) return base;
    return base.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.locationSku.toLowerCase().includes(q)
    );
  }, [activeTab, query]);

  const filteredRequests = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return REQUESTS;
    return REQUESTS.filter(
      (req) =>
        req.title.toLowerCase().includes(q) || req.meta.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-surface">
      <ScrollView
        className="flex-1 bg-surface"
        contentContainerClassName="px-5 pt-2 pb-8 gap-6"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Top Bar */}
        <SiteCoreHeader />

        {/* 1. Editorial Title + Add Action */}
        <View className="flex-row items-center justify-between">
          <Text className="font-semibold text-[28px] leading-[34px] tracking-[-0.03em] text-on-surface">
            Inventory
          </Text>
          <Pressable
            onPress={() =>
              Alert.alert("Add Material", "New material entry modal.")
            }
            accessibilityLabel="Add material"
            className="h-9 w-9 items-center justify-center rounded-full bg-surface-tonal active:bg-surface-tonal-hover"
          >
            <Plus size={16} color="#09090B" strokeWidth={1.5} />
          </Pressable>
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
                { id: "low", label: "Low (3)" },
                { id: "requests", label: "Requests (4)" },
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

          {activeTab === "requests" ? (
            <View>
              {filteredRequests.map((req, idx) => (
                <View key={req.id}>
                  <View className="flex-row items-center justify-between gap-3 py-3.5">
                    <View className="flex-1 gap-0.5">
                      <Text className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface">
                        {req.title}
                      </Text>
                      <Text
                        className="font-sans text-[13px] leading-[18px] text-on-surface-muted"
                        style={{ fontVariant: ["tabular-nums"] }}
                      >
                        {req.meta}
                      </Text>
                    </View>
                    <Text
                      className="font-medium text-[15px] leading-5 text-on-surface"
                      style={{ fontVariant: ["tabular-nums"] }}
                    >
                      {req.quantityLabel}
                    </Text>
                  </View>
                  {idx < filteredRequests.length - 1 && <HairlineDivider />}
                </View>
              ))}
            </View>
          ) : (
            <View>
              {filteredStock.map((item, idx) => (
                <View key={item.id}>
                  <View className="flex-row items-center justify-between gap-3 py-3.5">
                    <View className="flex-1 gap-0.5">
                      <Text className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface">
                        {item.name}
                      </Text>
                      <Text
                        className="font-sans text-[13px] leading-[18px] text-on-surface-muted"
                        style={{ fontVariant: ["tabular-nums"] }}
                      >
                        {item.locationSku}
                      </Text>
                    </View>

                    <View className="flex-row items-center gap-1.5">
                      {item.isLow && (
                        <View className="h-1.5 w-1.5 rounded-full bg-accent" />
                      )}
                      <Text
                        className="font-medium text-[15px] leading-5 text-on-surface"
                        style={{ fontVariant: ["tabular-nums"] }}
                      >
                        {item.quantityLabel}
                      </Text>
                    </View>
                  </View>
                  {idx < filteredStock.length - 1 && <HairlineDivider />}
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

