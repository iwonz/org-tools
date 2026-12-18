import type { AdminRole } from "@org-tools/types";
import { HiOutlineShieldCheck, HiOutlineUsers } from "react-icons/hi2";
import { PERMISSION_LABEL_KEYS } from "@/i18n/security-labels";
import { useUiText } from "@/i18n/use-ui-text";

function RoleCard({ role }: { role: AdminRole }) {
  const t = useUiText();
  const admin = role.system_key === "superAdmin";
  return (
    <article className="grid gap-3 rounded-xl border bg-card p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          {admin ? <HiOutlineShieldCheck /> : <HiOutlineUsers />}
          {t(admin ? "Super Administrator" : "Employee")}
        </h2>
        <span className="rounded-lg bg-muted px-2 py-1 text-xs">
          {t("Users")} · {role.account_count}
        </span>
      </div>
      <p className="text-sm text-muted-foreground">
        {t(
          admin
            ? "Full access to all resources and administration."
            : "Reading follows resource rules. Assign individual operations in Users.",
        )}
      </p>
      {!!role.grants.length && (
        <div className="flex flex-wrap gap-2">
          {role.grants.map((grant) => (
            <span className="rounded-md border px-2 py-1 text-xs" key={grant.permission}>
              {t(PERMISSION_LABEL_KEYS[grant.permission])}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}

export function RolesPanel({ roles }: { roles: AdminRole[] }) {
  return roles.map((role) => <RoleCard key={role.id} role={role} />);
}
