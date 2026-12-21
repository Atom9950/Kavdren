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

type SiteTab = "active" | "completed";

interface SiteItem {
  id: string;
  name: string;
  meta: string;
  statusLabel: string;
  needsInspection?: boolean;
}

const ACTIVE_SITES: SiteItem[] = [
  {
    id: "s1",
    name: "Tower B — Phase 2",
    meta: "Arjun · 24 workers · Slab 4",
    statusLabel: "On Track",
  },
  {
    id: "s2",
    name: "North Block — Structure",
    meta: "Suresh · 18 workers · Formwork",
    statusLabel: "Inspection",
    needsInspection: true,
  },
  {
    id: "s3",
    name: "Block A — Finishing",
    meta: "Vikram · 16 workers · MEP",
    statusLabel: "On Track",
  },
];

const COMPLETED_SITES: SiteItem[] = [
  {
    id: "c1",
    name: "Tower A — Core & Shell",
    meta: "Rahul · Handover Nov 28",
    statusLabel: "Signed Off",
  },
  {
    id: "c2",
    name: "Central Store — Annex",
    meta: "Arjun · Handover Oct 14",
    statusLabel: "Signed Off",
  },
];

export default function SitesScreen() {
  const [activeTab, setActiveTab] = useState<SiteTab>("active");
  const [query, setQuery] = useState("");

  const filteredSites = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = activeTab === "active" ? ACTIVE_SITES : COMPLETED_SITES;
    if (!q) return list;
    return list.filter(
      (site) =>
        site.name.toLowerCase().includes(q) ||
        site.meta.toLowerCase().includes(q)
    );
  }, [activeTab, query]);

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-surface">
      <ScrollView
        className="flex-1 bg-surface"
        contentContainerClassName="px-5 pt-2 pb-8 gap-6"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <SiteCoreHeader />

        {/* Editorial Title + Add Action */}
        <View className="flex-row items-center justify-between">
          <Text className="font-semibold text-[28px] leading-[34px] tracking-[-0.03em] text-on-surface">
            Sites
          </Text>
          <Pressable
            onPress={() => Alert.alert("Add Site", "New site creation modal.")}
            accessibilityLabel="Add site"
            className="h-9 w-9 items-center justify-center rounded-full bg-surface-tonal active:bg-surface-tonal-hover"
          >
            <Plus size={16} color="#09090B" strokeWidth={1.5} />
          </Pressable>
        </View>

        {/* Tonal Pill Search Bar */}
        <View className="flex-row items-center gap-2 rounded-full bg-surface-tonal px-4 py-2.5">
          <Search size={16} color="#71717A" strokeWidth={1.5} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search sites or blocks..."
            placeholderTextColor="#71717A"
            className="flex-1 p-0 font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface-tonal"
          />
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
                { id: "active", label: `Active (${ACTIVE_SITES.length})` },
                {
                  id: "completed",
                  label: `Completed (${COMPLETED_SITES.length})`,
                },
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

          <View>
            {filteredSites.map((site, idx) => (
              <View key={site.id}>
                <View className="flex-row items-center justify-between gap-3 py-4">
                  <View className="flex-1 gap-0.5">
                    <Text className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface">
                      {site.name}
                    </Text>
                    <Text
                      className="font-sans text-[13px] leading-[18px] text-on-surface-muted"
                      style={{ fontVariant: ["tabular-nums"] }}
                    >
                      {site.meta}
                    </Text>
                  </View>

                  <View className="flex-row items-center gap-1.5">
                    {site.needsInspection && (
                      <View className="h-1.5 w-1.5 rounded-full bg-accent" />
                    )}
                    <Text
                      className={`font-sans text-[13px] leading-[18px] ${
                        site.needsInspection
                          ? "text-on-surface"
                          : "text-on-surface-muted"
                      }`}
                    >
                      {site.statusLabel}
                    </Text>
                  </View>
                </View>
                {idx < filteredSites.length - 1 && <HairlineDivider />}
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
