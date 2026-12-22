import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import {
  Calendar,
  Camera,
  ChevronDown,
  Cloud,
  CloudRain,
  Minus,
  Plus,
  Sun,
} from "lucide-react-native";
import { apiRequest } from "../lib/api";
import { uploadImagesToCloudinary } from "../lib/cloudinary";

type WeatherType = "sun" | "cloud" | "rain";

interface ProjectOption {
  id: string;
  name: string;
  code: string;
}

export default function NewDailyLogScreen() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [laborCount, setLaborCount] = useState(24);
  const [weather, setWeather] = useState<WeatherType>("sun");
  const [summary, setSummary] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiRequest<{ projects: ProjectOption[] }>("/projects")
      .then((res) => setProjects(res.projects))
      .catch(() => {});
  }, []);

  const cycleSite = () => {
    if (projects.length === 0) return;
    setSelectedIdx((prev) => (prev + 1) % projects.length);
  };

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
      quality: 0.7,
      base64: true,
    });

    const asset = result.assets?.[0];
    if (!result.canceled && asset?.uri) {
      const imageSource = asset.base64
        ? `data:${asset.mimeType || "image/jpeg"};base64,${asset.base64}`
        : asset.uri;
      setPhotos((prev) => [...prev, imageSource]);
    }
  };

  const handleSubmit = async () => {
    const selected = projects[selectedIdx];
    if (!selected) {
      Alert.alert("No site selected", "Create a site in the Sites tab first.");
      return;
    }
    if (summary.trim().length < 3) {
      Alert.alert("Work summary required", "Describe what was completed today.");
      return;
    }

    setSubmitting(true);
    try {
      const uploadedPhotoUrls = await uploadImagesToCloudinary(photos);
      await apiRequest("/projects/daily-logs", {
        method: "POST",
        body: JSON.stringify({
          projectId: selected.id,
          laborCount,
          weather,
          workSummary: summary.trim(),
          photoUrls: uploadedPhotoUrls,
        }),
      });
      Alert.alert(
        "Daily Log Submitted",
        `${selected.name} · ${laborCount} workers`,
        [{ text: "Done", onPress: () => router.back() }]
      );
    } catch (err) {
      Alert.alert(
        "Submission failed",
        err instanceof Error ? err.message : "Could not submit daily log"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const currentProject = projects[selectedIdx];

  return (
    <SafeAreaView className="flex-1 bg-surface">
      <View className="flex-1 justify-between px-5 pt-2 pb-6">
        <ScrollView
          className="flex-1"
          contentContainerClassName="gap-6 pb-6"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* 1. Modal Header */}
          <View className="flex-row items-center justify-between py-2">
            <Pressable
              onPress={() => router.back()}
              className="w-16 active:opacity-70"
            >
              <Text className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface-muted">
                Cancel
              </Text>
            </Pressable>

            <Text className="font-semibold text-[15px] leading-5 tracking-[-0.02em] text-on-surface">
              New Daily Log
            </Text>

            <View className="w-16" />
          </View>

          {/* 2. Site & Date Tonal Pill Selectors */}
          <View className="gap-3">
            <View className="gap-1.5">
              <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted">
                Site
              </Text>
              <Pressable
                onPress={cycleSite}
                className="flex-row items-center justify-between rounded-full bg-surface-tonal px-4 py-3 active:bg-surface-tonal-hover"
              >
                <Text className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface-tonal">
                  {currentProject
                    ? `${currentProject.name} (${currentProject.code})`
                    : "No sites available — create one first"}
                </Text>
                <ChevronDown size={16} color="#71717A" strokeWidth={1.5} />
              </Pressable>
            </View>

            <View className="gap-1.5">
              <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted">
                Date
              </Text>
              <View className="flex-row items-center justify-between rounded-full bg-surface-tonal px-4 py-3">
                <Text
                  className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface-tonal"
                  style={{ fontVariant: ["tabular-nums"] }}
                >
                  Today
                </Text>
                <Calendar size={16} color="#71717A" strokeWidth={1.5} />
              </View>
            </View>
          </View>

          {/* 3. Labor Count Stepper & Weather Selector */}
          <View className="flex-row items-end justify-between gap-3">
            <View className="gap-1.5">
              <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted">
                Labor Count
              </Text>
              <View className="flex-row items-center gap-3 rounded-full bg-surface-tonal px-2 py-1.5">
                <Pressable
                  onPress={() => setLaborCount((c) => Math.max(0, c - 1))}
                  accessibilityLabel="Decrease labor count"
                  className="h-8 w-8 items-center justify-center rounded-full active:bg-surface-tonal-hover"
                >
                  <Minus size={16} color="#09090B" strokeWidth={1.5} />
                </Pressable>

                <Text
                  className="min-w-[24px] text-center font-medium text-[15px] leading-5 text-on-surface"
                  style={{ fontVariant: ["tabular-nums"] }}
                >
                  {laborCount}
                </Text>

                <Pressable
                  onPress={() => setLaborCount((c) => c + 1)}
                  accessibilityLabel="Increase labor count"
                  className="h-8 w-8 items-center justify-center rounded-full active:bg-surface-tonal-hover"
                >
                  <Plus size={16} color="#09090B" strokeWidth={1.5} />
                </Pressable>
              </View>
            </View>

            <View className="gap-1.5">
              <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted">
                Weather
              </Text>
              <View className="flex-row items-center gap-1.5">
                {(
                  [
                    { id: "sun", Icon: Sun, label: "Sunny" },
                    { id: "cloud", Icon: Cloud, label: "Cloudy" },
                    { id: "rain", Icon: CloudRain, label: "Rainy" },
                  ] as const
                ).map(({ id, Icon, label }) => {
                  const active = weather === id;
                  return (
                    <Pressable
                      key={id}
                      onPress={() => setWeather(id)}
                      accessibilityLabel={label}
                      className={`h-11 w-11 items-center justify-center rounded-full ${
                        active ? "bg-primary" : "bg-surface-tonal"
                      }`}
                    >
                      <Icon
                        size={16}
                        color={active ? "#FFFFFF" : "#71717A"}
                        strokeWidth={1.5}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          {/* 4. Borderless Multi-line Text Area */}
          <View className="gap-1.5">
            <Text className="font-sans text-[13px] leading-[18px] text-on-surface-muted">
              Work Completed
            </Text>
            <TextInput
              value={summary}
              onChangeText={setSummary}
              placeholder="What was completed today?"
              placeholderTextColor="#71717A"
              multiline
              numberOfLines={5}
              textAlignVertical="top"
              className="min-h-[120px] rounded-2xl bg-surface-tonal p-4 font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-surface-tonal"
            />
          </View>

          {/* 5. Site Photos Section */}
          <View className="gap-2">
            <Text className="font-semibold text-[15px] leading-5 tracking-[-0.02em] text-on-surface">
              Site Photos
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {photos.map((uri, idx) => (
                <View
                  key={`${uri}-${idx}`}
                  className="h-24 w-[31%] overflow-hidden rounded-xl bg-surface-tonal"
                >
                  <Image
                    source={{ uri }}
                    className="h-full w-full"
                    resizeMode="cover"
                  />
                </View>
              ))}
              <Pressable
                onPress={handleAddPhoto}
                accessibilityLabel="Add site photo"
                className="h-24 w-[31%] items-center justify-center rounded-xl bg-surface-tonal active:bg-surface-tonal-hover"
              >
                <Camera size={24} color="#71717A" strokeWidth={1.5} />
              </Pressable>
            </View>
          </View>
        </ScrollView>

        {/* 6. Full-width Pill CTA Button */}
        <Pressable
          onPress={handleSubmit}
          disabled={submitting}
          className="w-full items-center justify-center rounded-full bg-primary py-3.5 active:opacity-85 disabled:opacity-60"
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text className="font-medium text-[15px] leading-5 tracking-[-0.01em] text-on-primary">
              Submit Log
            </Text>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
