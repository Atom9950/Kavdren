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
import {
  Briefcase,
  Building2,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  Hash,
  Layers,
  MapPin,
  Package,
  Phone,
  User,
  Users,
} from "lucide-react-native";
import { apiRequest } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";
import { clearSiteDraft, getSiteDraft, setSiteDraft } from "../lib/siteDraft";
import { CalendarModal, formatDisplayDate } from "../components/CalendarModal";

interface ManagerOption {
  id: string;
  name: string;
  role: { id: string; slug: string; name: string } | null;
  status: string;
}

const PROJECT_TYPES = [
  "Residential",
  "Commercial",
  "Infrastructure",
  "Renovation",
];

type SheetKind = "project_type" | "site_manager" | "store_manager" | null;

export default function SiteInfoScreen() {
  const router = useRouter();
  const { user, isAdmin, fieldAccess } = useAuth();
  const canSchedule = fieldAccess("projects", "schedule") !== "hidden";
  const canClient = fieldAccess("projects", "client") !== "hidden";
  const canBudget = fieldAccess("projects", "budget") !== "hidden";
  const skipClientStep = !canClient && !canBudget;
  const [submittingDirect, setSubmittingDirect] = useState(false);
  const existing = getSiteDraft();

  const [allUsers, setAllUsers] = useState<ManagerOption[]>([]);
  const [managerId, setManagerId] = useState(existing?.managerId || "");
  const [storeManagerId, setStoreManagerId] = useState(
    existing?.storeManagerId || ""
  );
  const [activeSheet, setActiveSheet] = useState<SheetKind>(null);
  const [calendarTarget, setCalendarTarget] = useState<"start" | "end" | null>(
    null
  );
  const [nameFocused, setNameFocused] = useState(false);
  const [triedSubmit, setTriedSubmit] = useState(false);

  useFocusEffect(
    useCallback(() => {
      apiRequest<{ users: ManagerOption[] }>("/users")
        .then((res) => {
          setAllUsers(res.users.filter((u) => u.status === "active"));
        })
        .catch(() => {});
    }, [])
  );

  const siteManagers = allUsers.filter((u) => u.role !== null);
  const storeManagers = allUsers.filter((u) => u.role !== null);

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
    if (photos.length >= 6) {
      Alert.alert("Limit reached", "You can attach up to 6 site photos.");
      return;
    }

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
      quality: 0.7,
      base64: true,
    });

    const asset = result.assets?.[0];
    if (!result.canceled && asset?.uri) {
      const imageSource = asset.base64
        ? `data:${asset.mimeType || "image/jpeg"};base64,${asset.base64}`
        : asset.uri;
      setPhotos((prev) => [...prev, imageSource].slice(0, 6));
    }
  };

  const handleNext = async () => {
    setTriedSubmit(true);
    if (!name.trim() || !code.trim()) {
      Alert.alert("Missing fields", "Enter a site name and site code.");
      return;
    }
    if (canSchedule && startDate && endDate && endDate < startDate) {
      Alert.alert(
        "Invalid deadline",
        "Deadline cannot be earlier than the start date."
      );
      return;
    }

    if (skipClientStep) {
      setSubmittingDirect(true);
      try {
        const { uploadImagesToCloudinary } = await import("../lib/cloudinary");
        const uploadedPhotoUrls = await uploadImagesToCloudinary(photos);
        await apiRequest("/projects", {
          method: "POST",
          body: JSON.stringify({
            name: name.trim(),
            code: code.trim().toUpperCase(),
            phaseLabel: phaseLabel.trim() || undefined,
            projectType,
            location: location.trim() || undefined,
            sitePhone: sitePhone.trim() || undefined,
            startDate: canSchedule ? startDate.trim() || undefined : undefined,
            endDate: canSchedule ? endDate.trim() || undefined : undefined,
            workersRecruited: Number(workersRecruited) || 0,
            workerBatchName: workerBatchName.trim() || undefined,
            managerId: isAdmin ? managerId || user?.id || "" : user?.id || "",
            storeManagerId: isAdmin ? storeManagerId || undefined : undefined,
            photoUrls: uploadedPhotoUrls,
          }),
        });
        clearSiteDraft();
        router.replace("/(tabs)/sites");
      } catch (err) {
        Alert.alert(
          "Failed to create site",
          err instanceof Error ? err.message : "Could not save site"
        );
      } finally {
        setSubmittingDirect(false);
      }
      return;
    }

    setSiteDraft({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      phaseLabel: phaseLabel.trim(),
      projectType,
      location: location.trim(),
      sitePhone: sitePhone.trim(),
      startDate: canSchedule ? startDate.trim() : "",
      endDate: canSchedule ? endDate.trim() : "",
      workersRecruited: workersRecruited.trim(),
      workerBatchName: workerBatchName.trim(),
      managerId: isAdmin ? managerId || user?.id || "" : user?.id || "",
      storeManagerId: isAdmin ? storeManagerId : "",
      photoUrls: photos,
    });

    router.push("/new-site-client");
  };

  const selectedSiteManagerName =
    siteManagers.find((m) => m.id === managerId)?.name || "Select";
  const selectedStoreManagerName =
    storeManagers.find((m) => m.id === storeManagerId)?.name || "Select";

  return (
    <SafeAreaView className="flex-1 bg-surface">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View className="flex-1 justify-between">
          {/* Header + Thin Progress Bar */}
          <View className="bg-surface">
            <View className="flex-row items-center justify-between px-5 pt-3 pb-3">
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

              <Text
                className="w-20 text-right font-medium text-[13px] text-on-surface-muted"
                style={{ fontVariant: ["tabular-nums"] }}
              >
                1 of 2
              </Text>
            </View>

            {/* Thin Progress Bar */}
            <View className="h-0.5 w-full bg-divider">
              <View className="h-full w-1/2 bg-primary" />
            </View>
          </View>

          <ScrollView
            className="flex-1"
            contentContainerClassName="px-5 pt-5 pb-8 gap-6"
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* 1. Wide "Add site photos" Area */}
            <View className="gap-2.5">
              <Pressable
                onPress={handleAddPhoto}
                className="w-full items-center justify-center gap-1 rounded-2xl px-4 py-6 active:bg-surface-tonal"
                style={{
                  borderWidth: StyleSheet.hairlineWidth,
                  borderColor: "#E4E4E7",
                }}
              >
                <Camera size={24} color="#09090B" strokeWidth={1.5} />
                <Text className="font-medium text-[13px] text-on-surface">
                  {photos.length > 0
                    ? `Add more site photos (${photos.length}/6)`
                    : "Add site photos"}
                </Text>
                <Text className="font-medium text-[12px] text-on-surface-muted">
                  Optional · Up to 6 photos
                </Text>
              </Pressable>

              {photos.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerClassName="gap-2"
                >
                  {photos.map((uri, idx) => (
                    <Pressable
                      key={`${uri}-${idx}`}
                      onPress={() =>
                        setPhotos((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="h-16 w-20 overflow-hidden rounded-xl bg-surface-tonal"
                    >
                      <Image
                        source={{ uri }}
                        className="h-full w-full"
                        resizeMode="cover"
                      />
                    </Pressable>
                  ))}
                </ScrollView>
              )}
            </View>

            {/* 2. Large Borderless "Site name" Input */}
            <View
              className="pb-2.5 gap-1"
              style={{
                borderBottomWidth: nameFocused ? 2 : StyleSheet.hairlineWidth,
                borderBottomColor: nameFocused ? "#09090B" : "#E4E4E7",
              }}
            >
              <Text className="font-medium text-[12px] uppercase tracking-wider text-on-surface-muted">
                Site name
              </Text>
              <TextInput
                value={name}
                onChangeText={setName}
                onFocus={() => setNameFocused(true)}
                onBlur={() => setNameFocused(false)}
                placeholder="Tower B — Phase 2"
                placeholderTextColor="#A1A1AA"
                className="p-0 font-semibold text-[28px] leading-[34px] tracking-[-0.03em] text-on-surface"
              />
              {triedSubmit && !name.trim() && (
                <Text className="font-medium text-[12px] text-on-surface">
                  Required — enter a site name
                </Text>
              )}
            </View>

            {/* 3. Basics Section */}
            <View>
              <Text className="pb-2 font-medium text-[12px] uppercase tracking-wider text-on-surface-muted">
                Basics
              </Text>

              {/* Site code */}
              <View
                className="py-3.5 gap-1"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View className="flex-row items-center justify-between gap-3">
                  <View className="flex-row items-center gap-3">
                    <Hash size={16} color="#71717A" strokeWidth={1.5} />
                    <Text className="font-medium text-[15px] text-on-surface">
                      Site code
                    </Text>
                  </View>
                  <TextInput
                    value={code}
                    onChangeText={setCode}
                    placeholder="PRJ-105"
                    placeholderTextColor="#71717A"
                    autoCapitalize="characters"
                    className="flex-1 p-0 text-right font-medium text-[15px] text-on-surface"
                    style={{ fontVariant: ["tabular-nums"] }}
                  />
                </View>
                {triedSubmit && !code.trim() && (
                  <Text className="pl-7 font-medium text-[12px] text-on-surface">
                    Required — enter a site code
                  </Text>
                )}
              </View>

              {/* Current phase */}
              <View
                className="flex-row items-center justify-between gap-3 py-3.5"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View className="flex-row items-center gap-3">
                  <Layers size={16} color="#71717A" strokeWidth={1.5} />
                  <Text className="font-medium text-[15px] text-on-surface">
                    Current phase
                  </Text>
                </View>
                <TextInput
                  value={phaseLabel}
                  onChangeText={setPhaseLabel}
                  placeholder="e.g. Excavation"
                  placeholderTextColor="#71717A"
                  className="flex-1 p-0 text-right font-medium text-[15px] text-on-surface"
                />
              </View>

              {/* Project type */}
              <Pressable
                onPress={() => setActiveSheet("project_type")}
                className="flex-row items-center justify-between gap-3 py-3.5 active:bg-surface-tonal"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View className="flex-row items-center gap-3">
                  <Building2 size={16} color="#71717A" strokeWidth={1.5} />
                  <Text className="font-medium text-[15px] text-on-surface">
                    Project type
                  </Text>
                </View>
                <View className="flex-row items-center gap-1">
                  <Text className="font-medium text-[15px] text-on-surface">
                    {projectType}
                  </Text>
                  <ChevronRight size={16} color="#71717A" strokeWidth={1.5} />
                </View>
              </Pressable>

              {/* Location */}
              <View
                className="flex-row items-center justify-between gap-3 py-3.5"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View className="flex-row items-center gap-3">
                  <MapPin size={16} color="#71717A" strokeWidth={1.5} />
                  <Text className="font-medium text-[15px] text-on-surface">
                    Location
                  </Text>
                </View>
                <TextInput
                  value={location}
                  onChangeText={setLocation}
                  placeholder="City or area"
                  placeholderTextColor="#71717A"
                  className="flex-1 p-0 text-right font-medium text-[15px] text-on-surface"
                />
              </View>

              {/* Site contact */}
              <View
                className="flex-row items-center justify-between gap-3 py-3.5"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View className="flex-row items-center gap-3">
                  <Phone size={16} color="#71717A" strokeWidth={1.5} />
                  <Text className="font-medium text-[15px] text-on-surface">
                    Site contact
                  </Text>
                </View>
                <TextInput
                  value={sitePhone}
                  onChangeText={setSitePhone}
                  placeholder="+91 98201 44120"
                  placeholderTextColor="#71717A"
                  keyboardType="phone-pad"
                  className="flex-1 p-0 text-right font-medium text-[15px] text-on-surface"
                  style={{ fontVariant: ["tabular-nums"] }}
                />
              </View>
            </View>

            {/* 4. Schedule Section */}
            {canSchedule && (
            <View>
              <Text className="pb-2 font-medium text-[12px] uppercase tracking-wider text-on-surface-muted">
                Schedule
              </Text>

              {/* Start date */}
              <Pressable
                onPress={() => setCalendarTarget("start")}
                className="flex-row items-center justify-between gap-3 py-3.5 active:bg-surface-tonal"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View className="flex-row items-center gap-3">
                  <Calendar size={16} color="#71717A" strokeWidth={1.5} />
                  <Text className="font-medium text-[15px] text-on-surface">
                    Start date
                  </Text>
                </View>
                <View className="flex-row items-center gap-1">
                  <Text
                    className={`font-medium text-[15px] ${
                      startDate ? "text-on-surface" : "text-on-surface-muted"
                    }`}
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {formatDisplayDate(startDate) || "Select"}
                  </Text>
                  <ChevronRight size={16} color="#71717A" strokeWidth={1.5} />
                </View>
              </Pressable>

              {/* Deadline */}
              <Pressable
                onPress={() => setCalendarTarget("end")}
                className="flex-row items-center justify-between gap-3 py-3.5 active:bg-surface-tonal"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View className="flex-row items-center gap-3">
                  <Calendar size={16} color="#71717A" strokeWidth={1.5} />
                  <Text className="font-medium text-[15px] text-on-surface">
                    Deadline
                  </Text>
                </View>
                <View className="flex-row items-center gap-1">
                  <Text
                    className={`font-medium text-[15px] ${
                      endDate ? "text-on-surface" : "text-on-surface-muted"
                    }`}
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {formatDisplayDate(endDate) || "Select"}
                  </Text>
                  <ChevronRight size={16} color="#71717A" strokeWidth={1.5} />
                </View>
              </Pressable>
            </View>
            )}

            {/* 5. Team Section */}
            <View>
              <Text className="pb-2 font-medium text-[12px] uppercase tracking-wider text-on-surface-muted">
                Team
              </Text>

              {isAdmin && (
              <>
              {/* Site manager */}
              <Pressable
                onPress={() => {
                  if (siteManagers.length === 0) {
                    Alert.alert(
                      "No Site Managers",
                      "Invite and activate a Site Manager in Team & Access first."
                    );
                    return;
                  }
                  setActiveSheet("site_manager");
                }}
                className="flex-row items-center justify-between gap-3 py-3.5 active:bg-surface-tonal"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View className="flex-row items-center gap-3">
                  <User size={16} color="#71717A" strokeWidth={1.5} />
                  <Text className="font-medium text-[15px] text-on-surface">
                    Site manager
                  </Text>
                </View>
                <View className="flex-row items-center gap-1 max-w-[55%]">
                  <Text
                    numberOfLines={1}
                    className={`font-medium text-[15px] ${
                      siteManagers.some((m) => m.id === managerId)
                        ? "text-on-surface"
                        : "text-on-surface-muted"
                    }`}
                  >
                    {selectedSiteManagerName}
                  </Text>
                  <ChevronRight size={16} color="#71717A" strokeWidth={1.5} />
                </View>
              </Pressable>

              {/* Store manager (optional) */}
              <Pressable
                onPress={() => {
                  if (storeManagers.length === 0) {
                    Alert.alert(
                      "No Store Managers",
                      "Invite and activate a Store Manager in Team & Access first."
                    );
                    return;
                  }
                  setActiveSheet("store_manager");
                }}
                className="flex-row items-center justify-between gap-3 py-3.5 active:bg-surface-tonal"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View className="flex-row items-center gap-2">
                  <Package size={16} color="#71717A" strokeWidth={1.5} />
                  <Text className="font-medium text-[15px] text-on-surface">
                    Store manager
                  </Text>
                  <Text className="font-medium text-[12px] text-on-surface-muted">
                    (optional)
                  </Text>
                </View>
                <View className="flex-row items-center gap-1 max-w-[45%]">
                  <Text
                    numberOfLines={1}
                    className={`font-medium text-[15px] ${
                      storeManagerId
                        ? "text-on-surface"
                        : "text-on-surface-muted"
                    }`}
                  >
                    {selectedStoreManagerName}
                  </Text>
                  <ChevronRight size={16} color="#71717A" strokeWidth={1.5} />
                </View>
              </Pressable>
              </>
              )}

              {/* Workers */}
              <View
                className="flex-row items-center justify-between gap-3 py-3.5"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View className="flex-row items-center gap-3">
                  <Users size={16} color="#71717A" strokeWidth={1.5} />
                  <Text className="font-medium text-[15px] text-on-surface">
                    Workers
                  </Text>
                </View>
                <TextInput
                  value={workersRecruited}
                  onChangeText={setWorkersRecruited}
                  placeholder="0"
                  placeholderTextColor="#71717A"
                  keyboardType="numeric"
                  className="flex-1 p-0 text-right font-medium text-[15px] text-on-surface"
                  style={{ fontVariant: ["tabular-nums"] }}
                />
              </View>

              {/* Worker batch */}
              <View
                className="flex-row items-center justify-between gap-3 py-3.5"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View className="flex-row items-center gap-3">
                  <Briefcase size={16} color="#71717A" strokeWidth={1.5} />
                  <Text className="font-medium text-[15px] text-on-surface">
                    Worker batch
                  </Text>
                </View>
                <TextInput
                  value={workerBatchName}
                  onChangeText={setWorkerBatchName}
                  placeholder="Batch A — Civil"
                  placeholderTextColor="#71717A"
                  className="flex-1 p-0 text-right font-medium text-[15px] text-on-surface"
                />
              </View>
            </View>
          </ScrollView>

          {/* Fixed Black "Next" Button */}
          <View
            className="bg-surface px-5 pt-3 pb-6"
            style={{
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: "#E4E4E7",
            }}
          >
            <Pressable
              onPress={handleNext}
              disabled={submittingDirect}
              className="w-full items-center justify-center rounded-full bg-primary py-3.5 active:opacity-85"
            >
              <Text className="font-medium text-[15px] text-on-primary">
                {submittingDirect
                  ? "Creating..."
                  : skipClientStep
                  ? "Create Site"
                  : "Next"}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Choice Bottom Sheet */}
      <Modal
        visible={activeSheet !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setActiveSheet(null)}
      >
        <Pressable
          onPress={() => setActiveSheet(null)}
          className="flex-1 justify-end bg-black/40"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="max-h-96 rounded-t-2xl bg-surface p-5 gap-3"
          >
            <View
              className="flex-row items-center justify-between pb-2.5"
              style={{
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: "#E4E4E7",
              }}
            >
              <Text className="font-semibold text-[15px] tracking-[-0.02em] text-on-surface">
                {activeSheet === "project_type"
                  ? "Project type"
                  : activeSheet === "store_manager"
                  ? "Store manager"
                  : "Site manager"}
              </Text>
              <Pressable onPress={() => setActiveSheet(null)}>
                <Text className="font-medium text-[13px] text-on-surface-muted">
                  Done
                </Text>
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {activeSheet === "project_type" &&
                PROJECT_TYPES.map((type, idx) => {
                  const isSelected = projectType === type;
                  return (
                    <Pressable
                      key={type}
                      onPress={() => {
                        setProjectType(type);
                        setActiveSheet(null);
                      }}
                      className="flex-row items-center justify-between py-3.5 active:bg-surface-tonal"
                      style={
                        idx < PROJECT_TYPES.length - 1
                          ? {
                              borderBottomWidth: StyleSheet.hairlineWidth,
                              borderBottomColor: "#E4E4E7",
                            }
                          : undefined
                      }
                    >
                      <Text className="font-medium text-[15px] text-on-surface">
                        {type}
                      </Text>
                      {isSelected && (
                        <Check size={16} color="#09090B" strokeWidth={1.75} />
                      )}
                    </Pressable>
                  );
                })}

              {activeSheet === "store_manager" && (
                <Pressable
                  onPress={() => {
                    setStoreManagerId("");
                    setActiveSheet(null);
                  }}
                  className="flex-row items-center justify-between py-3.5 active:bg-surface-tonal"
                  style={{
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: "#E4E4E7",
                  }}
                >
                  <Text className="font-medium text-[15px] text-on-surface-muted">
                    None
                  </Text>
                  {!storeManagerId && (
                    <Check size={16} color="#09090B" strokeWidth={1.75} />
                  )}
                </Pressable>
              )}

              {(activeSheet === "site_manager" ||
                activeSheet === "store_manager") &&
                (activeSheet === "store_manager"
                  ? storeManagers
                  : siteManagers
                ).map((mgr, idx, list) => {
                  const selectedId =
                    activeSheet === "store_manager" ? storeManagerId : managerId;
                  const isSelected = selectedId === mgr.id;
                  const roleLabel = mgr.role?.name ?? "Member";
                  return (
                    <Pressable
                      key={mgr.id}
                      onPress={() => {
                        if (activeSheet === "store_manager") {
                          setStoreManagerId(mgr.id);
                        } else {
                          setManagerId(mgr.id);
                        }
                        setActiveSheet(null);
                      }}
                      className="flex-row items-center justify-between py-3.5 active:bg-surface-tonal"
                      style={
                        idx < list.length - 1
                          ? {
                              borderBottomWidth: StyleSheet.hairlineWidth,
                              borderBottomColor: "#E4E4E7",
                            }
                          : undefined
                      }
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
                  );
                })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <CalendarModal
        visible={calendarTarget !== null}
        title={calendarTarget === "end" ? "Deadline" : "Start date"}
        value={calendarTarget === "end" ? endDate : startDate}
        minDate={calendarTarget === "end" ? startDate : undefined}
        allowClear={calendarTarget === "end"}
        onSelect={(dateStr) => {
          if (calendarTarget === "end") {
            setEndDate(dateStr);
          } else {
            setStartDate(dateStr);
            if (endDate && dateStr && endDate < dateStr) {
              setEndDate("");
            }
          }
        }}
        onClose={() => setCalendarTarget(null)}
      />
    </SafeAreaView>
  );
}
