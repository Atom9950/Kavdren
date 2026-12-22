import React, { useCallback, useState } from "react";
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Calendar, Camera, Check, ChevronDown } from "lucide-react-native";
import { apiRequest } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";
import { clearSiteDraft, getSiteDraft, setSiteDraft } from "../lib/siteDraft";

interface ManagerOption {
  id: string;
  name: string;
  role: string;
  status: string;
}

const PROJECT_TYPES = [
  "Residential",
  "Commercial",
  "Infrastructure",
  "Renovation",
];

export default function SiteInfoScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const existing = getSiteDraft();

  const [allUsers, setAllUsers] = useState<ManagerOption[]>([]);
  const [managerId, setManagerId] = useState(
    existing?.managerId || user?.id || ""
  );
  const [storeManagerId, setStoreManagerId] = useState(
    existing?.storeManagerId || ""
  );
  const [managerMenuOpen, setManagerMenuOpen] = useState<
    "site" | "store" | null
  >(null);

  useFocusEffect(
    useCallback(() => {
      apiRequest<{ users: ManagerOption[] }>("/users")
        .then((res) => {
          setAllUsers(res.users.filter((u) => u.status === "active"));
        })
        .catch(() => {});
    }, [])
  );

  const siteManagers = allUsers.filter(
    (u) => u.role === "manager" || u.role === "admin"
  );
  const storeManagers = allUsers.filter(
    (u) => u.role === "site_store" || u.role === "manager" || u.role === "admin"
  );

  const [name, setName] = useState(existing?.name || "");
  const [code, setCode] = useState(existing?.code || "");
  const [phaseLabel, setPhaseLabel] = useState(existing?.phaseLabel || "");
  const [projectType, setProjectType] = useState(
    existing?.projectType || "Residential"
  );
  const [location, setLocation] = useState(existing?.location || "");
  const [sitePhone, setSitePhone] = useState(existing?.sitePhone || "");
  const [startDate, setStartDate] = useState(
    existing?.startDate || new Date().toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState(existing?.endDate || "");
  const [workersRecruited, setWorkersRecruited] = useState(
    existing?.workersRecruited || ""
  );
  const [workerBatchName, setWorkerBatchName] = useState(
    existing?.workerBatchName || ""
  );
  const [photos, setPhotos] = useState<string[]>(existing?.photoUrls || []);

  const handleAddPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Permission required",
        "Allow photo library access to attach site photos."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]?.uri) {
      setPhotos((prev) => [...prev, result.assets[0].uri]);
    }
  };

  const handleNext = () => {
    if (!name.trim() || !code.trim()) {
      Alert.alert("Missing fields", "Enter a site name and site code.");
      return;
    }

    setSiteDraft({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      phaseLabel: phaseLabel.trim(),
      projectType,
      location: location.trim(),
      sitePhone: sitePhone.trim(),
      startDate: startDate.trim(),
      endDate: endDate.trim(),
      workersRecruited: workersRecruited.trim(),
      workerBatchName: workerBatchName.trim(),
      managerId: managerId || user?.id || "",
      storeManagerId,
      photoUrls: photos,
    });

    router.push("/new-site-client");
  };

  return (
    <SafeAreaView className="flex-1 bg-surface">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View className="flex-1 justify-between">
          {/* 1. Modal Top Bar */}
          <View
            className="flex-row items-center justify-between bg-surface px-5 pt-3 pb-3"
            style={{
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: "#E4E4E7",
            }}
          >
            <Pressable
              onPress={() => {
                clearSiteDraft();
                router.back();
              }}
              className="w-20 active:opacity-70"
            >
              <Text className="font-medium text-[15px] text-on-surface-muted">
                Cancel
              </Text>
            </Pressable>
            <Text className="font-semibold text-[15px] tracking-[-0.02em] text-on-surface">
              Site Info
            </Text>
            <Text className="w-20 text-right font-medium text-[12px] text-on-surface-muted">
              1 of 2
            </Text>
          </View>

          {/* 2. Editable Tonal Input Form */}
          <ScrollView
            className="flex-1"
            contentContainerClassName="px-5 pt-5 pb-6 gap-4"
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Site Name */}
            <View className="gap-1">
              <Text className="font-medium text-[13px] text-on-surface">
                Site Name
              </Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="e.g. Tower B — Phase 2"
                placeholderTextColor="#71717A"
                className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] text-on-surface-tonal"
              />
            </View>

            {/* Site Code + Current Phase */}
            <View className="flex-row gap-3">
              <View className="flex-1 gap-1">
                <Text className="font-medium text-[13px] text-on-surface">
                  Site Code
                </Text>
                <TextInput
                  value={code}
                  onChangeText={setCode}
                  placeholder="PRJ-105"
                  placeholderTextColor="#71717A"
                  autoCapitalize="characters"
                  className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] text-on-surface-tonal"
                  style={{ fontVariant: ["tabular-nums"] }}
                />
              </View>

              <View className="flex-1 gap-1">
                <Text className="font-medium text-[13px] text-on-surface">
                  Current Phase
                </Text>
                <TextInput
                  value={phaseLabel}
                  onChangeText={setPhaseLabel}
                  placeholder="e.g. Excavation"
                  placeholderTextColor="#71717A"
                  className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] text-on-surface-tonal"
                />
              </View>
            </View>

            {/* Project Type */}
            <View className="gap-2">
              <Text className="font-medium text-[13px] text-on-surface">
                Project Type
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerClassName="gap-2"
              >
                {PROJECT_TYPES.map((type) => {
                  const active = projectType === type;
                  return (
                    <Pressable
                      key={type}
                      onPress={() => setProjectType(type)}
                      className={`rounded-full px-4 py-2 ${
                        active ? "bg-primary" : "bg-surface-tonal"
                      }`}
                    >
                      <Text
                        className={`font-medium text-[13px] ${
                          active ? "text-on-primary" : "text-on-surface-tonal"
                        }`}
                      >
                        {type}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {/* Location + Site Contact */}
            <View className="flex-row gap-3">
              <View className="flex-1 gap-1">
                <Text className="font-medium text-[13px] text-on-surface">
                  Location
                </Text>
                <TextInput
                  value={location}
                  onChangeText={setLocation}
                  placeholder="City or area"
                  placeholderTextColor="#71717A"
                  className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] text-on-surface-tonal"
                />
              </View>

              <View className="flex-1 gap-1">
                <Text className="font-medium text-[13px] text-on-surface">
                  Site Contact
                </Text>
                <TextInput
                  value={sitePhone}
                  onChangeText={setSitePhone}
                  placeholder="+91 98..."
                  placeholderTextColor="#71717A"
                  keyboardType="phone-pad"
                  className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] text-on-surface-tonal"
                  style={{ fontVariant: ["tabular-nums"] }}
                />
              </View>
            </View>

            {/* Start Date + Est. Deadline */}
            <View className="flex-row gap-3">
              <View className="flex-1 gap-1">
                <Text className="font-medium text-[13px] text-on-surface">
                  Start Date
                </Text>
                <View className="flex-row items-center rounded-2xl bg-surface-tonal pr-3.5">
                  <TextInput
                    value={startDate}
                    onChangeText={setStartDate}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor="#71717A"
                    className="flex-1 pl-4 pr-2 py-3.5 font-medium text-[15px] text-on-surface-tonal"
                    style={{ fontVariant: ["tabular-nums"] }}
                  />
                  <Calendar size={16} color="#09090B" strokeWidth={1.5} />
                </View>
              </View>

              <View className="flex-1 gap-1">
                <Text className="font-medium text-[13px] text-on-surface">
                  Est. Deadline
                </Text>
                <View className="flex-row items-center rounded-2xl bg-surface-tonal pr-3.5">
                  <TextInput
                    value={endDate}
                    onChangeText={setEndDate}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor="#71717A"
                    className="flex-1 pl-4 pr-2 py-3.5 font-medium text-[15px] text-on-surface-tonal"
                    style={{ fontVariant: ["tabular-nums"] }}
                  />
                  <Calendar size={16} color="#09090B" strokeWidth={1.5} />
                </View>
              </View>
            </View>

            {/* Workers + Batch */}
            <View className="flex-row gap-3">
              <View className="w-32 gap-1">
                <Text className="font-medium text-[13px] text-on-surface">
                  Workers
                </Text>
                <TextInput
                  value={workersRecruited}
                  onChangeText={setWorkersRecruited}
                  placeholder="0"
                  placeholderTextColor="#71717A"
                  keyboardType="numeric"
                  className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] text-on-surface-tonal"
                  style={{ fontVariant: ["tabular-nums"] }}
                />
              </View>

              <View className="flex-1 gap-1">
                <Text className="font-medium text-[13px] text-on-surface">
                  Worker Batch
                </Text>
                <TextInput
                  value={workerBatchName}
                  onChangeText={setWorkerBatchName}
                  placeholder="Batch A — Civil"
                  placeholderTextColor="#71717A"
                  className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] text-on-surface-tonal"
                />
              </View>
            </View>

            {/* Site Manager & Store Manager Select Dropdowns */}
            <View className="flex-row gap-3">
              <View className="flex-1 gap-1">
                <Text className="font-medium text-[13px] text-on-surface">
                  Site Manager
                </Text>
                <Pressable
                  onPress={() => {
                    if (siteManagers.length > 0) setManagerMenuOpen("site");
                  }}
                  className="flex-row items-center justify-between rounded-2xl bg-surface-tonal px-4 py-3.5 active:bg-surface-tonal-hover"
                >
                  <Text
                    numberOfLines={1}
                    className="flex-1 font-medium text-[15px] text-on-surface-tonal"
                  >
                    {siteManagers.find((m) => m.id === managerId)?.name ||
                      user?.name ||
                      "Select"}
                  </Text>
                  <ChevronDown size={16} color="#09090B" strokeWidth={1.5} />
                </Pressable>
              </View>

              <View className="flex-1 gap-1">
                <Text className="font-medium text-[13px] text-on-surface">
                  Store Manager
                </Text>
                <Pressable
                  onPress={() => {
                    if (storeManagers.length > 0) setManagerMenuOpen("store");
                  }}
                  className="flex-row items-center justify-between rounded-2xl bg-surface-tonal px-4 py-3.5 active:bg-surface-tonal-hover"
                >
                  <Text
                    numberOfLines={1}
                    className="flex-1 font-medium text-[15px] text-on-surface-tonal"
                  >
                    {storeManagers.find((m) => m.id === storeManagerId)?.name ||
                      "Optional"}
                  </Text>
                  <ChevronDown size={16} color="#09090B" strokeWidth={1.5} />
                </Pressable>
              </View>
            </View>

            {/* Site Photos Upload */}
            <View className="gap-2">
              <Text className="font-medium text-[13px] text-on-surface">
                Site Photos
              </Text>
              {photos.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerClassName="gap-2 pb-1"
                >
                  {photos.map((uri, idx) => (
                    <View
                      key={`${uri}-${idx}`}
                      className="h-20 w-24 overflow-hidden rounded-xl bg-surface-tonal"
                    >
                      <Image
                        source={{ uri }}
                        className="h-full w-full"
                        resizeMode="cover"
                      />
                    </View>
                  ))}
                </ScrollView>
              )}
              <Pressable
                onPress={handleAddPhoto}
                className="w-full flex-row items-center justify-center gap-2 rounded-2xl bg-surface-tonal px-4 py-4 active:bg-surface-tonal-hover"
              >
                <Camera size={20} color="#09090B" strokeWidth={1.5} />
                <Text className="font-medium text-[13px] text-on-surface-tonal">
                  {photos.length > 0
                    ? `Add more photos (${photos.length})`
                    : "Add site photos"}
                </Text>
              </Pressable>
            </View>
          </ScrollView>

          {/* 3. Fixed Bottom CTA */}
          <View
            className="bg-surface px-5 pt-3 pb-6"
            style={{
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: "#E4E4E7",
            }}
          >
            <Pressable
              onPress={handleNext}
              className="w-full items-center justify-center rounded-full bg-primary py-3.5 active:opacity-85"
            >
              <Text className="font-medium text-[15px] text-on-primary">
                Next
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Site / Store Manager Select Modal */}
      <Modal
        visible={managerMenuOpen !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setManagerMenuOpen(null)}
      >
        <Pressable
          onPress={() => setManagerMenuOpen(null)}
          className="flex-1 justify-end bg-black/20 px-5 pb-10"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="max-h-80 overflow-hidden rounded-2xl bg-surface"
            style={{
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: "#E4E4E7",
            }}
          >
            <View
              className="px-4 py-3"
              style={{
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: "#E4E4E7",
              }}
            >
              <Text className="font-semibold text-[14px] text-on-surface">
                {managerMenuOpen === "store"
                  ? "Select Store Manager"
                  : "Select Site Manager"}
              </Text>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {(managerMenuOpen === "store" ? storeManagers : siteManagers).map(
                (mgr, idx, list) => {
                  const selectedId =
                    managerMenuOpen === "store" ? storeManagerId : managerId;
                  const isSelected = selectedId === mgr.id;
                  const roleLabel =
                    mgr.role === "manager"
                      ? "Site Manager"
                      : mgr.role === "site_store"
                      ? "Store Manager"
                      : "Admin";
                  return (
                    <View key={mgr.id}>
                      <Pressable
                        onPress={() => {
                          if (managerMenuOpen === "store") {
                            setStoreManagerId(mgr.id);
                          } else {
                            setManagerId(mgr.id);
                          }
                          setManagerMenuOpen(null);
                        }}
                        className="flex-row items-center justify-between px-4 py-3.5 active:bg-surface-tonal"
                      >
                        <View className="gap-0.5">
                          <Text className="font-medium text-[15px] text-on-surface">
                            {mgr.name}
                          </Text>
                          <Text className="font-sans text-[12px] text-on-surface-muted">
                            {roleLabel}
                          </Text>
                        </View>
                        {isSelected && (
                          <Check size={16} color="#09090B" strokeWidth={1.75} />
                        )}
                      </Pressable>
                      {idx < list.length - 1 && (
                        <View
                          style={{
                            height: StyleSheet.hairlineWidth,
                            backgroundColor: "#E4E4E7",
                          }}
                        />
                      )}
                    </View>
                  );
                }
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
