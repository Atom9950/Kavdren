import React, { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Tabs, useRouter } from "expo-router";
import {
  AlertCircle,
  FileText,
  Plus,
} from "lucide-react-native";
import {
  DockFinanceIcon,
  DockHomeIcon,
  DockSitesIcon,
  DockStockIcon,
} from "../../components/CardIcons";
import { useAuth } from "../../contexts/AuthContext";
import { HairlineDivider } from "../../components/HairlineDivider";

export default function TabLayout() {
  const router = useRouter();
  const { can } = useAuth();

  const canSeeSites = can("projects.view");
  const canSeeStock =
    can("inventory.view") ||
    can("material_requests.view") ||
    can("material_requests.create");
  const canSeeFinance =
    can("finance.orders_view") ||
    can("finance.invoices_view") ||
    can("finance.vendors_view");
  const canAddDailyLog = can("daily_logs.create");
  const canAddIssue = can("issues.create");
  const canQuickAdd = canAddDailyLog || canAddIssue;
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: "#09090B",
          tabBarInactiveTintColor: "#A1A1AA",
          tabBarStyle: {
            backgroundColor: "#FFFFFF",
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: "#E4E4E7",
            height: 68,
            paddingTop: 8,
            paddingBottom: 12,
            elevation: 0,
          },
          tabBarLabelStyle: {
            fontFamily: "PlusJakartaSans_500Medium",
            fontSize: 12,
            lineHeight: 14,
            marginTop: 2,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Home",
            tabBarIcon: ({ color, focused }) => (
              <DockHomeIcon size={20} color={color} focused={focused} />
            ),
          }}
        />
        <Tabs.Screen
          name="sites"
          options={{
            title: "Sites",
            href: canSeeSites ? undefined : null,
            tabBarIcon: ({ color, focused }) => (
              <DockSitesIcon size={20} color={color} focused={focused} />
            ),
          }}
        />
        <Tabs.Screen
          name="create-action"
          options={{
            title: "",
            tabBarLabel: () => null,
            tabBarButton: canQuickAdd
              ? () => (
                  <View className="flex-1 items-center justify-center">
                    <Pressable
                      onPress={() => setMenuOpen(true)}
                      accessibilityLabel="Quick add"
                      className="h-8 w-8 items-center justify-center rounded-full bg-primary active:opacity-85"
                    >
                      <Plus size={18} color="#FFFFFF" strokeWidth={1.5} />
                    </Pressable>
                  </View>
                )
              : () => null,
          }}
        />
        <Tabs.Screen
          name="stock"
          options={{
            title: "Stock",
            href: canSeeStock ? undefined : null,
            tabBarIcon: ({ color, focused }) => (
              <DockStockIcon size={20} color={color} focused={focused} />
            ),
          }}
        />
        <Tabs.Screen
          name="finance"
          options={{
            title: "Finance",
            href: canSeeFinance ? undefined : null,
            tabBarIcon: ({ color, focused }) => (
              <DockFinanceIcon size={20} color={color} focused={focused} />
            ),
          }}
        />
      </Tabs>

      {/* Dock "+" Dropdown Menu */}
      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuOpen(false)}
      >
        <Pressable
          onPress={() => setMenuOpen(false)}
          className="flex-1 justify-end bg-black/20 px-5 pb-24"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="w-60 self-center overflow-hidden rounded-2xl bg-surface"
            style={{
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: "#E4E4E7",
            }}
          >
            {canAddDailyLog && (
              <Pressable
                onPress={() => {
                  setMenuOpen(false);
                  router.push("/new-daily-log");
                }}
                className="flex-row items-center gap-3 px-4 py-3.5 active:bg-surface-tonal"
              >
                <FileText size={18} color="#09090B" strokeWidth={1.5} />
                <Text className="font-medium text-[15px] text-on-surface">
                  Add Daily Log
                </Text>
              </Pressable>
            )}

            {canAddDailyLog && canAddIssue && <HairlineDivider />}

            {canAddIssue && (
              <Pressable
                onPress={() => {
                  setMenuOpen(false);
                  router.push("/new-issue");
                }}
                className="flex-row items-center gap-3 px-4 py-3.5 active:bg-surface-tonal"
              >
                <AlertCircle size={18} color="#09090B" strokeWidth={1.5} />
                <Text className="font-medium text-[15px] text-on-surface">
                  Report Issue
                </Text>
              </Pressable>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
