import React from "react";
import { StyleSheet } from "react-native";
import { Tabs } from "expo-router";
import { Home, Building2, Package, CreditCard } from "lucide-react-native";

export default function TabLayout() {
  return (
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
          fontFamily: "Inter_500Medium",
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
          tabBarIcon: ({ color }) => (
            <Home size={20} color={color} strokeWidth={1.5} />
          ),
        }}
      />
      <Tabs.Screen
        name="sites"
        options={{
          title: "Sites",
          tabBarIcon: ({ color }) => (
            <Building2 size={20} color={color} strokeWidth={1.5} />
          ),
        }}
      />
      <Tabs.Screen
        name="stock"
        options={{
          title: "Stock",
          tabBarIcon: ({ color }) => (
            <Package size={20} color={color} strokeWidth={1.5} />
          ),
        }}
      />
      <Tabs.Screen
        name="finance"
        options={{
          title: "Finance",
          tabBarIcon: ({ color }) => (
            <CreditCard size={20} color={color} strokeWidth={1.5} />
          ),
        }}
      />
    </Tabs>
  );
}

