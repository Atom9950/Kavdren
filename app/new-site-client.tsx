import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
import { useRouter } from "expo-router";
import {
  ArrowLeft,
  Banknote,
  Check,
  ChevronRight,
  Clock,
  FileText,
  Hash,
  Mail,
  MapPin,
  Phone,
  User,
  Wallet,
} from "lucide-react-native";
import { apiRequest } from "../lib/api";
import { uploadImagesToCloudinary } from "../lib/cloudinary";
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

type SheetKind = "currency" | "contract_type" | "payment_terms" | null;

export default function ClientInfoScreen() {
  const router = useRouter();
  const { user, fieldAccess } = useAuth();
  const canClient = fieldAccess("projects", "client") !== "hidden";
  const canBudget = fieldAccess("projects", "budget") !== "hidden";

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [company, setCompany] = useState("");
  const [companyFocused, setCompanyFocused] = useState(false);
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
  const [activeSheet, setActiveSheet] = useState<SheetKind>(null);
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
      const uploadedPhotoUrls = await uploadImagesToCloudinary(draft.photoUrls);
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
          photoUrls: uploadedPhotoUrls,
          ...(canClient
            ? {
                clientName: fullName || company.trim() || undefined,
                clientFirstName: firstName.trim() || undefined,
                clientLastName: lastName.trim() || undefined,
                clientCompany: company.trim() || undefined,
                clientPhone: phone.trim() || undefined,
                clientEmail: email.trim() || undefined,
                clientLocation: location.trim() || undefined,
                clientGstin: gstin.trim().toUpperCase() || undefined,
              }
            : {}),
          ...(canBudget
            ? {
                currency,
                contractType,
                paymentTerms,
                budget: budget.trim() || undefined,
              }
            : {}),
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

  const currencyLabel =
    CURRENCIES.find((c) => c.code === currency)?.label || currency;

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
                onPress={() => router.back()}
                accessibilityLabel="Back to Site Info"
                className="w-20 flex-row items-center gap-1 active:opacity-70"
              >
                <ArrowLeft size={16} color="#71717A" strokeWidth={1.5} />
                <Text className="font-medium text-[15px] text-on-surface-muted">
                  Back
                </Text>
              </Pressable>

              <Text className="font-semibold text-[15px] tracking-[-0.02em] text-on-surface">
                Client Info
              </Text>

              <Text
                className="w-20 text-right font-medium text-[13px] text-on-surface-muted"
                style={{ fontVariant: ["tabular-nums"] }}
              >
                2 of 2
              </Text>
            </View>

            {/* Thin Progress Bar (100%) */}
            <View className="h-0.5 w-full bg-divider">
              <View className="h-full w-full bg-primary" />
            </View>
          </View>

          <ScrollView
            className="flex-1"
            contentContainerClassName="px-5 pt-5 pb-8 gap-6"
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* 1. Large Borderless "Company" Input */}
            {canClient && (
            <>
            <View
              className="pb-2.5 gap-1"
              style={{
                borderBottomWidth: companyFocused
                  ? 2
                  : StyleSheet.hairlineWidth,
                borderBottomColor: companyFocused ? "#09090B" : "#E4E4E7",
              }}
            >
              <Text className="font-medium text-[12px] uppercase tracking-wider text-on-surface-muted">
                Company / Organization
              </Text>
              <TextInput
                value={company}
                onChangeText={setCompany}
                onFocus={() => setCompanyFocused(true)}
                onBlur={() => setCompanyFocused(false)}
                placeholder="Apex Developers"
                placeholderTextColor="#A1A1AA"
                className="p-0 font-semibold text-[28px] leading-[34px] tracking-[-0.03em] text-on-surface"
              />
            </View>

            {/* 2. Contact Section */}
            <View>
              <Text className="pb-2 font-medium text-[12px] uppercase tracking-wider text-on-surface-muted">
                Contact
              </Text>

              {/* First name */}
              <View
                className="flex-row items-center justify-between gap-3 py-3.5"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View className="flex-row items-center gap-3">
                  <User size={16} color="#71717A" strokeWidth={1.5} />
                  <Text className="font-medium text-[15px] text-on-surface">
                    First name
                  </Text>
                </View>
                <TextInput
                  value={firstName}
                  onChangeText={setFirstName}
                  placeholder="Vikram"
                  placeholderTextColor="#71717A"
                  className="flex-1 p-0 text-right font-medium text-[15px] text-on-surface"
                />
              </View>

              {/* Last name */}
              <View
                className="flex-row items-center justify-between gap-3 py-3.5"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View className="flex-row items-center gap-3">
                  <User size={16} color="#71717A" strokeWidth={1.5} />
                  <Text className="font-medium text-[15px] text-on-surface">
                    Last name
                  </Text>
                </View>
                <TextInput
                  value={lastName}
                  onChangeText={setLastName}
                  placeholder="Mehta"
                  placeholderTextColor="#71717A"
                  className="flex-1 p-0 text-right font-medium text-[15px] text-on-surface"
                />
              </View>

              {/* Contact number */}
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
                    Contact number
                  </Text>
                </View>
                <TextInput
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="+91 98201 44120"
                  placeholderTextColor="#71717A"
                  keyboardType="phone-pad"
                  className="flex-1 p-0 text-right font-medium text-[15px] text-on-surface"
                  style={{ fontVariant: ["tabular-nums"] }}
                />
              </View>

              {/* Client email */}
              <View
                className="flex-row items-center justify-between gap-3 py-3.5"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View className="flex-row items-center gap-3">
                  <Mail size={16} color="#71717A" strokeWidth={1.5} />
                  <Text className="font-medium text-[15px] text-on-surface">
                    Client email
                  </Text>
                </View>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="client@apex.com"
                  placeholderTextColor="#71717A"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  className="flex-1 p-0 text-right font-medium text-[15px] text-on-surface"
                />
              </View>

              {/* Client location */}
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
                  placeholder="City or office address"
                  placeholderTextColor="#71717A"
                  className="flex-1 p-0 text-right font-medium text-[15px] text-on-surface"
                />
              </View>
            </View>
            </>
            )}

            {/* 3. Commercials Section */}
            {canBudget && (
            <View>
              <Text className="pb-2 font-medium text-[12px] uppercase tracking-wider text-on-surface-muted">
                Commercials
              </Text>

              {/* Currency */}
              <Pressable
                onPress={() => setActiveSheet("currency")}
                className="flex-row items-center justify-between gap-3 py-3.5 active:bg-surface-tonal"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View className="flex-row items-center gap-3">
                  <Banknote size={16} color="#71717A" strokeWidth={1.5} />
                  <Text className="font-medium text-[15px] text-on-surface">
                    Currency
                  </Text>
                </View>
                <View className="flex-row items-center gap-1">
                  <Text className="font-medium text-[15px] text-on-surface">
                    {currencyLabel}
                  </Text>
                  <ChevronRight size={16} color="#71717A" strokeWidth={1.5} />
                </View>
              </Pressable>

              {/* Budget */}
              <View
                className="flex-row items-center justify-between gap-3 py-3.5"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View className="flex-row items-center gap-3">
                  <Wallet size={16} color="#71717A" strokeWidth={1.5} />
                  <Text className="font-medium text-[15px] text-on-surface">
                    Budget
                  </Text>
                </View>
                <TextInput
                  value={budget}
                  onChangeText={setBudget}
                  placeholder="2500000.00"
                  placeholderTextColor="#71717A"
                  keyboardType="decimal-pad"
                  className="flex-1 p-0 text-right font-medium text-[15px] text-on-surface"
                  style={{ fontVariant: ["tabular-nums"] }}
                />
              </View>

              {/* Contract type */}
              <Pressable
                onPress={() => setActiveSheet("contract_type")}
                className="flex-row items-center justify-between gap-3 py-3.5 active:bg-surface-tonal"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View className="flex-row items-center gap-3">
                  <FileText size={16} color="#71717A" strokeWidth={1.5} />
                  <Text className="font-medium text-[15px] text-on-surface">
                    Contract type
                  </Text>
                </View>
                <View className="flex-row items-center gap-1">
                  <Text className="font-medium text-[15px] text-on-surface">
                    {contractType}
                  </Text>
                  <ChevronRight size={16} color="#71717A" strokeWidth={1.5} />
                </View>
              </Pressable>

              {/* Payment terms */}
              <Pressable
                onPress={() => setActiveSheet("payment_terms")}
                className="flex-row items-center justify-between gap-3 py-3.5 active:bg-surface-tonal"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View className="flex-row items-center gap-3">
                  <Clock size={16} color="#71717A" strokeWidth={1.5} />
                  <Text className="font-medium text-[15px] text-on-surface">
                    Payment terms
                  </Text>
                </View>
                <View className="flex-row items-center gap-1">
                  <Text className="font-medium text-[15px] text-on-surface">
                    {paymentTerms}
                  </Text>
                  <ChevronRight size={16} color="#71717A" strokeWidth={1.5} />
                </View>
              </Pressable>
            </View>
            )}

            {/* 4. Tax & Billing Section */}
            {canClient && (
            <View>
              <Text className="pb-2 font-medium text-[12px] uppercase tracking-wider text-on-surface-muted">
                Tax & Billing
              </Text>

              {/* GSTIN (optional) */}
              <View
                className="flex-row items-center justify-between gap-3 py-3.5"
                style={{
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: "#E4E4E7",
                }}
              >
                <View className="flex-row items-center gap-2">
                  <Hash size={16} color="#71717A" strokeWidth={1.5} />
                  <Text className="font-medium text-[15px] text-on-surface">
                    GSTIN
                  </Text>
                  <Text className="font-medium text-[12px] text-on-surface-muted">
                    (optional)
                  </Text>
                </View>
                <TextInput
                  value={gstin}
                  onChangeText={setGstin}
                  placeholder="27AABCU9603R1ZM"
                  placeholderTextColor="#71717A"
                  autoCapitalize="characters"
                  className="flex-1 p-0 text-right font-medium text-[15px] text-on-surface"
                  style={{ fontVariant: ["tabular-nums"] }}
                />
              </View>
            </View>
            )}
          </ScrollView>

          {/* Fixed Black "Create Site" Button */}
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
            className="rounded-t-2xl bg-surface p-5 gap-3"
          >
            <View
              className="flex-row items-center justify-between pb-2.5"
              style={{
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: "#E4E4E7",
              }}
            >
              <Text className="font-semibold text-[15px] tracking-[-0.02em] text-on-surface">
                {activeSheet === "currency"
                  ? "Currency"
                  : activeSheet === "contract_type"
                  ? "Contract type"
                  : "Payment terms"}
              </Text>
              <Pressable onPress={() => setActiveSheet(null)}>
                <Text className="font-medium text-[13px] text-on-surface-muted">
                  Done
                </Text>
              </Pressable>
            </View>

            {activeSheet === "currency" &&
              CURRENCIES.map((c, idx) => {
                const isSelected = currency === c.code;
                return (
                  <Pressable
                    key={c.code}
                    onPress={() => {
                      setCurrency(c.code);
                      setActiveSheet(null);
                    }}
                    className="flex-row items-center justify-between py-3.5 active:bg-surface-tonal"
                    style={
                      idx < CURRENCIES.length - 1
                        ? {
                            borderBottomWidth: StyleSheet.hairlineWidth,
                            borderBottomColor: "#E4E4E7",
                          }
                        : undefined
                    }
                  >
                    <Text className="font-medium text-[15px] text-on-surface">
                      {c.label}
                    </Text>
                    {isSelected && (
                      <Check size={16} color="#09090B" strokeWidth={1.75} />
                    )}
                  </Pressable>
                );
              })}

            {activeSheet === "contract_type" &&
              CONTRACT_TYPES.map((ct, idx) => {
                const isSelected = contractType === ct;
                return (
                  <Pressable
                    key={ct}
                    onPress={() => {
                      setContractType(ct);
                      setActiveSheet(null);
                    }}
                    className="flex-row items-center justify-between py-3.5 active:bg-surface-tonal"
                    style={
                      idx < CONTRACT_TYPES.length - 1
                        ? {
                            borderBottomWidth: StyleSheet.hairlineWidth,
                            borderBottomColor: "#E4E4E7",
                          }
                        : undefined
                    }
                  >
                    <Text className="font-medium text-[15px] text-on-surface">
                      {ct}
                    </Text>
                    {isSelected && (
                      <Check size={16} color="#09090B" strokeWidth={1.75} />
                    )}
                  </Pressable>
                );
              })}

            {activeSheet === "payment_terms" &&
              PAYMENT_TERMS.map((pt, idx) => {
                const isSelected = paymentTerms === pt;
                return (
                  <Pressable
                    key={pt}
                    onPress={() => {
                      setPaymentTerms(pt);
                      setActiveSheet(null);
                    }}
                    className="flex-row items-center justify-between py-3.5 active:bg-surface-tonal"
                    style={
                      idx < PAYMENT_TERMS.length - 1
                        ? {
                            borderBottomWidth: StyleSheet.hairlineWidth,
                            borderBottomColor: "#E4E4E7",
                          }
                        : undefined
                    }
                  >
                    <Text className="font-medium text-[15px] text-on-surface">
                      {pt}
                    </Text>
                    {isSelected && (
                      <Check size={16} color="#09090B" strokeWidth={1.75} />
                    )}
                  </Pressable>
                );
              })}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
