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

type Priority = "low" | "medium" | "high";

interface ProjectOption {
  id: string;
  name: string;
  code: string;
}

export default function NewIssueScreen() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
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

  const handleSubmit = async () => {
    const selected = projects[selectedIdx];
    if (!selected) {
      Alert.alert("No site selected", "Create a site in the Sites tab first.");
      return;
    }
    if (title.trim().length < 3) {
      Alert.alert("Title required", "Describe the site issue.");
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest("/issues", {
        method: "POST",
        body: JSON.stringify({
          projectId: selected.id,
          title: title.trim(),
          priority,
        }),
      });
      router.back();
    } catch (err) {
      Alert.alert(
        "Submission failed",
        err instanceof Error ? err.message : "Could not report issue"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const currentProject = projects[selectedIdx];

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
                Report Issue
              </Text>
              <View className="w-16" />
            </View>

            <View className="gap-3">
              <View className="gap-1.5">
                <Text className="font-sans text-[13px] text-on-surface-muted">
                  Site
                </Text>
                <Pressable
                  onPress={cycleSite}
                  className="flex-row items-center justify-between rounded-full bg-surface-tonal px-4 py-3 active:bg-surface-tonal-hover"
                >
                  <Text className="font-medium text-[15px] text-on-surface-tonal">
                    {currentProject
                      ? `${currentProject.name} (${currentProject.code})`
                      : "No sites available — create one first"}
                  </Text>
                  <ChevronDown size={16} color="#71717A" strokeWidth={1.5} />
                </Pressable>
              </View>

              <View className="gap-1.5">
                <Text className="font-sans text-[13px] text-on-surface-muted">
                  Issue Description
                </Text>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="e.g. Scaffolding guardrail missing on Level 4"
                  placeholderTextColor="#71717A"
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                  className="min-h-[100px] rounded-2xl bg-surface-tonal p-4 font-medium text-[15px] text-on-surface-tonal"
                />
              </View>

              <View className="gap-1.5 pt-1">
                <Text className="font-sans text-[13px] text-on-surface-muted">
                  Priority
                </Text>
                <View className="flex-row gap-2">
                  {(["low", "medium", "high"] as const).map((p) => {
                    const active = priority === p;
                    return (
                      <Pressable
                        key={p}
                        onPress={() => setPriority(p)}
                        className={`flex-1 items-center rounded-full py-2.5 ${
                          active ? "bg-primary" : "bg-surface-tonal"
                        }`}
                      >
                        <Text
                          className={`font-medium text-[13px] capitalize ${
                            active ? "text-on-primary" : "text-on-surface-tonal"
                          }`}
                        >
                          {p}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>
          </ScrollView>

          <Pressable
            onPress={handleSubmit}
            disabled={submitting}
            className="w-full items-center justify-center rounded-full bg-primary py-3.5 active:opacity-85 disabled:opacity-60"
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text className="font-medium text-[15px] text-on-primary">
                Submit Issue
              </Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

