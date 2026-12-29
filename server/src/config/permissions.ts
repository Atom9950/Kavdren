import { z } from "zod";

export const PERMISSION_KEYS = [
  "projects.view",
  "projects.create",
  "projects.edit",
  "daily_logs.view",
  "daily_logs.create",
  "issues.view",
  "issues.create",
  "issues.edit",
  "inventory.view",
  "inventory.create",
  "inventory.edit",
  "inventory.central_view",
  "inventory.central_edit",
  "material_requests.view",
  "material_requests.create",
  "material_requests.approve",
  "finance.vendors_view",
  "finance.vendors_create",
  "finance.orders_view",
  "finance.orders_create",
  "finance.orders_approve",
  "finance.orders_deliver",
  "finance.invoices_view",
  "finance.invoices_create",
  "finance.invoices_pay",
  "users.view",
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];

export type DataScope = "all" | "assigned";
export type FieldAccessLevel = "hidden" | "view" | "edit";

export const MODULES = [
  "projects",
  "inventory",
  "material_requests",
  "finance",
  "issues",
  "daily_logs",
  "users",
] as const;

export type ModuleKey = (typeof MODULES)[number];

export interface FieldGroupDefinition {
  key: string;
  label: string;
  fields: string[];
  alwaysVisible?: boolean;
  requiredForCreate?: boolean;
}

export interface ModuleSchemaDefinition {
  key: ModuleKey;
  label: string;
  permissions: {
    key: PermissionKey;
    label: string;
    action: "view" | "create" | "edit" | "approve" | "central_view" | "central_edit" | "vendors_view";
  }[];
  fieldGroups: FieldGroupDefinition[];
  alwaysVisibleFields: string[];
}

export const MODULE_SCHEMAS: ModuleSchemaDefinition[] = [
  {
    key: "projects",
    label: "Projects / Sites",
    permissions: [
      { key: "projects.view", label: "View sites", action: "view" },
      { key: "projects.create", label: "Create sites", action: "create" },
      { key: "projects.edit", label: "Edit site status & photos", action: "edit" },
    ],
    alwaysVisibleFields: ["id", "code", "name", "status"],
    fieldGroups: [
      {
        key: "basic",
        label: "Basic Info",
        alwaysVisible: true,
        requiredForCreate: true,
        fields: ["code", "name", "status", "location", "projectType", "phaseLabel", "photoUrls"],
      },
      {
        key: "schedule",
        label: "Schedule",
        fields: ["startDate", "endDate"],
      },
      {
        key: "team",
        label: "Team & Labor",
        requiredForCreate: true,
        fields: ["managerId", "manager", "storeManagerId", "storeManager", "workersRecruited", "workerBatchName", "members"],
      },
      {
        key: "client",
        label: "Client Details",
        fields: [
          "clientName",
          "clientFirstName",
          "clientLastName",
          "clientCompany",
          "clientPhone",
          "clientEmail",
          "clientLocation",
          "clientGstin",
        ],
      },
      {
        key: "budget",
        label: "Budget & Contract",
        fields: ["budget", "currency", "contractType", "paymentTerms"],
      },
    ],
  },
  {
    key: "inventory",
    label: "Inventory & Stock",
    permissions: [
      { key: "inventory.view", label: "View site stock", action: "view" },
      { key: "inventory.create", label: "Add site stock items", action: "create" },
      { key: "inventory.edit", label: "Adjust site stock", action: "edit" },
      { key: "inventory.central_view", label: "View central stock (no site)", action: "central_view" },
      { key: "inventory.central_edit", label: "Add & adjust central stock", action: "central_edit" },
    ],
    alwaysVisibleFields: ["id", "sku", "name", "unit", "location", "projectId"],
    fieldGroups: [
      {
        key: "basic",
        label: "Item Details",
        alwaysVisible: true,
        requiredForCreate: true,
        fields: ["sku", "name", "unit", "location", "projectId"],
      },
      {
        key: "stock",
        label: "Stock Levels & Thresholds",
        fields: ["quantity", "minThreshold"],
      },
    ],
  },
  {
    key: "material_requests",
    label: "Material Requests",
    permissions: [
      { key: "material_requests.view", label: "View material requests", action: "view" },
      { key: "material_requests.create", label: "Create material requests", action: "create" },
      { key: "material_requests.approve", label: "Approve or reject requests", action: "approve" },
    ],
    alwaysVisibleFields: ["id", "code", "projectId", "project", "status"],
    fieldGroups: [
      {
        key: "basic",
        label: "Request Summary",
        alwaysVisible: true,
        requiredForCreate: true,
        fields: ["code", "projectId", "project", "status", "items"],
      },
      {
        key: "details",
        label: "Notes & Requester",
        fields: ["notes", "requestedBy", "requestedById", "approvedBy", "approvedById"],
      },
    ],
  },
  {
    key: "finance",
    label: "Finance (Vendors, POs, Delivery, Invoices, Payments)",
    permissions: [
      { key: "finance.vendors_view", label: "View vendors (no site)", action: "vendors_view" },
      { key: "finance.vendors_create", label: "Create vendors", action: "create" },
      { key: "finance.orders_view", label: "View purchase orders", action: "view" },
      { key: "finance.orders_create", label: "Create purchase orders", action: "create" },
      { key: "finance.orders_approve", label: "Approve or reject purchase orders", action: "approve" },
      { key: "finance.orders_deliver", label: "Mark purchase orders delivered", action: "edit" },
      { key: "finance.invoices_view", label: "View invoices", action: "view" },
      { key: "finance.invoices_create", label: "Create invoices", action: "create" },
      { key: "finance.invoices_pay", label: "Mark invoices paid", action: "edit" },
    ],
    alwaysVisibleFields: ["id", "code", "invoiceNumber", "projectId", "project", "status", "name", "partyName", "vendor", "vendorId"],
    fieldGroups: [
      {
        key: "basic",
        label: "Document & Party",
        alwaysVisible: true,
        requiredForCreate: true,
        fields: ["code", "invoiceNumber", "projectId", "project", "vendorId", "vendor", "partyName", "name", "phone", "gstNumber", "category", "status"],
      },
      {
        key: "amounts",
        label: "Amounts & Due Dates",
        requiredForCreate: true,
        fields: ["totalAmount", "subtotal", "taxAmount", "total", "dueDate"],
      },
    ],
  },
  {
    key: "issues",
    label: "Site Issues",
    permissions: [
      { key: "issues.view", label: "View issues", action: "view" },
      { key: "issues.create", label: "Report issues", action: "create" },
      { key: "issues.edit", label: "Update issue status", action: "edit" },
    ],
    alwaysVisibleFields: ["id", "title", "status", "projectId", "project"],
    fieldGroups: [
      {
        key: "basic",
        label: "Issue Summary",
        alwaysVisible: true,
        requiredForCreate: true,
        fields: ["projectId", "project", "title", "status"],
      },
      {
        key: "details",
        label: "Priority, Photos & Reporter",
        fields: ["priority", "photoUrl", "reportedBy", "reportedById"],
      },
    ],
  },
  {
    key: "daily_logs",
    label: "Daily Progress Logs",
    permissions: [
      { key: "daily_logs.view", label: "View daily logs", action: "view" },
      { key: "daily_logs.create", label: "Create daily logs", action: "create" },
    ],
    alwaysVisibleFields: ["id", "projectId", "project", "date", "workSummary"],
    fieldGroups: [
      {
        key: "basic",
        label: "Work Summary",
        alwaysVisible: true,
        requiredForCreate: true,
        fields: ["projectId", "project", "date", "workSummary"],
      },
      {
        key: "details",
        label: "Labor, Weather & Photos",
        requiredForCreate: true,
        fields: ["laborCount", "weather", "photoUrls", "createdBy", "createdById"],
      },
    ],
  },
  {
    key: "users",
    label: "Team Directory",
    permissions: [
      { key: "users.view", label: "View team members", action: "view" },
    ],
    alwaysVisibleFields: ["id", "name", "role", "roleId", "status"],
    fieldGroups: [
      {
        key: "basic",
        label: "Member Profile",
        alwaysVisible: true,
        fields: ["name", "role", "roleId", "status"],
      },
      {
        key: "contact",
        label: "Email & Last Login",
        fields: ["email", "lastLogin"],
      },
    ],
  },
];

export interface RolePolicy {
  scope: DataScope;
  permissions: Record<PermissionKey, boolean>;
  fieldAccess: Record<ModuleKey, Record<string, FieldAccessLevel>>;
}

export function emptyPolicy(): RolePolicy {
  const permissions = {} as Record<PermissionKey, boolean>;
  for (const key of PERMISSION_KEYS) {
    permissions[key] = false;
  }

  const fieldAccess = {} as Record<ModuleKey, Record<string, FieldAccessLevel>>;
  for (const mod of MODULE_SCHEMAS) {
    fieldAccess[mod.key] = {};
    for (const fg of mod.fieldGroups) {
      fieldAccess[mod.key][fg.key] = fg.alwaysVisible ? "view" : "hidden";
    }
  }

  return {
    scope: "assigned",
    permissions,
    fieldAccess,
  };
}

export function fullAdminPolicy(): RolePolicy {
  const permissions = {} as Record<PermissionKey, boolean>;
  for (const key of PERMISSION_KEYS) {
    permissions[key] = true;
  }

  const fieldAccess = {} as Record<ModuleKey, Record<string, FieldAccessLevel>>;
  for (const mod of MODULE_SCHEMAS) {
    fieldAccess[mod.key] = {};
    for (const fg of mod.fieldGroups) {
      fieldAccess[mod.key][fg.key] = "edit";
    }
  }

  return {
    scope: "all",
    permissions,
    fieldAccess,
  };
}

export function normalizePolicy(raw: unknown): RolePolicy {
  const base = emptyPolicy();
  if (!raw || typeof raw !== "object") return base;
  const obj = raw as Record<string, unknown>;

  if (obj.scope === "all" || obj.scope === "assigned") {
    base.scope = obj.scope;
  }

  if (obj.permissions && typeof obj.permissions === "object") {
    const rawPerms = obj.permissions as Record<string, unknown>;
    for (const key of PERMISSION_KEYS) {
      base.permissions[key] = rawPerms[key] === true;
    }
  }

  if (obj.fieldAccess && typeof obj.fieldAccess === "object") {
    const rawFA = obj.fieldAccess as Record<string, unknown>;
    for (const mod of MODULE_SCHEMAS) {
      const modFA = rawFA[mod.key];
      if (!modFA || typeof modFA !== "object") continue;
      for (const fg of mod.fieldGroups) {
        const val = (modFA as Record<string, unknown>)[fg.key];
        if (val === "hidden" || val === "view" || val === "edit") {
          base.fieldAccess[mod.key][fg.key] =
            fg.alwaysVisible && val === "hidden" ? "view" : val;
        }
      }
    }
  }

  return base;
}

/**
 * Normalizes a draft policy while preserving `null` for unselected
 * `projects.schedule` / `client` / `budget` when `projects.create` is enabled.
 */
export function normalizeDraftPolicy(raw: unknown): Record<string, unknown> {
  const normalized = normalizePolicy(raw) as unknown as {
    scope: DataScope;
    permissions: Record<PermissionKey, boolean>;
    fieldAccess: Record<string, Record<string, FieldAccessLevel | null>>;
  };
  if (
    raw &&
    typeof raw === "object" &&
    normalized.permissions["projects.create"] === true
  ) {
    const rawProjectsFA = (
      (raw as Record<string, unknown>).fieldAccess as Record<string, unknown> | undefined
    )?.projects as Record<string, unknown> | undefined;
    for (const key of ["schedule", "client", "budget"]) {
      const val = rawProjectsFA?.[key];
      if (val !== "hidden" && val !== "view" && val !== "edit") {
        normalized.fieldAccess.projects[key] = null;
      }
    }
  }
  return normalized as unknown as Record<string, unknown>;
}

export const rolePolicyInputSchema = z.object({
  scope: z.enum(["all", "assigned"]),
  permissions: z.record(z.string(), z.boolean()),
  fieldAccess: z.record(
    z.string(),
    z.record(z.string(), z.enum(["hidden", "view", "edit"]).nullable().optional())
  ),
});

export function policyHasAnyAccess(policy: RolePolicy): boolean {
  return PERMISSION_KEYS.some((key) => policy.permissions[key] === true);
}

export function validatePolicyForPublish(
  policy: RolePolicy,
  rawPolicy?: unknown
): string[] {
  const errors: string[] = [];

  if (rawPolicy && typeof rawPolicy === "object") {
    const rawFA = (rawPolicy as Record<string, unknown>).fieldAccess as
      | Record<string, Record<string, unknown>>
      | undefined;
    for (const mod of MODULE_SCHEMAS) {
      const hasCreate =
        policy.permissions[`${mod.key}.create` as PermissionKey] === true ||
        (mod.key === "finance" &&
          policy.permissions["finance.vendors_create"] === true);
      if (!hasCreate) continue;
      for (const fg of mod.fieldGroups) {
        if (fg.requiredForCreate) continue;
        const val = rawFA?.[mod.key]?.[fg.key];
        if (val !== "hidden" && val !== "view" && val !== "edit") {
          errors.push(`${mod.label}: Choose Hidden, View, or Edit for ${fg.label}.`);
        }
      }
    }
  }

  for (const mod of MODULE_SCHEMAS) {
    for (const fg of mod.fieldGroups) {
      const level = policy.fieldAccess[mod.key]?.[fg.key];
      if (fg.alwaysVisible && level === "hidden") {
        errors.push(`${mod.label}: "${fg.label}" cannot be hidden.`);
      }
    }

    const createPerm = `${mod.key}.create` as PermissionKey;
    const editPerm = `${mod.key}.edit` as PermissionKey;
    if (
      PERMISSION_KEYS.includes(createPerm) &&
      policy.permissions[createPerm] === true
    ) {
      if (
        PERMISSION_KEYS.includes(editPerm) &&
        policy.permissions[editPerm] !== true
      ) {
        errors.push(`${mod.label}: Create requires Edit to be enabled.`);
      }
      for (const fg of mod.fieldGroups) {
        if (fg.requiredForCreate && policy.fieldAccess[mod.key]?.[fg.key] !== "edit") {
          errors.push(
            `${mod.label}: "${fg.label}" must be set to Edit when Create is enabled.`
          );
        }
      }
    }
  }

  // Central stock edit implies ability to create/adjust central stock
  if (policy.permissions["inventory.central_edit"]) {
    if (!policy.permissions["inventory.central_view"]) {
      errors.push("Inventory: Central Stock Edit requires Central Stock View.");
    }
    if (policy.fieldAccess.inventory?.basic !== "edit" || policy.fieldAccess.inventory?.stock !== "edit") {
      errors.push("Inventory: Central Stock Edit requires Item Details and Stock Levels set to Edit.");
    }
  }

  // Approval permissions require view access to the related details and amounts
  if (policy.permissions["material_requests.approve"]) {
    if (!policy.permissions["material_requests.view"]) {
      errors.push("Material Requests: Approve requires View Material Requests.");
    }
    if (policy.fieldAccess.material_requests?.details === "hidden") {
      errors.push("Material Requests: Approve requires Notes & Requester to be View or Edit.");
    }
  }

  if (
    policy.permissions["finance.orders_create"] ||
    policy.permissions["finance.invoices_create"] ||
    policy.permissions["finance.vendors_create"]
  ) {
    if (policy.fieldAccess.finance?.basic !== "edit") {
      errors.push("Finance: Document & Party must be set to Edit when Create is enabled.");
    }
    if (
      (policy.permissions["finance.orders_create"] ||
        policy.permissions["finance.invoices_create"]) &&
      policy.fieldAccess.finance?.amounts !== "edit"
    ) {
      errors.push("Finance: Amounts & Due Dates must be set to Edit when creating orders or invoices.");
    }
  }

  if (policy.permissions["finance.orders_approve"]) {
    if (!policy.permissions["finance.orders_view"]) {
      errors.push("Finance: Approve Purchase Orders requires View Purchase Orders.");
    }
    if (policy.fieldAccess.finance?.amounts === "hidden") {
      errors.push("Finance: Approve Purchase Orders requires Amounts & Due Dates to be View or Edit.");
    }
  }

  return errors;
}

