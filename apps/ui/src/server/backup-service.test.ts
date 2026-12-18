import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { describe, expect, it, vi } from "vitest";
import { restoreBody } from "@/lib/modules/backup";
import { createBlankOrgToolsState } from "@/lib/org-file";
import {
  type BackupPayload,
  decryptBackup,
  encryptBackup,
  insertRows,
  validateBackupPayload,
} from "@/server/backup-service";
import { readRestoreBody } from "@/server/modules/backup";

const SUPER_ADMIN_ROLE_ID = "00000000-0000-4000-8000-000000000001";

const payload = (): BackupPayload => {
  const state = createBlankOrgToolsState();
  const accountId = randomUUID();
  const timestamp = "2026-09-29T00:00:00.000Z";
  return {
    accountGrants: [],
    accounts: [
      {
        created_at: timestamp,
        email: "administrator@example.test",
        employee_id: null,
        id: accountId,
        must_change_password: false,
        normalized_email: "administrator@example.test",
        password_hash:
          "$argon2id$v=19$m=65536,t=3,p=1$DNfRdh53srGeRpHlv6ER+w$lPb5uew6fp2gn5vvgQ7hKXlHUJq8ch/xKoUZlE/ZPMc",
        sole_provider_id: null,
        role_id: SUPER_ADMIN_ROLE_ID,
        status: "active",
        updated_at: timestamp,
      },
    ],
    auditEvents: [],
    employeeIdentities: [],
    providers: [],
    accountIdentities: [],
    registrations: [],
    registrationPolicy: [{ manual: false, approval: true }],
    organization: {
      bootstrapUi: state.ui,
      createdAt: timestamp,
      document: state.organization,
      revision: "1",
      securityRevision: "1",
      updatedAt: timestamp,
    },
    resourcePolicies: [],
    roleGrants: [
      "employee.read",
      "unit.read",
      "editor.system.read",
      "view.read",
      "calendar.read",
    ].map((permission) => ({
      permission,
      role_id: "00000000-0000-4000-8000-000000000002",
      scope: "all",
    })),
    roles: [
      {
        created_at: timestamp,
        id: SUPER_ADMIN_ROLE_ID,
        name: "Super Administrator",
        system_key: "superAdmin",
        updated_at: timestamp,
      },
      {
        created_at: timestamp,
        id: "00000000-0000-4000-8000-000000000002",
        name: "Employee",
        system_key: "employee",
        updated_at: timestamp,
      },
    ],
    schemaVersion: 1,
    uiStates: [{ account_id: accountId, ui_json: state.ui, updated_at: timestamp }],
  };
};

describe("encrypted Backup", () => {
  it("enforces plaintext and complete archive limits before reporting success", async () => {
    const source = payload();
    const password = "long synthetic passphrase";
    const plain = Buffer.byteLength(JSON.stringify(source));
    const file = await encryptBackup(source, password, { plain, file: plain });
    await expect(
      encryptBackup(source, password, { plain: plain - 1, file: plain }),
    ).rejects.toThrow("backup_too_large");
    await expect(encryptBackup(source, password, { plain, file: file.length - 1 })).rejects.toThrow(
      "backup_too_large",
    );
    await expect(
      encryptBackup(source, password, { plain, file: file.length }),
    ).resolves.toHaveLength(file.length);
    source.auditEvents = new Array(1_000_001);
    await expect(encryptBackup(source, password)).rejects.toThrow("invalid_backup");
  });

  it.each(["backup.create", "backup.restore"])(
    "rejects delegated %s for outgoing and incoming graphs",
    async (permission) => {
      const source = payload();
      source.accountGrants = [
        { account_id: (source.accounts[0] as { id: string }).id, permission, scope: "all" },
      ];
      await expect(validateBackupPayload(source, 1)).rejects.toThrow("invalid_backup");
      await expect(encryptBackup(source, "long synthetic passphrase")).rejects.toThrow(
        "invalid_backup",
      );
    },
  );

  it("handles multi-chunk history and batches inserts with JSON values intact", async () => {
    const source = payload();
    source.auditEvents = Array.from({ length: 513 }, () => ({
      action: "backup.create",
      actor_account_id: null,
      correlation_id: randomUUID(),
      created_at: source.organization.createdAt,
      id: randomUUID(),
      result: "succeeded",
      target_ids: [randomUUID()],
    }));
    const passphrase = "long synthetic passphrase";
    const encrypted = await encryptBackup(source, passphrase);
    expect(await decryptBackup(encrypted, passphrase)).toEqual(source);
    const query = vi.fn();
    await insertRows({ query } as unknown as PoolClient, "audit_events", source.auditEvents);
    expect(query).toHaveBeenCalledTimes(3);
    expect(query.mock.calls.flatMap(([, params]) => JSON.parse(params[0]))).toEqual(
      source.auditEvents,
    );
  });

  it("transfers raw bytes, rejects missing bytes, oversized metadata and trailing data", async () => {
    const file = new Blob([new Uint8Array([0, 255, 1])]);
    const body = restoreBody(file, "fictional password", "long synthetic passphrase");
    const parse = (data: Blob) =>
      readRestoreBody(
        new Request("https://example.test/api/backup", { method: "POST", body: data }),
      );
    expect((await parse(body)).file).toEqual(Buffer.from([0, 255, 1]));
    for (const bad of [
      body.slice(0, 2),
      body.slice(0, -1),
      new Blob([body, "extra"]),
      new Blob([new Uint8Array([255, 255, 255, 255])]),
    ]) {
      await expect(parse(bad)).rejects.toThrow(SyntaxError);
    }
  });

  it("round trips an authenticated compressed payload", async () => {
    const source = payload();
    source.uiStates[0] = {
      ...(source.uiStates[0] as Record<string, unknown>),
      ui_json: {
        ...(source.organization.bootstrapUi as Record<string, unknown>),
        editorImageExport: {
          excludedTagIds: ["00000000-0000-4000-8000-000000000211"],
          hideStaffingSlots: true,
        },
      },
    };
    const encrypted = await encryptBackup(source, "correct horse battery staple");
    await expect(decryptBackup(encrypted, "correct horse battery staple")).resolves.toEqual(source);
  });

  it("keeps the backup passphrase minimum independent of the account password", async () => {
    await expect(encryptBackup(payload(), "🙂".repeat(14))).rejects.toThrow("invalid_passphrase");
    await expect(encryptBackup(payload(), "🙂".repeat(15))).resolves.toBeInstanceOf(Buffer);
  });

  it("rejects a wrong passphrase and authenticated tampering", async () => {
    const encrypted = await encryptBackup(payload(), "correct horse battery staple");
    await expect(decryptBackup(encrypted, "different secure passphrase")).rejects.toThrow();
    const tampered = Buffer.from(encrypted);
    tampered[tampered.length - 1] = (tampered[tampered.length - 1] ?? 0) ^ 1;
    await expect(decryptBackup(tampered, "correct horse battery staple")).rejects.toThrow();
  });

  it("validates schema, references, and an active Super Administrator before replacement", async () => {
    await expect(validateBackupPayload(payload(), 1)).resolves.toBeDefined();
    const currentArgon2Order = payload();
    (currentArgon2Order.accounts[0] as { password_hash: string }).password_hash =
      "$argon2id$v=19$m=65536,p=1,t=3$DNfRdh53srGeRpHlv6ER+w$lPb5uew6fp2gn5vvgQ7hKXlHUJq8ch/xKoUZlE/ZPMc";
    await expect(validateBackupPayload(currentArgon2Order, 1)).resolves.toBeDefined();
    await expect(validateBackupPayload(payload(), 2)).rejects.toThrow("schema_mismatch");
    const invalid = payload();
    (invalid.accounts[0] as { status: string }).status = "disabled";
    await expect(validateBackupPayload(invalid, 1)).rejects.toThrow("missing_super_administrator");
  });

  it("rejects provider role overrides, live credentials and flows", async () => {
    const source = payload();
    const provider = {
      id: randomUUID(),
      preset: "custom",
      issuer: "https://login.example.test",
      name: "Example",
      client_id: "client",
      scopes: "",
    };
    source.providers = [provider];
    source.registrations = [
      {
        id: randomUUID(),
        email: "new@example.test",
        first_name: "",
        last_name: "",
        provider_id: provider.id,
        subject: "pending",
        password_hash: null,
        created_at: new Date().toISOString(),
      },
    ];
    await expect(validateBackupPayload(source, 1)).resolves.toBeDefined();
    await expect(
      validateBackupPayload(
        {
          ...source,
          registrations: [{ ...(source.registrations[0] as object), role_id: SUPER_ADMIN_ROLE_ID }],
        },
        1,
      ),
    ).rejects.toThrow("invalid_backup");
    for (const change of [
      { fallback: SUPER_ADMIN_ROLE_ID },
      { rules: [{ group: "Test", roleId: randomUUID() }] },
      { client_secret: randomUUID() },
      { id: randomUUID() },
    ]) {
      await expect(
        validateBackupPayload({ ...source, providers: [{ ...provider, ...change }] }, 1),
      ).rejects.toThrow("invalid_backup");
    }
    await expect(
      validateBackupPayload(Object.assign({}, source, { flows: [] }), 1),
    ).rejects.toThrow();
  });

  it("preserves several identities and refuses ambiguous or unowned links", async () => {
    const source = payload();
    const [a, b] = [randomUUID(), randomUUID()] as const;
    source.providers = [a, b].map((id, i) => ({
      id,
      preset: "keycloak",
      issuer: `https://id${i}.example.test/realms/team`,
      name: "Team",
      client_id: "app",
      scopes: "",
    }));
    const account_id = (source.accounts[0] as { id: string }).id;
    const identity = { account_id, provider_id: a, subject: "shared" };
    source.accountIdentities = [identity, { ...identity, provider_id: b }];
    const encrypted = await encryptBackup(source, "correct horse battery staple");
    await expect(
      validateBackupPayload(await decryptBackup(encrypted, "correct horse battery staple"), 1),
    ).resolves.toBeDefined();
    for (const bad of [
      identity,
      { ...identity, subject: "another" },
      { ...identity, account_id: randomUUID() },
      { ...identity, provider_id: randomUUID() },
    ]) {
      await expect(
        validateBackupPayload(
          { ...source, accountIdentities: [...source.accountIdentities, bad] },
          1,
        ),
      ).rejects.toThrow("invalid_backup");
    }
  });

  it("rejects weakened credentials and write audiences broader than read audiences", async () => {
    const weakened = payload();
    (weakened.accounts[0] as { password_hash: string }).password_hash =
      "$argon2id$v=19$m=8192,t=1,p=1$c2FsdA$aGFzaA";
    await expect(validateBackupPayload(weakened, 1)).rejects.toThrow("invalid_backup");

    const tampered = payload();
    tampered.roleGrants[0] = {
      role_id: "00000000-0000-4000-8000-000000000002",
      permission: "backup.restore",
      scope: "all",
    };
    await expect(validateBackupPayload(tampered, 1)).rejects.toThrow("invalid_backup");
    const widened = payload();
    widened.resourcePolicies = [
      {
        hide_employees_when_unread: false,
        read_audience: {
          subjects: [],
          userIds: [],
        },
        resource_id: "builtin:firstName",
        resource_kind: "employeeField",
        updated_at: "2026-09-29T00:00:00.000Z",
        write_audience: {
          subjects: ["self"],
          userIds: [],
        },
      },
    ];
    await expect(validateBackupPayload(widened, 1)).rejects.toThrow("invalid_backup");
  });
});
