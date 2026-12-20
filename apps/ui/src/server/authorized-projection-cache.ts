import type {
  Account,
  AuthorizedOrganizationProjection,
  EffectiveAccess,
  Role,
} from "@org-tools/types";

export type ProjectionResult = {
  access: EffectiveAccess;
  projection: AuthorizedOrganizationProjection;
};
export type ProjectionSubject = { account: Account; role: Role };
type Version = {
  organizationRevision?: number;
  securityRevision?: number;
  cacheEpoch?: string | undefined;
};

export function projectionKey(subject: ProjectionSubject, version: Version) {
  const { organizationRevision, securityRevision, cacheEpoch } = version;
  if (organizationRevision === undefined || securityRevision === undefined || !cacheEpoch)
    return null;
  const { account, role } = subject;
  return JSON.stringify([
    account.id,
    account.employeeId,
    account.directGrants,
    role,
    organizationRevision,
    securityRevision,
    cacheEpoch,
  ]);
}

// Estimate the detached JSON graph without constructing a second serialized document.
function freezeAndEstimate(value: unknown): number {
  if (typeof value === "string") return 24 + value.length * 2;
  if (!value || typeof value !== "object") return 8;
  if (Object.isFrozen(value)) return 8;
  Object.freeze(value);
  let bytes = 64;
  if (Array.isArray(value)) {
    for (const item of value) bytes += 8 + freezeAndEstimate(item);
  } else {
    for (const [key, item] of Object.entries(value))
      bytes += 16 + key.length * 2 + freezeAndEstimate(item);
  }
  return bytes;
}

export class AuthorizedProjectionCache {
  private readonly entries = new Map<string, { bytes: number; result: ProjectionResult }>();
  private used = 0;
  constructor(
    private readonly budget = 64 * 1024 * 1024,
    private readonly limit = 64,
  ) {}
  get size() {
    return this.entries.size;
  }
  clear() {
    this.entries.clear();
    this.used = 0;
  }
  get(key: string | null) {
    if (!key) return null;
    const hit = this.entries.get(key);
    if (!hit) return null;
    this.entries.delete(key);
    this.entries.set(key, hit);
    return hit.result;
  }
  put(key: string, value: ProjectionResult) {
    const existing = this.get(key);
    if (existing) return existing;
    const result = structuredClone(value);
    const bytes = freezeAndEstimate(result) + 2 * key.length;
    if (bytes > this.budget) return result;
    this.used += bytes;
    this.entries.set(key, { result, bytes });
    for (const [id, entry] of this.entries) {
      if (this.used <= this.budget && this.entries.size <= this.limit) break;
      this.used -= entry.bytes;
      this.entries.delete(id);
    }
    return result;
  }
}
