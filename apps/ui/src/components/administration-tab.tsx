"use client";
import { observer } from "mobx-react-lite";
import { useEffect, useMemo } from "react";
import {
  HiOutlineArchiveBoxArrowDown,
  HiOutlineArrowPath,
  HiOutlineCircleStack,
  HiOutlineClipboardDocumentList,
  HiOutlineIdentification,
  HiOutlineKey,
  HiOutlineShieldCheck,
  HiOutlineUsers,
} from "react-icons/hi2";

import { RolesPanel, UsersPanel } from "@/client/features/access";
import { Integrations } from "@/client/features/integrations";
import { AdministrationDirectory } from "@/client/runtime/access";
import { AccessEditor } from "@/components/access-editor";
import { AuditLog } from "@/components/audit-log";
import { useAuth } from "@/components/auth-context";
import { BackupRestorePanel } from "@/components/backup-restore-panel";
import { EnrollmentPanel } from "@/components/enrollment-panel";
import { useAppLocale } from "@/components/locale-provider";
import { Button } from "@/components/ui/button";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { useUiText } from "@/i18n/use-ui-text";

export function AdministrationTab() {
  const auth = useAuth();
  return <Directory key={auth.bootstrap?.account.id} token={auth.csrfToken} />;
}

const Directory = observer(function Directory({ token }: { token: string | null }) {
  const { locale } = useAppLocale();
  const t = useUiText();
  const directory = useMemo(() => new AdministrationDirectory(token), [token]);
  useEffect(() => directory.connect(), [directory]);
  const { data, command, error } = directory;
  const busy = directory.busy || error === "read";
  if (!data) {
    return (
      <div className="flex flex-1 items-center justify-center" role={error ? "alert" : "status"}>
        {error ? (
          <Button onClick={() => void directory.reload()} variant="secondary">
            <HiOutlineArrowPath />
            {t("Retry")}
          </Button>
        ) : (
          t("Loading")
        )}
      </div>
    );
  }

  return (
    <div
      aria-busy={directory.busy}
      className="min-h-0 flex-1 overflow-auto px-4 pb-5 md:px-6"
      data-demo-id="administration-tab"
    >
      {error === "read" && (
        <div className="mb-4 flex items-center gap-2 text-sm" role="alert">
          {t("Saved. Could not refresh the list.")}
          <Button onClick={() => void directory.reload()} variant="secondary" size="sm">
            <HiOutlineArrowPath />
            {t("Retry")}
          </Button>
        </div>
      )}
      {error === "command" && (
        <div
          className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          role="alert"
        >
          {t("The action could not be completed.")}
        </div>
      )}
      <Tabs defaultValue="users" dir={locale === "ar" ? "rtl" : "ltr"}>
        <TabsList
          className="workspace-tabs h-14 w-full justify-start gap-2 overflow-x-auto border-b"
          data-demo-id="administration-tabs-list"
        >
          <TabsTrigger value="users">
            <HiOutlineUsers aria-hidden="true" className="size-4 shrink-0" />
            {t("Users")}
          </TabsTrigger>
          <TabsTrigger value="roles">
            <HiOutlineIdentification aria-hidden="true" className="size-4 shrink-0" />
            {t("Roles")}
          </TabsTrigger>
          <TabsTrigger value="access">
            <HiOutlineShieldCheck aria-hidden="true" className="size-4 shrink-0" />
            {t("Access")}
          </TabsTrigger>
          <TabsTrigger value="audit">
            <HiOutlineClipboardDocumentList aria-hidden="true" className="size-4 shrink-0" />
            {t("Audit")}
          </TabsTrigger>
          <TabsTrigger value="backup">
            <HiOutlineArchiveBoxArrowDown aria-hidden="true" className="size-4 shrink-0" />
            {t("Backup and Restore")}
          </TabsTrigger>
          <TabsTrigger value="registration">
            <HiOutlineKey aria-hidden="true" className="size-4 shrink-0" />
            {t("Registration")}
            {data.enrollment.requests.length > 0 && (
              <span className="rounded-full bg-signal px-1.5 text-xs text-background">
                {data.enrollment.requests.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="integrations">
            <HiOutlineCircleStack className="size-4 shrink-0" aria-hidden="true" />
            {t("Integrations")}
          </TabsTrigger>
        </TabsList>
        <TabsContent className="mt-5" value="integrations">
          <Integrations token={token} />
        </TabsContent>
        <TabsContent className="mt-5" value="registration">
          <EnrollmentPanel settings={data.enrollment} command={command} busy={busy} />
        </TabsContent>
        <TabsContent className="mt-5 grid gap-5" value="users">
          <UsersPanel data={data} busy={busy} command={command} />
        </TabsContent>
        <TabsContent className="mt-5 grid gap-4" value="roles">
          <RolesPanel roles={data.roles} />
        </TabsContent>
        <TabsContent className="mt-5" value="access">
          <AccessEditor command={command} data={data} busy={busy} />
        </TabsContent>
        <TabsContent className="mt-5" value="audit">
          <AuditLog data={data} />
        </TabsContent>
        <TabsContent className="mt-5" value="backup">
          <BackupRestorePanel />
        </TabsContent>
      </Tabs>
    </div>
  );
});
