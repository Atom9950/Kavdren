import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { ChevronDown } from "lucide-react-native";
import { apiRequest } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";

interface SiteOption {
  id: string;
  code: string;
  name: string;
}

export default function NewMaterialScreen() {
  const router = useRouter();
  const { can } = useAuth();
  const canEditCentral = can("inventory.central_edit");

  const [sites, setSites] = useState<SiteOption[]>([]);
  const [selectedSiteIdx, setSelectedSiteIdx] = useState(0); // -1 = Central Store
  const [useCentralStore, setUseCentralStore] = useState(canEditCentral);

  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [location, setLocation] = useState("Central Store");
  const [unit, setUnit] = useState("bags");
  const [quantity, setQuantity] = useState("0");
  const [minThreshold, setMinThreshold] = useState("20");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiRequest<{ projects: SiteOption[] }>("/projects")
      .then((res) => {
        setSites(res.projects);
        if (!canEditCentral && res.projects.length > 0) {
          setUseCentralStore(false);
          setLocation(res.projects[0].name);
        }
      })
      .catch(() => {});
  }, [canEditCentral]);

  const cycleSite = () => {
    if (sites.length === 0) return;
    if (canEditCentral && !useCentralStore && selectedSiteIdx === sites.length - 1) {
      setUseCentralStore(true);
      setLocation("Central Store");
      return;
    }
    const nextIdx = useCentralStore ? 0 : (selectedSiteIdx + 1) % sites.length;
    setUseCentralStore(false);
    setSelectedSiteIdx(nextIdx);
    setLocation(sites[nextIdx].name);
  };

  const handleCreate = async () => {
    if (!sku.trim() || !name.trim() || !unit.trim()) {
      Alert.alert("Missing fields", "Enter SKU, material name, and unit.");
      return;
    }

    const selectedSite = useCentralStore ? null : sites[selectedSiteIdx];
    if (!canEditCentral && !selectedSite) {
      Alert.alert(
        "No assigned site",
        "You must be assigned to a site before adding materials."
      );
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest("/inventory", {
        method: "POST",
        body: JSON.stringify({
          sku: sku.trim().toUpperCase(),
          name: name.trim(),
          location: location.trim() || "Central Store",
          unit: unit.trim(),
          quantity: Number(quantity) || 0,
          minThreshold: Number(minThreshold) || 0,
          projectId: selectedSite ? selectedSite.id : undefined,
        }),
      });
      router.back();
    } catch (err) {
      Alert.alert(
        "Failed to add material",
        err instanceof Error ? err.message : "Could not create item"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const siteLabel = useCentralStore
    ? "Central Store"
    : sites[selectedSiteIdx]
    ? `${sites[selectedSiteIdx].name} (${sites[selectedSiteIdx].code})`
    : "No assigned sites";

  return (
    <SafeAreaView className="flex-1 bg-surface">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View className="flex-1 justify-between px-5 pt-2 pb-6">
          <ScrollView
            className="flex-1"
            contentContainerClassName="gap-5 pb-6"
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View className="flex-row items-center justify-between py-2">
              <Pressable
                onPress={() => router.back()}
                className="w-16 active:opacity-70"
              >
                <Text className="font-medium text-[15px] text-on-surface-muted">
                  Cancel
                </Text>
              </Pressable>
              <Text className="font-semibold text-[15px] text-on-surface">
                Add Material
              </Text>
              <View className="w-16" />
            </View>

            <View className="gap-3">
              <View className="gap-1">
                <Text className="font-sans text-[13px] text-on-surface-muted">
                  Assigned Store / Site
                </Text>
                <Pressable
                  onPress={cycleSite}
                  className="flex-row items-center justify-between rounded-2xl bg-surface-tonal px-4 py-3.5 active:bg-surface-tonal-hover"
                >
                  <Text className="font-medium text-[15px] text-on-surface-tonal">
                    {siteLabel}
                  </Text>
                  <ChevronDown size={16} color="#71717A" strokeWidth={1.5} />
                </Pressable>
              </View>

              <View className="gap-1">
                <Text className="font-sans text-[13px] text-on-surface-muted">
                  SKU
                </Text>
                <TextInput
                  value={sku}
                  onChangeText={setSku}
                  placeholder="SKU-104"
                  placeholderTextColor="#71717A"
                  autoCapitalize="characters"
                  className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] text-on-surface-tonal"
                />
              </View>

              <View className="gap-1">
                <Text className="font-sans text-[13px] text-on-surface-muted">
                  Material Name
                </Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="OPC 53 Grade Cement"
                  placeholderTextColor="#71717A"
                  className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] text-on-surface-tonal"
                />
              </View>

              <View className="gap-1">
                <Text className="font-sans text-[13px] text-on-surface-muted">
                  Store / Location Label
                </Text>
                <TextInput
                  value={location}
                  onChangeText={setLocation}
                  placeholder="Central Store"
                  placeholderTextColor="#71717A"
                  className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] text-on-surface-tonal"
                />
              </View>

              <View className="flex-row gap-3">
                <View className="flex-1 gap-1">
                  <Text className="font-sans text-[13px] text-on-surface-muted">
                    Unit
                  </Text>
                  <TextInput
                    value={unit}
                    onChangeText={setUnit}
                    placeholder="bags"
                    placeholderTextColor="#71717A"
                    className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] text-on-surface-tonal"
                  />
                </View>

                <View className="flex-1 gap-1">
                  <Text className="font-sans text-[13px] text-on-surface-muted">
                    Initial Qty
                  </Text>
                  <TextInput
                    value={quantity}
                    onChangeText={setQuantity}
                    keyboardType="numeric"
                    className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] text-on-surface-tonal"
                  />
                </View>

                <View className="flex-1 gap-1">
                  <Text className="font-sans text-[13px] text-on-surface-muted">
                    Low Alert
                  </Text>
                  <TextInput
                    value={minThreshold}
                    onChangeText={setMinThreshold}
                    keyboardType="numeric"
                    className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] text-on-surface-tonal"
                  />
                </View>
              </View>
            </View>
          </ScrollView>

          <Pressable
            onPress={handleCreate}
            disabled={submitting}
            className="w-full items-center justify-center rounded-full bg-primary py-3.5 active:opacity-85 disabled:opacity-60"
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text className="font-medium text-[15px] text-on-primary">
                Save Material
              </Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
