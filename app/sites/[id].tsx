import React, { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  Linking,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  PanResponder,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import {
  AlertCircle,
  Briefcase,
  Building2,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  Hash,
  Image as ImageIcon,
  Layers,
  Lock,
  Mail,
  MapPin,
  Package,
  PauseCircle,
  Phone,
  Plus,
  Trash2,
  User,
  Users,
  Wallet,
} from "lucide-react-native";
import { apiRequest } from "../../lib/api";
import { uploadImageToCloudinary } from "../../lib/cloudinary";
import { useAuth } from "../../contexts/AuthContext";
import { HairlineDivider } from "../../components/HairlineDivider";

type ProjectStatus = "on_track" | "paused" | "closed";
type SectionTab = "overview" | "logs" | "issues" | "materials" | "finance";

interface DailyLog {
  id: string;
  date: string;
  laborCount: number;
  workSummary: string;
  photoUrls: string[];
}

interface IssueItem {
  id: string;
  title: string;
  priority: string;
  status: "open" | "in_progress" | "resolved";
  createdAt: string;
}

interface MaterialRequestItemDetail {
  id: string;
  quantity: number;
  inventoryItem: { id: string; name: string; unit: string };
}

interface MaterialRequestDetail {
  id: string;
  code: string;
  status: string;
  notes: string | null;
  createdAt: string;
  requestedBy: { id: string; name: string };
  items: MaterialRequestItemDetail[];
}

interface PurchaseOrderDetail {
  id: string;
  code: string;
  totalAmount: string;
  status: string;
  createdAt: string;
  vendor: { id: string; name: string };
}

interface InvoiceDetail {
  id: string;
  invoiceNumber: string;
  partyName: string;
  total: string;
  status: string;
  createdAt: string;
}

interface ProjectDetail {
  id: string;
  code: string;
  name: string;
  clientName: string | null;
  clientFirstName: string | null;
  clientLastName: string | null;
  clientCompany: string | null;
  clientPhone: string | null;
  clientEmail: string | null;
  clientLocation: string | null;
  clientGstin: string | null;
  currency: string;
  contractType: string | null;
  paymentTerms: string | null;
  projectType: string | null;
  location: string | null;
  sitePhone: string | null;
  status: ProjectStatus;
  phaseLabel: string | null;
  budget: string | null;
  workersRecruited: number;
  workerBatchName: string | null;
  photoUrls: string[];
  startDate: string;
  endDate: string | null;
  manager: { id: string; name: string };
  storeManager: { id: string; name: string } | null;
  dailyLogs: DailyLog[];
  issues: IssueItem[];
  materialRequests?: MaterialRequestDetail[];
  purchaseOrders?: PurchaseOrderDetail[];
  invoices?: InvoiceDetail[];
}

const CURRENCY_SYMBOL: Record<string, string> = {
  INR: "₹",
  USD: "$",
  EUR: "€",
  AED: "AED ",
};

const STATUS_LABEL: Record<ProjectStatus, string> = {
  on_track: "On Track",
  paused: "Paused",
  closed: "Closed",
};

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function InfoRow({
  icon,
  label,
  value,
  tabular = false,
}: {
  icon?: React.ReactNode;
  label: string;
  value: string;
  tabular?: boolean;
}) {
  return (
    <View
      className="flex-row items-center justify-between gap-4 py-3.5"
      style={{
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: "#E4E4E7",
      }}
    >
      <View className="flex-row items-center gap-3">
        {icon}
        <Text className="font-medium text-[15px] text-on-surface-muted">
          {label}
        </Text>
      </View>
      <Text
        numberOfLines={1}
        className="flex-1 text-right font-medium text-[15px] text-on-surface"
        style={tabular ? { fontVariant: ["tabular-nums"] } : undefined}
      >
        {value}
      </Text>
    </View>
  );
}

export default function SiteDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const { user } = useAuth();
  const canManage = user?.role === "admin" || user?.role === "manager";

  const COLLAPSED_VISIBLE = 290;
  const EXPANDED_HEIGHT = Math.max(460, screenHeight - 200);
  const SLIDE_DISTANCE = EXPANDED_HEIGHT - COLLAPSED_VISIBLE;

  const sheetTranslateY = useRef(new Animated.Value(0)).current;
  const [galleryExpanded, setGalleryExpanded] = useState(false);
  const [draggingSheet, setDraggingSheet] = useState(false);
  const expandedRef = useRef(false);
  const slideDistanceRef = useRef(SLIDE_DISTANCE);
  slideDistanceRef.current = SLIDE_DISTANCE;

  const setGalleryMode = useCallback(
    (expand: boolean) => {
      expandedRef.current = expand;
      setGalleryExpanded(expand);
      Animated.spring(sheetTranslateY, {
        toValue: expand ? slideDistanceRef.current : 0,
        useNativeDriver: true,
        damping: 22,
        stiffness: 220,
        mass: 0.9,
      }).start();
    },
    [sheetTranslateY]
  );

  const sheetPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: (_, gs) =>
        Math.abs(gs.dy) > 6 && Math.abs(gs.dy) > Math.abs(gs.dx),
      onPanResponderGrant: () => {
        setDraggingSheet(true);
      },
      onPanResponderMove: (_, gs) => {
        const dist = slideDistanceRef.current;
        const base = expandedRef.current ? dist : 0;
        const next = Math.min(dist + 24, Math.max(-16, base + gs.dy));
        sheetTranslateY.setValue(next);
      },
      onPanResponderRelease: (_, gs) => {
        setDraggingSheet(false);
        if (Math.abs(gs.dy) < 6) {
          setGalleryMode(!expandedRef.current);
          return;
        }
        if (gs.dy > 40 || gs.vy > 0.35) {
          setGalleryMode(true);
        } else if (gs.dy < -40 || gs.vy < -0.35) {
          setGalleryMode(false);
        } else {
          setGalleryMode(expandedRef.current);
        }
      },
      onPanResponderTerminate: () => {
        setDraggingSheet(false);
        setGalleryMode(expandedRef.current);
      },
    })
  ).current;

  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<SectionTab>("overview");
  const [overviewTab, setOverviewTab] = useState<"site" | "client">("site");
  const [materialsTab, setMaterialsTab] = useState<"requested" | "used">(
    "requested"
  );
  const [photoIdx, setPhotoIdx] = useState(0);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);

  const loadProject = useCallback(async () => {
    if (!id) return;
    try {
      const data = await apiRequest<{ project: ProjectDetail }>(
        `/projects/${id}`
      );
      setProject(data.project);
    } catch (err) {
      Alert.alert(
        "Failed to load site",
        err instanceof Error ? err.message : "Could not fetch site details"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      loadProject();
    }, [loadProject])
  );

  const handleAddPhoto = async () => {
    if (!project) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Permission required",
        "Allow photo library access to add site photos."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
      base64: true,
    });

    const asset = result.assets?.[0];
    if (result.canceled || !asset?.uri) return;

    const imageSource = asset.base64
      ? `data:${asset.mimeType || "image/jpeg"};base64,${asset.base64}`
      : asset.uri;

    setUploadingPhoto(true);
    try {
      const uploadedUrl = await uploadImageToCloudinary(imageSource);
      await apiRequest(`/projects/${project.id}/photos`, {
        method: "POST",
        body: JSON.stringify({ photoUrl: uploadedUrl }),
      });
      await loadProject();
      setPhotoIdx(project.photoUrls.length);
    } catch (err) {
      Alert.alert(
        "Photo failed",
        err instanceof Error ? err.message : "Could not add photo"
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleDeletePhoto = () => {
    if (!project || !currentPhoto || !canManage) return;
    Alert.alert("Delete photo?", "Remove this photo from the site?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await apiRequest(`/projects/${project.id}/photos`, {
              method: "DELETE",
              body: JSON.stringify({ photoUrl: currentPhoto }),
            });
            setPhotoIdx((prev) =>
              Math.max(0, Math.min(prev, photos.length - 2))
            );
            await loadProject();
          } catch (err) {
            Alert.alert(
              "Delete failed",
              err instanceof Error ? err.message : "Could not delete photo"
            );
          }
        },
      },
    ]);
  };

  const handleSelectStatus = async (status: ProjectStatus) => {
    setStatusMenuOpen(false);
    if (!project || !canManage || status === project.status) return;
    try {
      await apiRequest(`/projects/${project.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await loadProject();
    } catch (err) {
      Alert.alert(
        "Update failed",
        err instanceof Error ? err.message : "Could not update status"
      );
    }
  };

  if (loading || !project) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-surface">
        <ActivityIndicator color="#09090B" />
      </SafeAreaView>
    );
  }

  const photos = project.photoUrls || [];
  const currentPhoto = photos[photoIdx] || photos[0];
  const currencySymbol =
    CURRENCY_SYMBOL[project.currency] || `${project.currency} `;
  const budgetLabel = project.budget
    ? `${currencySymbol}${Number(project.budget).toLocaleString("en-US", {
        maximumFractionDigits: 2,
      })}`
    : "—";
  const clientFullName =
    [project.clientFirstName, project.clientLastName]
      .filter(Boolean)
      .join(" ") ||
    project.clientName ||
    "—";
  const contractAndTerms =
    [project.contractType, project.paymentTerms].filter(Boolean).join(" · ") ||
    "—";
  const materialRequests = project.materialRequests || [];
  const purchaseOrders = project.purchaseOrders || [];
  const invoices = project.invoices || [];
  const totalPoSpend = purchaseOrders.reduce(
    (sum, po) => sum + (Number(po.totalAmount) || 0),
    0
  );
  const totalInvoiced = invoices.reduce(
    (sum, inv) => sum + (Number(inv.total) || 0),
    0
  );
  const openIssuesCount = project.issues.filter(
    (i) => i.status !== "resolved"
  ).length;
  const pendingRequestsCount = materialRequests.filter(
    (r) => r.status === "pending"
  ).length;
  const managerSubline = [project.code, project.location]
    .filter(Boolean)
    .join(" · ");

  return (
    <SafeAreaView edges={["bottom"]} className="flex-1 bg-surface">
      <View className="flex-1 justify-between">
        <ScrollView
          className="flex-1 bg-surface"
          contentContainerClassName="pb-8"
          scrollEnabled={!draggingSheet}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadProject();
              }}
            />
          }
        >
          {/* 1. Edge-to-Edge Swipeable Hero Site Photo Gallery */}
          <View
            style={{ height: EXPANDED_HEIGHT }}
            className={`relative w-full overflow-hidden ${
              galleryExpanded ? "bg-primary" : "bg-surface-tonal"
            }`}
          >
            {photos.length > 0 ? (
              <ScrollView
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                decelerationRate="fast"
                onMomentumScrollEnd={(
                  e: NativeSyntheticEvent<NativeScrollEvent>
                ) => {
                  const idx = Math.round(
                    e.nativeEvent.contentOffset.x / screenWidth
                  );
                  if (idx >= 0 && idx < photos.length) {
                    setPhotoIdx(idx);
                  }
                }}
                className="flex-1"
              >
                {photos.map((uri, idx) => (
                  <Pressable
                    key={`${uri}-${idx}`}
                    onPress={() => setGalleryMode(!galleryExpanded)}
                    style={{ width: screenWidth, height: "100%" }}
                  >
                    <Image
                      source={{ uri }}
                      style={{ width: screenWidth, height: "100%" }}
                      resizeMode={galleryExpanded ? "contain" : "cover"}
                    />
                  </Pressable>
                ))}
              </ScrollView>
            ) : (
              <View className="h-full w-full items-center justify-center gap-2 pb-4">
                <Camera size={28} color="#71717A" strokeWidth={1.5} />
                <Text className="font-medium text-[14px] text-on-surface-muted">
                  No site photos yet
                </Text>
              </View>
            )}

            {/* Floating Top Controls (Back + Status) */}
            <View
              style={{ top: Math.max(insets.top, 36) + 8 }}
              className="absolute left-5 right-5 flex-row items-center justify-between"
            >
              <Pressable
                onPress={() => router.back()}
                accessibilityLabel="Back to Sites"
                className="h-10 w-10 items-center justify-center rounded-full bg-surface active:bg-surface-tonal"
                style={{
                  borderWidth: StyleSheet.hairlineWidth,
                  borderColor: "#E4E4E7",
                }}
              >
                <ChevronLeft size={20} color="#09090B" strokeWidth={1.75} />
              </Pressable>

              <Pressable
                onPress={canManage ? () => setStatusMenuOpen(true) : undefined}
                disabled={!canManage}
                accessibilityLabel="Change site status"
                className="h-10 flex-row items-center gap-1.5 rounded-full bg-surface px-3.5 active:bg-surface-tonal"
                style={{
                  borderWidth: StyleSheet.hairlineWidth,
                  borderColor: "#E4E4E7",
                }}
              >
                {project.status === "on_track" ? (
                  <CheckCircle2 size={14} color="#09090B" strokeWidth={1.75} />
                ) : project.status === "paused" ? (
                  <PauseCircle size={14} color="#09090B" strokeWidth={1.75} />
                ) : (
                  <Lock size={14} color="#09090B" strokeWidth={1.75} />
                )}
                <Text className="font-medium text-[13px] text-on-surface">
                  {STATUS_LABEL[project.status]}
                </Text>
                {canManage && (
                  <ChevronDown size={14} color="#71717A" strokeWidth={1.5} />
                )}
              </Pressable>
            </View>

            {/* Floating Bottom Controls (Count + Add Photos) */}
            <Animated.View
              style={{
                transform: [
                  {
                    translateY: Animated.subtract(
                      sheetTranslateY,
                      SLIDE_DISTANCE
                    ),
                  },
                ],
              }}
              className="absolute bottom-9 left-5 right-5 flex-row items-end justify-between"
            >
              {photos.length > 0 ? (
                <Pressable
                  onPress={() => setGalleryMode(!galleryExpanded)}
                  className="flex-row items-center gap-2 rounded-full bg-surface px-3 py-1.5 active:bg-surface-tonal"
                  style={{
                    borderWidth: StyleSheet.hairlineWidth,
                    borderColor: "#E4E4E7",
                  }}
                >
                  <ImageIcon size={14} color="#09090B" strokeWidth={1.5} />
                  <Text
                    className="font-medium text-[12px] text-on-surface"
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {photoIdx + 1}/{photos.length}
                  </Text>
                </Pressable>
              ) : (
                <View />
              )}

              <View className="flex-row items-center gap-2">
                {canManage && currentPhoto ? (
                  <Pressable
                    onPress={handleDeletePhoto}
                    accessibilityLabel="Delete photo"
                    className="h-9 w-9 items-center justify-center rounded-full bg-surface active:bg-surface-tonal"
                    style={{
                      borderWidth: StyleSheet.hairlineWidth,
                      borderColor: "#E4E4E7",
                    }}
                  >
                    <Trash2 size={15} color="#09090B" strokeWidth={1.5} />
                  </Pressable>
                ) : null}

                <Pressable
                  onPress={handleAddPhoto}
                  disabled={uploadingPhoto}
                  accessibilityLabel="Add photos"
                  className="flex-row items-center gap-1.5 rounded-full bg-surface px-3.5 py-2 active:bg-surface-tonal disabled:opacity-60"
                  style={{
                    borderWidth: StyleSheet.hairlineWidth,
                    borderColor: "#E4E4E7",
                  }}
                >
                  {uploadingPhoto ? (
                    <ActivityIndicator size="small" color="#09090B" />
                  ) : (
                    <Camera size={15} color="#09090B" strokeWidth={1.5} />
                  )}
                  <Text className="font-medium text-[12px] text-on-surface">
                    {uploadingPhoto ? "Uploading..." : "Add Photos"}
                  </Text>
                </Pressable>
              </View>
            </Animated.View>
          </View>

          {/* 2. Overlapping Rounded White Sheet */}
          <Animated.View
            style={{
              marginTop: -(SLIDE_DISTANCE + 24),
              minHeight: screenHeight - COLLAPSED_VISIBLE + 24,
              transform: [{ translateY: sheetTranslateY }],
            }}
            className="rounded-t-[24px] bg-surface pt-1"
          >
            {/* Draggable Grab Handle + Header */}
            <View {...sheetPanResponder.panHandlers}>
              <View className="items-center justify-center py-3">
                <View className="h-1 w-10 rounded-full bg-divider" />
              </View>

              {/* Site Name + Site Code */}
              <View className="px-5 pb-4 gap-1">
                <Text className="font-semibold text-[28px] leading-[34px] tracking-[-0.03em] text-on-surface">
                  {project.name}
                </Text>
                <Text
                  className="font-sans text-[13px] leading-[18px] text-on-surface-muted"
                  style={{ fontVariant: ["tabular-nums"] }}
                >
                  {project.code}
                </Text>
              </View>
            </View>

          {/* 3. Scrollable Full-Width Tab Bar */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{
              flexGrow: 0,
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: "#E4E4E7",
            }}
            contentContainerClassName="px-5 gap-6"
          >
            {(
              [
                { id: "overview", label: "Overview" },
                { id: "logs", label: "Logs" },
                { id: "issues", label: "Issues" },
                { id: "materials", label: "Materials" },
                { id: "finance", label: "Finance" },
              ] as const
            ).map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => setActiveTab(tab.id)}
                  className="min-h-[48px] items-center justify-center px-1"
                  style={{
                    borderBottomWidth: 2,
                    borderBottomColor: isActive ? "#09090B" : "transparent",
                    marginBottom: -1,
                  }}
                >
                  <Text
                    className={`text-[15px] ${
                      isActive
                        ? "font-semibold text-on-surface"
                        : "font-medium text-on-surface-muted"
                    }`}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* 5. Tab Content */}
          {activeTab === "overview" ? (
            <View className="px-5 pt-4 gap-6">
              {/* Segmented Pill Control: Site Info | Client Info */}
              <View className="flex-row rounded-full bg-surface-tonal p-1">
                {(
                  [
                    { id: "site", label: "Site Info" },
                    { id: "client", label: "Client Info" },
                  ] as const
                ).map((sub) => {
                  const active = overviewTab === sub.id;
                  return (
                    <Pressable
                      key={sub.id}
                      onPress={() => setOverviewTab(sub.id)}
                      className={`flex-1 items-center justify-center rounded-full py-2 ${
                        active ? "bg-surface" : ""
                      }`}
                    >
                      <Text
                        className={`font-medium text-[14px] ${
                          active ? "text-on-surface" : "text-on-surface-muted"
                        }`}
                      >
                        {sub.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {overviewTab === "site" ? (
                <>
                  {/* Schedule */}
                  <View>
                    <Text className="pb-2 font-medium text-[12px] uppercase tracking-wider text-on-surface-muted">
                      Schedule
                    </Text>
                    <InfoRow
                      icon={<Calendar size={16} color="#71717A" strokeWidth={1.5} />}
                      label="Start date"
                      value={formatDate(project.startDate)}
                      tabular
                    />
                    <InfoRow
                      icon={<Calendar size={16} color="#71717A" strokeWidth={1.5} />}
                      label="Deadline"
                      value={formatDate(project.endDate)}
                      tabular
                    />
                  </View>

                  {/* Site */}
                  <View>
                    <Text className="pb-2 font-medium text-[12px] uppercase tracking-wider text-on-surface-muted">
                      Site
                    </Text>
                    <InfoRow
                      icon={<Layers size={16} color="#71717A" strokeWidth={1.5} />}
                      label="Current phase"
                      value={project.phaseLabel || "—"}
                    />
                    <InfoRow
                      icon={<Building2 size={16} color="#71717A" strokeWidth={1.5} />}
                      label="Project type"
                      value={project.projectType || "—"}
                    />
                    <InfoRow
                      icon={<MapPin size={16} color="#71717A" strokeWidth={1.5} />}
                      label="Location"
                      value={project.location || "—"}
                    />
                    <View
                      className="flex-row items-center justify-between gap-4 py-3.5"
                      style={{
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: "#E4E4E7",
                      }}
                    >
                      <View className="flex-row items-center gap-3">
                        <Phone size={16} color="#71717A" strokeWidth={1.5} />
                        <Text className="font-medium text-[15px] text-on-surface-muted">
                          Site contact
                        </Text>
                      </View>
                      <Pressable
                        disabled={!project.sitePhone}
                        onPress={() => {
                          if (project.sitePhone) {
                            Linking.openURL(`tel:${project.sitePhone}`).catch(
                              () => {}
                            );
                          }
                        }}
                      >
                        <Text
                          className="font-medium text-[15px] text-on-surface"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {project.sitePhone || "—"}
                        </Text>
                      </Pressable>
                    </View>
                  </View>

                  {/* Team */}
                  <View>
                    <Text className="pb-2 font-medium text-[12px] uppercase tracking-wider text-on-surface-muted">
                      Team
                    </Text>
                    <InfoRow
                      icon={<User size={16} color="#71717A" strokeWidth={1.5} />}
                      label="Site manager"
                      value={project.manager.name}
                    />
                    <InfoRow
                      icon={<Package size={16} color="#71717A" strokeWidth={1.5} />}
                      label="Store manager"
                      value={project.storeManager?.name || "—"}
                    />
                    <InfoRow
                      icon={<Users size={16} color="#71717A" strokeWidth={1.5} />}
                      label="Workers"
                      value={`${project.workersRecruited}`}
                      tabular
                    />
                    <InfoRow
                      icon={<Briefcase size={16} color="#71717A" strokeWidth={1.5} />}
                      label="Worker batch"
                      value={project.workerBatchName || "—"}
                    />
                  </View>
                </>
              ) : (
                <>
                  {/* Client Contact */}
                  <View>
                    <Text className="pb-2 font-medium text-[12px] uppercase tracking-wider text-on-surface-muted">
                      Contact
                    </Text>
                    <InfoRow
                      icon={<User size={16} color="#71717A" strokeWidth={1.5} />}
                      label="Client name"
                      value={clientFullName}
                    />
                    <InfoRow
                      icon={<Building2 size={16} color="#71717A" strokeWidth={1.5} />}
                      label="Company"
                      value={project.clientCompany || "—"}
                    />
                    <InfoRow
                      icon={<Phone size={16} color="#71717A" strokeWidth={1.5} />}
                      label="Phone"
                      value={project.clientPhone || "—"}
                      tabular
                    />
                    <InfoRow
                      icon={<Mail size={16} color="#71717A" strokeWidth={1.5} />}
                      label="Email"
                      value={project.clientEmail || "—"}
                    />
                    <InfoRow
                      icon={<MapPin size={16} color="#71717A" strokeWidth={1.5} />}
                      label="Client location"
                      value={project.clientLocation || "—"}
                    />
                  </View>

                  {/* Commercials & Tax */}
                  <View>
                    <Text className="pb-2 font-medium text-[12px] uppercase tracking-wider text-on-surface-muted">
                      Commercials & Tax
                    </Text>
                    <InfoRow
                      icon={<FileText size={16} color="#71717A" strokeWidth={1.5} />}
                      label="Contract & terms"
                      value={contractAndTerms}
                    />
                    <InfoRow
                      icon={<Wallet size={16} color="#71717A" strokeWidth={1.5} />}
                      label="Budget"
                      value={budgetLabel}
                      tabular
                    />
                    <InfoRow
                      icon={<Hash size={16} color="#71717A" strokeWidth={1.5} />}
                      label="GSTIN"
                      value={project.clientGstin || "—"}
                      tabular
                    />
                  </View>
                </>
              )}
            </View>
          ) : activeTab === "logs" ? (
            <View className="px-5 pt-4">
              {project.dailyLogs.length === 0 ? (
                <Text className="py-6 font-sans text-[13px] text-on-surface-muted">
                  No daily logs submitted for this site yet.
                </Text>
              ) : (
                project.dailyLogs.map((log, idx) => (
                  <View key={log.id}>
                    <View className="flex-row items-center justify-between gap-3 py-3.5">
                      <View className="flex-1 gap-1">
                        <Text
                          numberOfLines={1}
                          className="font-medium text-[15px] text-on-surface"
                        >
                          {log.workSummary}
                        </Text>
                        <Text
                          className="font-sans text-[13px] text-on-surface-muted"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {formatShortDate(log.date)} · {log.laborCount} workers
                        </Text>
                      </View>
                      {log.photoUrls[0] ? (
                        <Image
                          source={{ uri: log.photoUrls[0] }}
                          className="h-10 w-10 rounded-lg bg-surface-tonal"
                          resizeMode="cover"
                        />
                      ) : (
                        <ChevronRight
                          size={16}
                          color="#71717A"
                          strokeWidth={1.5}
                        />
                      )}
                    </View>
                    {idx < project.dailyLogs.length - 1 && <HairlineDivider />}
                  </View>
                ))
              )}
            </View>
          ) : activeTab === "issues" ? (
            <View className="px-5 pt-4">
              {project.issues.length === 0 ? (
                <Text className="py-6 font-sans text-[13px] text-on-surface-muted">
                  No issues reported for this site.
                </Text>
              ) : (
                project.issues.map((issue, idx) => (
                  <View key={issue.id}>
                    <View className="flex-row items-start justify-between gap-3 py-3.5">
                      <View className="flex-1 gap-1">
                        <Text
                          numberOfLines={1}
                          className="font-medium text-[15px] text-on-surface"
                        >
                          {issue.title}
                        </Text>
                        <Text className="font-sans text-[13px] capitalize text-on-surface-muted">
                          {formatShortDate(issue.createdAt)} · {issue.priority}
                        </Text>
                      </View>
                      <Text className="font-medium text-[12px] capitalize text-on-surface-muted">
                        {issue.status.replace("_", " ")}
                      </Text>
                    </View>
                    {idx < project.issues.length - 1 && <HairlineDivider />}
                  </View>
                ))
              )}
            </View>
          ) : activeTab === "materials" ? (
            <View className="px-5 pt-4 gap-4">
              {/* Segmented Pill Control: Requested | Used */}
              <View className="flex-row rounded-full bg-surface-tonal p-1">
                {(
                  [
                    { id: "requested", label: "Requested" },
                    { id: "used", label: "Used" },
                  ] as const
                ).map((sub) => {
                  const active = materialsTab === sub.id;
                  return (
                    <Pressable
                      key={sub.id}
                      onPress={() => setMaterialsTab(sub.id)}
                      className={`flex-1 items-center justify-center rounded-full py-2 ${
                        active ? "bg-surface" : ""
                      }`}
                    >
                      <Text
                        className={`font-medium text-[14px] ${
                          active ? "text-on-surface" : "text-on-surface-muted"
                        }`}
                      >
                        {sub.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {(() => {
                const list =
                  materialsTab === "used"
                    ? materialRequests.filter(
                        (r) => r.status === "fulfilled" || r.status === "approved"
                      )
                    : materialRequests;

                if (list.length === 0) {
                  return (
                    <Text className="py-6 font-sans text-[13px] text-on-surface-muted">
                      {materialsTab === "used"
                        ? "No materials used on this site yet."
                        : "No material requests for this site yet."}
                    </Text>
                  );
                }

                return (
                  <View>
                    {list.map((req, idx) => {
                      const summary = req.items
                        .map(
                          (item) =>
                            `${item.inventoryItem.name} × ${item.quantity} ${item.inventoryItem.unit}`
                        )
                        .join(", ");
                      return (
                        <View key={req.id}>
                          <View className="flex-row items-start justify-between gap-3 py-3.5">
                            <View className="flex-1 gap-1">
                              <Text
                                numberOfLines={1}
                                className="font-medium text-[15px] text-on-surface"
                                style={{ fontVariant: ["tabular-nums"] }}
                              >
                                {req.code} · {req.requestedBy.name}
                              </Text>
                              <Text
                                numberOfLines={2}
                                className="font-sans text-[13px] text-on-surface-muted"
                              >
                                {summary ||
                                  req.notes ||
                                  formatShortDate(req.createdAt)}
                              </Text>
                            </View>
                            <Text className="font-medium text-[12px] capitalize text-on-surface-muted">
                              {req.status.replace("_", " ")}
                            </Text>
                          </View>
                          {idx < list.length - 1 && <HairlineDivider />}
                        </View>
                      );
                    })}
                  </View>
                );
              })()}
            </View>
          ) : (
            <View className="px-5 pt-5 gap-6">
              <View>
                <Text className="pb-2 font-medium text-[12px] uppercase tracking-wider text-on-surface-muted">
                  Summary
                </Text>
                <InfoRow label="Budget" value={budgetLabel} tabular />
                <InfoRow
                  label="PO Spend"
                  value={`${currencySymbol}${totalPoSpend.toLocaleString("en-US", { maximumFractionDigits: 2 })}`}
                  tabular
                />
                <InfoRow
                  label="Invoiced"
                  value={`${currencySymbol}${totalInvoiced.toLocaleString("en-US", { maximumFractionDigits: 2 })}`}
                  tabular
                />
              </View>

              <View>
                <Text className="pb-2 font-medium text-[12px] uppercase tracking-wider text-on-surface-muted">
                  Purchase Orders ({purchaseOrders.length})
                </Text>
                {purchaseOrders.length === 0 ? (
                  <Text className="py-3 font-sans text-[13px] text-on-surface-muted">
                    No purchase orders for this site.
                  </Text>
                ) : (
                  purchaseOrders.map((po, idx) => (
                    <View key={po.id}>
                      <View className="flex-row items-start justify-between gap-3 py-3.5">
                        <View className="flex-1 gap-1">
                          <Text
                            numberOfLines={1}
                            className="font-medium text-[15px] text-on-surface"
                            style={{ fontVariant: ["tabular-nums"] }}
                          >
                            {po.code} · {po.vendor.name}
                          </Text>
                          <Text
                            className="font-sans text-[13px] text-on-surface-muted"
                            style={{ fontVariant: ["tabular-nums"] }}
                          >
                            {formatShortDate(po.createdAt)} · {currencySymbol}
                            {Number(po.totalAmount).toLocaleString("en-US", {
                              maximumFractionDigits: 2,
                            })}
                          </Text>
                        </View>
                        <Text className="font-medium text-[12px] capitalize text-on-surface-muted">
                          {po.status.replace("_", " ")}
                        </Text>
                      </View>
                      {idx < purchaseOrders.length - 1 && <HairlineDivider />}
                    </View>
                  ))
                )}
              </View>

              <View>
                <Text className="pb-2 font-medium text-[12px] uppercase tracking-wider text-on-surface-muted">
                  Invoices ({invoices.length})
                </Text>
                {invoices.length === 0 ? (
                  <Text className="py-3 font-sans text-[13px] text-on-surface-muted">
                    No invoices for this site.
                  </Text>
                ) : (
                  invoices.map((inv, idx) => (
                    <View key={inv.id}>
                      <View className="flex-row items-start justify-between gap-3 py-3.5">
                        <View className="flex-1 gap-1">
                          <Text
                            numberOfLines={1}
                            className="font-medium text-[15px] text-on-surface"
                            style={{ fontVariant: ["tabular-nums"] }}
                          >
                            {inv.invoiceNumber} · {inv.partyName}
                          </Text>
                          <Text
                            className="font-sans text-[13px] text-on-surface-muted"
                            style={{ fontVariant: ["tabular-nums"] }}
                          >
                            {formatShortDate(inv.createdAt)} · {currencySymbol}
                            {Number(inv.total).toLocaleString("en-US", {
                              maximumFractionDigits: 2,
                            })}
                          </Text>
                        </View>
                        <Text className="font-medium text-[12px] capitalize text-on-surface-muted">
                          {inv.status.replace("_", " ")}
                        </Text>
                      </View>
                      {idx < invoices.length - 1 && <HairlineDivider />}
                    </View>
                  ))
                )}
              </View>
            </View>
          )}
          </Animated.View>
        </ScrollView>

        {/* 7. Fixed Bottom Bar */}
        <View
          className="bg-surface px-5 py-3"
          style={{
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: "#E4E4E7",
          }}
        >
          {activeTab === "materials" ? (
            <Pressable
              onPress={() => router.push("/new-material")}
              className="w-full h-12 flex-row items-center justify-center gap-2 rounded-full bg-primary active:opacity-90"
            >
              <Package size={16} color="#FFFFFF" strokeWidth={1.75} />
              <Text className="font-medium text-[15px] text-on-primary">
                Request Material
              </Text>
            </Pressable>
          ) : (
            <View className="flex-row gap-3">
              <Pressable
                onPress={() => router.push("/new-issue")}
                className="flex-1 h-12 flex-row items-center justify-center gap-2 rounded-full bg-surface active:bg-surface-tonal"
                style={{
                  borderWidth: StyleSheet.hairlineWidth,
                  borderColor: "#E4E4E7",
                }}
              >
                <AlertCircle size={16} color="#09090B" strokeWidth={1.5} />
                <Text className="font-medium text-[15px] text-on-surface">
                  Report Issue
                </Text>
              </Pressable>

              <Pressable
                onPress={() => router.push("/new-daily-log")}
                className="flex-1 h-12 flex-row items-center justify-center gap-2 rounded-full bg-primary active:opacity-90"
              >
                <Plus size={16} color="#FFFFFF" strokeWidth={1.75} />
                <Text className="font-medium text-[15px] text-on-primary">
                  Daily Log
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>

      {/* Status Dropdown Menu */}
      <Modal
        visible={statusMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setStatusMenuOpen(false)}
      >
        <Pressable
          onPress={() => setStatusMenuOpen(false)}
          className="flex-1 items-end bg-black/15 px-5 pt-20"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="w-40 overflow-hidden rounded-2xl bg-surface py-1"
            style={{
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: "#E4E4E7",
            }}
          >
            {(["on_track", "paused", "closed"] as const).map((status, idx) => {
              const isSelected = project.status === status;
              return (
                <View key={status}>
                  <Pressable
                    onPress={() => handleSelectStatus(status)}
                    className="flex-row items-center justify-between px-3.5 py-2.5 active:bg-surface-tonal"
                  >
                    <View className="flex-row items-center gap-2">
                      {status === "on_track" ? (
                        <CheckCircle2
                          size={14}
                          color="#09090B"
                          strokeWidth={1.75}
                        />
                      ) : status === "paused" ? (
                        <PauseCircle
                          size={14}
                          color="#09090B"
                          strokeWidth={1.75}
                        />
                      ) : (
                        <Lock size={14} color="#09090B" strokeWidth={1.75} />
                      )}
                      <Text className="font-medium text-[14px] text-on-surface">
                        {STATUS_LABEL[status]}
                      </Text>
                    </View>
                    {isSelected && (
                      <Check size={14} color="#09090B" strokeWidth={1.75} />
                    )}
                  </Pressable>
                  {idx < 2 && <HairlineDivider />}
                </View>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
