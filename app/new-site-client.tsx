import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import { apiRequest } from "../lib/api";
import { clearSiteDraft, getSiteDraft } from "../lib/siteDraft";
import { useAuth } from "../contexts/AuthContext";

const CURRENCIES = [
  { code: "INR", label: "INR ₹" },
  { code: "USD", label: "USD $" },
  { code: "EUR", label: "EUR €" },
  { code: "AED", label: "AED" },
] as const;

const CONTRACT_TYPES = ["Fixed Price", "Item Rate", "Cost Plus"];
const PAYMENT_TERMS = ["Net 15", "Net 30", "Milestone"];

export default function ClientInfoScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [location, setLocation] = useState("");
  const [budget, setBudget] = useState("");
  const [currency, setCurrency] = useState<"INR" | "USD" | "EUR" | "AED">(
    "INR"
  );
  const [contractType, setContractType] = useState("Fixed Price");
  const [paymentTerms, setPaymentTerms] = useState("Milestone");
  const [gstin, setGstin] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleCreate = async () => {
    const draft = getSiteDraft();
    if (!draft || !user?.id) {
      Alert.alert("Missing site info", "Please complete Site Info first.");
      router.back();
      return;
    }

    const fullName = [firstName.trim(), lastName.trim()]
      .filter(Boolean)
      .join(" ");

    setSubmitting(true);
    try {
      await apiRequest("/projects", {
        method: "POST",
        body: JSON.stringify({
          code: draft.code,
          name: draft.name,
          projectType: draft.projectType,
          location: draft.location || undefined,
          phaseLabel: draft.phaseLabel || undefined,
          sitePhone: draft.sitePhone || undefined,
          startDate: draft.startDate || undefined,
          endDate: draft.endDate || undefined,
          workersRecruited: Number(draft.workersRecruited) || 0,
          workerBatchName: draft.workerBatchName || undefined,
          photoUrls: draft.photoUrls,
          clientName: fullName || company.trim() || undefined,
          clientFirstName: firstName.trim() || undefined,
          clientLastName: lastName.trim() || undefined,
          clientCompany: company.trim() || undefined,
          clientPhone: phone.trim() || undefined,
          clientEmail: email.trim() || undefined,
          clientLocation: location.trim() || undefined,
          clientGstin: gstin.trim().toUpperCase() || undefined,
          currency,
          contractType,
          paymentTerms,
          budget: budget.trim() || undefined,
          managerId: draft.managerId || user.id,
          storeManagerId: draft.storeManagerId || undefined,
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
      setSubmitting(false);
    }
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
              onPress={() => router.back()}
              accessibilityLabel="Back to Site Info"
              className="w-20 flex-row items-center gap-1 active:opacity-70"
            >
              <ArrowLeft size={18} color="#09090B" strokeWidth={1.5} />
              <Text className="font-medium text-[15px] text-on-surface-muted">
                Back
              </Text>
            </Pressable>
            <Text className="font-semibold text-[15px] tracking-[-0.02em] text-on-surface">
              Client Info
            </Text>
            <Text className="w-20 text-right font-medium text-[12px] text-on-surface-muted">
              2 of 2
            </Text>
          </View>

          {/* 2. Editable Tonal Input Form */}
          <ScrollView
            className="flex-1"
            contentContainerClassName="px-5 pt-5 pb-6 gap-4"
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* First Name + Last Name */}
            <View className="flex-row gap-3">
              <View className="flex-1 gap-1">
                <Text className="font-medium text-[13px] text-on-surface">
                  First Name
                </Text>
                <TextInput
                  value={firstName}
                  onChangeText={setFirstName}
                  placeholder="Vikram"
                  placeholderTextColor="#71717A"
                  className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] text-on-surface-tonal"
                />
              </View>

              <View className="flex-1 gap-1">
                <Text className="font-medium text-[13px] text-on-surface">
                  Last Name
                </Text>
                <TextInput
                  value={lastName}
                  onChangeText={setLastName}
                  placeholder="Mehta"
                  placeholderTextColor="#71717A"
                  className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] text-on-surface-tonal"
                />
              </View>
            </View>

            {/* Company / Organization */}
            <View className="gap-1">
              <Text className="font-medium text-[13px] text-on-surface">
                Company / Organization
              </Text>
              <TextInput
                value={company}
                onChangeText={setCompany}
                placeholder="Apex Developers Pvt. Ltd."
                placeholderTextColor="#71717A"
                className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] text-on-surface-tonal"
              />
            </View>

            {/* Contact Number + Email */}
            <View className="flex-row gap-3">
              <View className="flex-1 gap-1">
                <Text className="font-medium text-[13px] text-on-surface">
                  Contact Number
                </Text>
                <TextInput
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="+91 98..."
                  placeholderTextColor="#71717A"
                  keyboardType="phone-pad"
                  className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] text-on-surface-tonal"
                  style={{ fontVariant: ["tabular-nums"] }}
                />
              </View>

              <View className="flex-1 gap-1">
                <Text className="font-medium text-[13px] text-on-surface">
                  Client Email
                </Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="client@apex.com"
                  placeholderTextColor="#71717A"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] text-on-surface-tonal"
                />
              </View>
            </View>

            {/* Client Location */}
            <View className="gap-1">
              <Text className="font-medium text-[13px] text-on-surface">
                Client Location
              </Text>
              <TextInput
                value={location}
                onChangeText={setLocation}
                placeholder="Billing city or office address"
                placeholderTextColor="#71717A"
                className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] text-on-surface-tonal"
              />
            </View>

            {/* Currency + Budget */}
            <View className="gap-2">
              <Text className="font-medium text-[13px] text-on-surface">
                Budget & Currency
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerClassName="gap-2"
              >
                {CURRENCIES.map((c) => {
                  const active = currency === c.code;
                  return (
                    <Pressable
                      key={c.code}
                      onPress={() => setCurrency(c.code)}
                      className={`rounded-full px-4 py-2 ${
                        active ? "bg-primary" : "bg-surface-tonal"
                      }`}
                    >
                      <Text
                        className={`font-medium text-[13px] ${
                          active ? "text-on-primary" : "text-on-surface-tonal"
                        }`}
                      >
                        {c.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
              <TextInput
                value={budget}
                onChangeText={setBudget}
                placeholder="2500000.00"
                placeholderTextColor="#71717A"
                keyboardType="decimal-pad"
                className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] text-on-surface-tonal"
                style={{ fontVariant: ["tabular-nums"] }}
              />
            </View>

            {/* Contract Type */}
            <View className="gap-2">
              <Text className="font-medium text-[13px] text-on-surface">
                Contract Type
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {CONTRACT_TYPES.map((ct) => {
                  const active = contractType === ct;
                  return (
                    <Pressable
                      key={ct}
                      onPress={() => setContractType(ct)}
                      className={`rounded-full px-4 py-2 ${
                        active ? "bg-primary" : "bg-surface-tonal"
                      }`}
                    >
                      <Text
                        className={`font-medium text-[13px] ${
                          active ? "text-on-primary" : "text-on-surface-tonal"
                        }`}
                      >
                        {ct}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Payment Terms */}
            <View className="gap-2">
              <Text className="font-medium text-[13px] text-on-surface">
                Payment Terms
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {PAYMENT_TERMS.map((pt) => {
                  const active = paymentTerms === pt;
                  return (
                    <Pressable
                      key={pt}
                      onPress={() => setPaymentTerms(pt)}
                      className={`rounded-full px-4 py-2 ${
                        active ? "bg-primary" : "bg-surface-tonal"
                      }`}
                    >
                      <Text
                        className={`font-medium text-[13px] ${
                          active ? "text-on-primary" : "text-on-surface-tonal"
                        }`}
                      >
                        {pt}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Client GSTIN (Optional) */}
            <View className="gap-1">
              <Text className="font-medium text-[13px] text-on-surface">
                Client GSTIN (Optional)
              </Text>
              <TextInput
                value={gstin}
                onChangeText={setGstin}
                placeholder="27AABCU9603R1ZM"
                placeholderTextColor="#71717A"
                autoCapitalize="characters"
                className="rounded-2xl bg-surface-tonal px-4 py-3.5 font-medium text-[15px] text-on-surface-tonal"
                style={{ fontVariant: ["tabular-nums"] }}
              />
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
              onPress={handleCreate}
              disabled={submitting}
              className="w-full items-center justify-center rounded-full bg-primary py-3.5 active:opacity-85 disabled:opacity-60"
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text className="font-medium text-[15px] text-on-primary">
                  Create Site
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

