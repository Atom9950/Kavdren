import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, Check, Lock, Plus, Trash2 } from "lucide-react-native";
import { useAuth } from "../../contexts/AuthContext";
import { apiRequest, FieldAccessLevel } from "../../lib/api";

interface RolePolicy {
  scope: "all" | "assigned";
  permissions: Record<string, boolean>;
  fieldAccess: Record<string, Record<string, FieldAccessLevel | null>>;
}

interface RoleItem {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  isSystemAdmin: boolean;
  isSystem: boolean;
  policyVersion: number;
  publishedPolicy: RolePolicy;
  draftPolicy: RolePolicy | null;
  hasDraft: boolean;
  userCount: number;
  pendingInviteCount: number;
}

interface ModuleSchema {
  key: string;
  label: string;
  permissions: { key: string; label: string; action: string }[];
  fieldGroups: {
    key: string;
    label: string;
    alwaysVisible?: boolean;
    requiredForCreate?: boolean;
  }[];
}

function emptyPolicyFromSchema(modules: ModuleSchema[]): RolePolicy {
  const permissions: Record<string, boolean> = {};
  const fieldAccess: Record<string, Record<string, FieldAccessLevel>> = {};
  for (const mod of modules) {
    for (const p of mod.permissions) {
      permissions[p.key] = false;
    }
    fieldAccess[mod.key] = {};
    for (const fg of mod.fieldGroups) {
      fieldAccess[mod.key][fg.key] = fg.alwaysVisible ? "view" : "hidden";
    }
  }
  return { scope: "assigned", permissions, fieldAccess };
}

export default function AdminRolesPage() {
  const router = useRouter();
  const params = useLocalSearchParams<{ token?: string }>();
  const { user, isAdmin, signInWithWebToken, refreshAccess } = useAuth();

  const [exchangingToken, setExchangingToken] = useState(Boolean(params.token));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [accessConfigured, setAccessConfigured] = useState(false);
  const [modules, setModules] = useState<ModuleSchema[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);

  const [newRoleName, setNewRoleName] = useState("");
  const [editName, setEditName] = useState("");
  const [draftPolicy, setDraftPolicy] = useState<RolePolicy | null>(null);

  // Exchange one-time mobile setup token if provided
  useEffect(() => {
    const token = typeof params.token === "string" ? params.token : undefined;
    if (!token) {
      setExchangingToken(false);
      return;
    }
    (async () => {
      try {
        await signInWithWebToken(token);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "Invalid or expired setup link"
        );
      } finally {
        setExchangingToken(false);
      }
    })();
  }, [params.token, signInWithWebToken]);

  const selectedRoleIdRef = useRef<string | null>(null);
  selectedRoleIdRef.current = selectedRoleId;

  const loadData = useCallback(
    async (preferredRoleId?: string, showFullSpinner = false) => {
      if (!user?.role?.isSystemAdmin) {
        setLoading(false);
        return;
      }
      if (showFullSpinner) {
        setLoading(true);
      }
      setErrorMsg(null);
      try {
        const [schemaRes, rolesRes] = await Promise.all([
          apiRequest<{ modules: ModuleSchema[] }>("/roles/schema"),
          apiRequest<{ accessConfigured: boolean; roles: RoleItem[] }>("/roles"),
        ]);
        setModules(schemaRes.modules);
        setRoles(rolesRes.roles);
        setAccessConfigured(rolesRes.accessConfigured);

        const targetId = preferredRoleId ?? selectedRoleIdRef.current;
        const target =
          rolesRes.roles.find((r) => r.id === targetId) ??
          rolesRes.roles.find((r) => !r.isSystemAdmin) ??
          rolesRes.roles[0] ??
          null;

        if (target) {
          setSelectedRoleId(target.id);
          setEditName(target.name);
          setDraftPolicy(
            JSON.parse(
              JSON.stringify(target.draftPolicy ?? target.publishedPolicy)
            )
          );
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "Failed to load roles"
        );
      } finally {
        setLoading(false);
      }
    },
    [user?.role?.isSystemAdmin]
  );

  useEffect(() => {
    if (!exchangingToken && user?.role?.isSystemAdmin) {
      loadData(undefined, true);
    } else if (!exchangingToken) {
      setLoading(false);
    }
  }, [exchangingToken, user?.role?.isSystemAdmin, loadData]);

  const selectedRole = roles.find((r) => r.id === selectedRoleId) ?? null;

  const selectRole = (role: RoleItem) => {
    setSelectedRoleId(role.id);
    setEditName(role.name);
    setDraftPolicy(
      JSON.parse(JSON.stringify(role.draftPolicy ?? role.publishedPolicy))
    );
    setErrorMsg(null);
    setStatusMsg(null);
  };

  const handleCreateRole = async () => {
    const trimmed = newRoleName.trim();
    if (!trimmed) {
      setErrorMsg("Enter a role name first.");
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const blank = emptyPolicyFromSchema(modules);
      const res = await apiRequest<{ role: { id: string } }>("/roles", {
        method: "POST",
        body: JSON.stringify({ name: trimmed, draftPolicy: blank }),
      });
      setNewRoleName("");
      setSelectedRoleId(res.role.id);
      await loadData(res.role.id);
      setStatusMsg(`Created draft role "${trimmed}". Configure access and click Publish.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to create role");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!selectedRole || selectedRole.isSystemAdmin || !draftPolicy) return;
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await apiRequest(`/roles/${selectedRole.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: editName.trim() || selectedRole.name,
          draftPolicy,
        }),
      });
      setStatusMsg("Draft saved. Click Publish to apply changes live.");
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save draft");
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!selectedRole || selectedRole.isSystemAdmin || !draftPolicy) return;
    for (const mod of modules) {
      const fa = draftPolicy.fieldAccess[mod.key] ?? {};
      for (const fg of mod.fieldGroups) {
        if (fa[fg.key] === null) {
          setErrorMsg(
            `${mod.label}: Choose Hidden, View, or Edit for ${fg.label} before publishing.`
          );
          return;
        }
      }
    }
    setPublishing(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      // Save latest edits then publish
      await apiRequest(`/roles/${selectedRole.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: editName.trim() || selectedRole.name,
          draftPolicy,
        }),
      });
      const res = await apiRequest<{ accessConfigured: boolean }>(
        `/roles/${selectedRole.id}/publish`,
        {
          method: "POST",
          body: JSON.stringify({ policy: draftPolicy }),
        }
      );
      setAccessConfigured(res.accessConfigured);
      await refreshAccess();
      await loadData();
      setStatusMsg("Published! Changes apply from the next request.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to publish role");
    } finally {
      setPublishing(false);
    }
  };

  const handleDeleteRole = async () => {
    if (!selectedRole || selectedRole.isSystemAdmin) return;
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await apiRequest(`/roles/${selectedRole.id}`, { method: "DELETE" });
      setSelectedRoleId(null);
      setStatusMsg(`Deleted role "${selectedRole.name}".`);
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete role");
    } finally {
      setSaving(false);
    }
  };

  const togglePermission = (mod: ModuleSchema, permKey: string, val: boolean) => {
    if (!draftPolicy || selectedRole?.isSystemAdmin) return;
    const nextPermissions = { ...draftPolicy.permissions, [permKey]: val };
    const nextFieldAccess = {
      ...draftPolicy.fieldAccess,
      [mod.key]: { ...(draftPolicy.fieldAccess[mod.key] ?? {}) },
    };

    // When Create is enabled, automatically enable Edit (if present), lock required-for-create
    // field groups to Edit, and clear optional field groups so Admin explicitly chooses
    if (val && (permKey.endsWith(".create") || permKey === "finance.vendors_create")) {
      const editKey = `${mod.key}.edit`;
      if (mod.permissions.some((p) => p.key === editKey)) {
        nextPermissions[editKey] = true;
      }
      for (const fg of mod.fieldGroups) {
        if (fg.requiredForCreate) {
          nextFieldAccess[mod.key][fg.key] = "edit";
        } else {
          nextFieldAccess[mod.key][fg.key] = null;
        }
      }
    }

    // Finance orders_create / invoices_create require both Document & Party and Amounts set to Edit
    if (
      val &&
      (permKey === "finance.orders_create" || permKey === "finance.invoices_create")
    ) {
      nextFieldAccess.finance.basic = "edit";
      nextFieldAccess.finance.amounts = "edit";
    } else if (
      permKey === "finance.vendors_create" &&
      val &&
      !nextPermissions["finance.orders_create"] &&
      !nextPermissions["finance.invoices_create"]
    ) {
      nextFieldAccess.finance.basic = "edit";
      nextFieldAccess.finance.amounts = null;
    }

    setDraftPolicy({
      ...draftPolicy,
      permissions: nextPermissions,
      fieldAccess: nextFieldAccess,
    });
  };

  const setFieldLevel = (
    moduleKey: string,
    groupKey: string,
    level: FieldAccessLevel
  ) => {
    if (!draftPolicy || selectedRole?.isSystemAdmin) return;
    setDraftPolicy({
      ...draftPolicy,
      fieldAccess: {
        ...draftPolicy.fieldAccess,
        [moduleKey]: {
          ...(draftPolicy.fieldAccess[moduleKey] ?? {}),
          [groupKey]: level,
        },
      },
    });
  };

  if (exchangingToken || loading) {
    return (
      <SafeAreaView className="flex-1 bg-surface items-center justify-center">
        <ActivityIndicator color="#09090B" />
        <Text className="mt-3 text-sm text-on-surface-muted">
          Loading role configuration...
        </Text>
      </SafeAreaView>
    );
  }

  if (!user || !isAdmin) {
    return (
      <SafeAreaView className="flex-1 bg-surface items-center justify-center px-6">
        <Text className="font-semibold text-lg text-on-surface">
          Admin Access Required
        </Text>
        <Text className="mt-2 text-center text-sm text-on-surface-muted">
          {errorMsg || "Only an active Admin can configure roles."}
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-surface">
      <View
        className="flex-row items-center justify-between px-6 py-4 bg-surface"
        style={{
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: "#E4E4E7",
        }}
      >
        <View className="flex-row items-center gap-3">
          {accessConfigured && (
            <Pressable
              onPress={() => router.replace("/(tabs)")}
              className="h-9 w-9 items-center justify-center rounded-full bg-surface-tonal"
            >
              <ArrowLeft size={18} color="#09090B" strokeWidth={1.5} />
            </Pressable>
          )}
          <View>
            <Text className="font-semibold text-lg text-on-surface">
              Role & Access Setup
            </Text>
            <Text className="text-xs text-on-surface-muted">
              {accessConfigured
                ? "App access is active. Published changes apply on the next request."
                : "Create and publish at least one role with access to unlock the app."}
            </Text>
          </View>
        </View>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="p-6 gap-6 max-w-5xl w-full self-center">
        {errorMsg && (
          <View className="rounded-xl bg-red-50 border border-red-200 px-4 py-3">
            <Text className="text-sm text-red-700 font-medium">{errorMsg}</Text>
          </View>
        )}
        {statusMsg && (
          <View className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3">
            <Text className="text-sm text-emerald-800 font-medium">{statusMsg}</Text>
          </View>
        )}

        {/* Create New Role */}
        <View className="rounded-2xl bg-surface-tonal p-4 gap-3">
          <Text className="font-semibold text-sm text-on-surface">
            Create New Role
          </Text>
          <View className="flex-row gap-3 items-center">
            <TextInput
              value={newRoleName}
              onChangeText={setNewRoleName}
              placeholder="Type role name (e.g. Site Supervisor)"
              placeholderTextColor="#A1A1AA"
              className="flex-1 rounded-xl bg-surface px-3.5 py-2.5 text-sm text-on-surface border border-zinc-200"
            />
            <Pressable
              onPress={handleCreateRole}
              disabled={saving}
              className="flex-row items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 active:opacity-85"
            >
              <Plus size={16} color="#FFFFFF" strokeWidth={1.75} />
              <Text className="font-semibold text-sm text-white">Create</Text>
            </Pressable>
          </View>
        </View>

        {/* Role Selector Tabs */}
        <View className="flex-row flex-wrap gap-2">
          {roles.map((r) => {
            const active = r.id === selectedRoleId;
            return (
              <Pressable
                key={r.id}
                onPress={() => selectRole(r)}
                className={`flex-row items-center gap-2 rounded-xl px-4 py-2.5 border ${
                  active
                    ? "bg-primary border-primary"
                    : "bg-surface border-zinc-200"
                }`}
              >
                {r.isSystemAdmin && (
                  <Lock
                    size={14}
                    color={active ? "#FFFFFF" : "#71717A"}
                    strokeWidth={1.5}
                  />
                )}
                <Text
                  className={`text-sm font-medium ${
                    active ? "text-white" : "text-on-surface"
                  }`}
                >
                  {r.name}
                </Text>
                <Text
                  className={`text-xs ${
                    active ? "text-zinc-300" : "text-on-surface-muted"
                  }`}
                >
                  ({r.userCount})
                </Text>
                {r.hasDraft && !r.isSystemAdmin && (
                  <View className="h-2 w-2 rounded-full bg-amber-400" />
                )}
              </Pressable>
            );
          })}
        </View>

        {selectedRole && draftPolicy && (
          <View className="rounded-2xl border border-zinc-200 p-5 gap-6 bg-surface">
            {/* Role Header & Actions */}
            <View className="flex-row flex-wrap items-center justify-between gap-4">
              <View className="flex-1 min-w-[220px] gap-1">
                <Text className="text-xs font-medium text-on-surface-muted">
                  Role Name
                </Text>
                <TextInput
                  value={editName}
                  onChangeText={setEditName}
                  editable={!selectedRole.isSystemAdmin}
                  className="rounded-xl bg-surface-tonal px-3.5 py-2 text-base font-semibold text-on-surface"
                />
              </View>

              {!selectedRole.isSystemAdmin ? (
                <View className="flex-row items-center gap-2.5">
                  <Pressable
                    onPress={handleDeleteRole}
                    disabled={
                      saving ||
                      selectedRole.userCount > 0 ||
                      selectedRole.pendingInviteCount > 0
                    }
                    className={`flex-row items-center gap-1.5 rounded-xl px-3.5 py-2.5 border ${
                      selectedRole.userCount > 0 ||
                      selectedRole.pendingInviteCount > 0
                        ? "border-zinc-200 opacity-40"
                        : "border-red-200 bg-red-50"
                    }`}
                  >
                    <Trash2 size={15} color="#DC2626" strokeWidth={1.5} />
                    <Text className="text-sm font-medium text-red-600">
                      Delete
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={handleSaveDraft}
                    disabled={saving || publishing}
                    className="rounded-xl bg-surface-tonal px-4 py-2.5 border border-zinc-200"
                  >
                    <Text className="text-sm font-medium text-on-surface">
                      {saving ? "Saving..." : "Save Draft"}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={handlePublish}
                    disabled={saving || publishing}
                    className="flex-row items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5"
                  >
                    <Check size={15} color="#FFFFFF" strokeWidth={1.75} />
                    <Text className="text-sm font-semibold text-white">
                      {publishing ? "Publishing..." : "Publish"}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <View className="flex-row items-center gap-1.5 rounded-xl bg-surface-tonal px-3.5 py-2">
                  <Lock size={14} color="#71717A" strokeWidth={1.5} />
                  <Text className="text-xs font-medium text-on-surface-muted">
                    Admin is locked with full access
                  </Text>
                </View>
              )}
            </View>

            {/* Site Scope */}
            <View className="gap-2">
              <Text className="font-semibold text-sm text-on-surface">
                Site Data Scope
              </Text>
              <View className="flex-row gap-3">
                {(["assigned", "all"] as const).map((scopeOpt) => {
                  const active = draftPolicy.scope === scopeOpt;
                  return (
                    <Pressable
                      key={scopeOpt}
                      disabled={selectedRole.isSystemAdmin}
                      onPress={() =>
                        setDraftPolicy({ ...draftPolicy, scope: scopeOpt })
                      }
                      className={`rounded-xl px-4 py-2.5 border ${
                        active
                          ? "bg-primary border-primary"
                          : "bg-surface border-zinc-200"
                      }`}
                    >
                      <Text
                        className={`text-sm font-medium ${
                          active ? "text-white" : "text-on-surface"
                        }`}
                      >
                        {scopeOpt === "all" ? "All Sites" : "Assigned Sites Only"}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Modules: Permissions & Field Groups */}
            <View className="gap-5">
              {modules.map((mod) => (
                <View
                  key={mod.key}
                  className="rounded-xl border border-zinc-200 p-4 gap-4"
                >
                  <Text className="font-semibold text-base text-on-surface">
                    {mod.label}
                  </Text>

                  {/* Action Switches */}
                  <View className="gap-2.5">
                    {mod.permissions.map((perm) => {
                      const enabled = draftPolicy.permissions[perm.key] === true;
                      const lockedByCreate =
                        perm.key === `${mod.key}.edit` &&
                        draftPolicy.permissions[`${mod.key}.create`] === true;
                      return (
                        <View
                          key={perm.key}
                          className="flex-row items-center justify-between py-1"
                        >
                          <View className="flex-1 pr-3">
                            <Text className="text-sm text-on-surface">
                              {perm.label}
                            </Text>
                            {lockedByCreate && (
                              <Text className="text-[11px] text-on-surface-muted">
                                Required when Create is enabled
                              </Text>
                            )}
                          </View>
                          <Switch
                            value={enabled}
                            disabled={
                              selectedRole.isSystemAdmin || lockedByCreate
                            }
                            onValueChange={(v) =>
                              togglePermission(mod, perm.key, v)
                            }
                          />
                        </View>
                      );
                    })}
                  </View>

                  {/* Field Groups */}
                  <View className="gap-2.5 pt-2 border-t border-zinc-100">
                    <Text className="text-xs font-medium text-on-surface-muted uppercase tracking-wider">
                      Field Groups
                    </Text>
                    <View className="rounded-xl bg-surface-tonal p-3 gap-1">
                      <Text className="text-xs font-semibold text-on-surface">
                        {mod.key === "projects" &&
                        draftPolicy.permissions["projects.create"] === true
                          ? "Choose Hidden, View, or Edit for Schedule, Client Details, and Budget & Contract:"
                          : "Choose Hidden, View, or Edit:"}
                      </Text>
                      <Text className="text-[11px] text-on-surface-muted">
                        • Hidden: Hidden fields do not appear in the create form.
                      </Text>
                      <Text className="text-[11px] text-on-surface-muted">
                        • View: Allows entry during creation only, then read-only.
                      </Text>
                      <Text className="text-[11px] text-on-surface-muted">
                        • Edit: Allows entry during creation and later changes.
                      </Text>
                    </View>
                    {mod.fieldGroups.map((fg) => {
                      const rawLevel = draftPolicy.fieldAccess[mod.key]?.[fg.key];
                      const current =
                        rawLevel === undefined
                          ? fg.alwaysVisible
                            ? "view"
                            : "hidden"
                          : rawLevel;
                      const hasCreateEnabled =
                        draftPolicy.permissions[`${mod.key}.create`] === true ||
                        (mod.key === "finance" &&
                          draftPolicy.permissions["finance.vendors_create"] === true);
                      const needsChoice =
                        hasCreateEnabled &&
                        !fg.requiredForCreate &&
                        current === null;
                      const lockedEditByCreate =
                        Boolean(fg.requiredForCreate) &&
                        (draftPolicy.permissions[`${mod.key}.create`] === true ||
                          (mod.key === "finance" &&
                            (draftPolicy.permissions["finance.orders_create"] === true ||
                              draftPolicy.permissions["finance.invoices_create"] === true ||
                              (fg.key === "basic" &&
                                draftPolicy.permissions["finance.vendors_create"] === true))));
                      const levels: FieldAccessLevel[] = fg.alwaysVisible
                        ? ["view", "edit"]
                        : ["hidden", "view", "edit"];

                      return (
                        <View
                          key={fg.key}
                          className="flex-row flex-wrap items-center justify-between gap-2 py-1"
                        >
                          <View>
                            <Text className="text-sm font-medium text-on-surface">
                              {fg.label}
                            </Text>
                            {fg.alwaysVisible && (
                              <Text className="text-[11px] text-on-surface-muted">
                                Basic identifying fields are always visible
                              </Text>
                            )}
                            {lockedEditByCreate && (
                              <Text className="text-[11px] text-on-surface-muted">
                                Locked to Edit while Create is enabled
                              </Text>
                            )}
                            {needsChoice && (
                              <Text className="text-[11px] font-medium text-amber-600">
                                Choose Hidden, View, or Edit
                              </Text>
                            )}
                          </View>

                          <View className="flex-row rounded-lg bg-surface-tonal p-0.5">
                            {levels.map((lvl) => {
                              const active = current === lvl;
                              const disabled =
                                selectedRole.isSystemAdmin ||
                                (lockedEditByCreate && lvl !== "edit");
                              return (
                                <Pressable
                                  key={lvl}
                                  disabled={disabled}
                                  onPress={() =>
                                    setFieldLevel(mod.key, fg.key, lvl)
                                  }
                                  className={`px-3 py-1 rounded-md ${
                                    active ? "bg-primary" : ""
                                  } ${disabled && !active ? "opacity-35" : ""}`}
                                >
                                  <Text
                                    className={`text-xs font-medium capitalize ${
                                      active
                                        ? "text-white"
                                        : "text-on-surface-muted"
                                    }`}
                                  >
                                    {lvl}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

