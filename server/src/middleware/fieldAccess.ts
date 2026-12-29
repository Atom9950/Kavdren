import {
  FieldAccessLevel,
  MODULE_SCHEMAS,
  ModuleKey,
  RolePolicy,
} from "../config/permissions";

const schemaByModule = new Map(MODULE_SCHEMAS.map((m) => [m.key, m]));

export function getFieldGroupLevel(
  policy: RolePolicy,
  module: ModuleKey,
  groupKey: string
): FieldAccessLevel {
  return policy.fieldAccess[module]?.[groupKey] ?? "hidden";
}

/**
 * Strips fields belonging to `hidden` field groups from a single record.
 * Basic identifying fields in `alwaysVisibleFields` are never stripped.
 */
export function filterRecordFields<T extends Record<string, unknown>>(
  module: ModuleKey,
  record: T,
  policy: RolePolicy
): Partial<T> {
  const schema = schemaByModule.get(module);
  if (!schema) return record;

  const hiddenFields = new Set<string>();
  const alwaysVisible = new Set(schema.alwaysVisibleFields);

  for (const fg of schema.fieldGroups) {
    if (fg.alwaysVisible) continue;
    const level = getFieldGroupLevel(policy, module, fg.key);
    if (level === "hidden") {
      for (const field of fg.fields) {
        if (!alwaysVisible.has(field)) {
          hiddenFields.add(field);
        }
      }
    }
  }

  if (hiddenFields.size === 0) return record;

  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (!hiddenFields.has(key)) {
      out[key] = value;
    }
  }
  return out as Partial<T>;
}

export function filterRecordsFields<T extends Record<string, unknown>>(
  module: ModuleKey,
  records: T[],
  policy: RolePolicy
): Partial<T>[] {
  return records.map((r) => filterRecordFields(module, r, policy));
}

/**
 * Validates that every field present in `body` belongs to a field group with
 * `edit` access for `policy`. Used on post-creation updates.
 */
export function assertWritableFields(
  module: ModuleKey,
  body: Record<string, unknown>,
  policy: RolePolicy
): { ok: true } | { ok: false; field: string; group: string; level: FieldAccessLevel } {
  const schema = schemaByModule.get(module);
  if (!schema) return { ok: true };

  for (const [key, value] of Object.entries(body)) {
    if (value === undefined) continue;
    for (const fg of schema.fieldGroups) {
      if (fg.fields.includes(key)) {
        const level = getFieldGroupLevel(policy, module, fg.key);
        if (level !== "edit") {
          return { ok: false, field: key, group: fg.label, level };
        }
      }
    }
  }

  return { ok: true };
}

/**
 * Validates fields on record creation:
 * - `hidden`: rejected (403)
 * - `view`: allowed during creation only
 * - `edit`: allowed during creation and later updates
 */
export function assertCreatableFields(
  module: ModuleKey,
  body: Record<string, unknown>,
  policy: RolePolicy
): { ok: true } | { ok: false; field: string; group: string; level: FieldAccessLevel } {
  const schema = schemaByModule.get(module);
  if (!schema) return { ok: true };

  for (const [key, value] of Object.entries(body)) {
    if (value === undefined) continue;
    for (const fg of schema.fieldGroups) {
      if (fg.fields.includes(key)) {
        const level = getFieldGroupLevel(policy, module, fg.key);
        if (level === "hidden") {
          return { ok: false, field: key, group: fg.label, level };
        }
      }
    }
  }

  return { ok: true };
}

