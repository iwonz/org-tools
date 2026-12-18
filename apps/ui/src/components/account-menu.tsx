"use client";

import type { Employee } from "@org-tools/types";
import { type FormEvent, useEffect, useState } from "react";
import {
  HiOutlineArrowRightOnRectangle,
  HiOutlineChevronDown,
  HiOutlineCog6Tooth,
  HiOutlineKey,
  HiOutlineLink,
} from "react-icons/hi2";
import { useAuth } from "@/components/auth-context";
import { EmployeeAvatar } from "@/components/employee-avatar";
import { SignInMethods } from "@/components/sign-in-methods";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useUiText } from "@/i18n/use-ui-text";
import { passwordInputConstraints } from "@/lib/password-policy";
import { cn } from "@/lib/utils";

export function AccountMenu({
  collapsed,
  employee,
  labelClassName,
  onOpenAdministration,
  triggerClassName,
}: {
  collapsed: boolean;
  employee: Employee | undefined;
  labelClassName: string;
  onOpenAdministration?: (() => void) | undefined;
  triggerClassName: string;
}) {
  const auth = useAuth();
  const t = useUiText();
  const [open, setOpen] = useState(false);
  const [methods, setMethods] = useState<string | null>(null);
  useEffect(() => {
    const hash = window.location.hash;
    if (hash === "#connected" || hash === "#connect-failed") {
      setMethods(hash);
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const email = auth.bootstrap?.account.email ?? "";

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError(false);
    void auth
      .changePassword(currentPassword, password)
      .then(() => {
        setPasswordOpen(false);
        setCurrentPassword("");
        setPassword("");
      })
      .catch(() => setError(true))
      .finally(() => setPending(false));
  };

  return (
    <>
      <Popover onOpenChange={setOpen} open={open}>
        <PopoverTrigger asChild>
          <Button
            aria-label={t("Account menu")}
            className={cn(
              triggerClassName,
              "h-16 min-w-0 gap-2 overflow-hidden px-1.5",
              !collapsed && "lg:border lg:border-border lg:px-[5px]",
            )}
            data-demo-id="account-menu"
            title={email}
            type="button"
            variant="ghost"
          >
            {employee ? (
              <EmployeeAvatar
                className="size-9 bg-accent-strong font-semibold text-accent-foreground"
                employee={employee}
              />
            ) : (
              <span
                aria-hidden="true"
                className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-strong text-base font-bold text-accent-foreground"
              >
                {Array.from(email)[0]?.toUpperCase()}
              </span>
            )}
            <span className={cn(labelClassName, "grow text-start")} data-sidebar-label="">
              <bdi className="block truncate text-sm text-foreground">
                {employee?.fullName || email}
              </bdi>
              <span className="block truncate text-xs font-normal">
                {t(auth.bootstrap?.access.isSuperAdmin ? "Super Administrator" : "Employee")}
              </span>
            </span>
            <HiOutlineChevronDown className={cn("hidden", !collapsed && "lg:block")} />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-64 p-2" side="bottom">
          <p className="truncate px-2 py-2 text-sm font-medium">{email}</p>
          {onOpenAdministration && (
            <Button
              className="w-full justify-start"
              data-demo-id="account-administration"
              onClick={() => {
                setOpen(false);
                onOpenAdministration();
              }}
              variant="ghost"
            >
              <HiOutlineCog6Tooth />
              {t("Administration")}
            </Button>
          )}
          <Button
            className="w-full justify-start"
            variant="ghost"
            onClick={() => {
              setOpen(false);
              setMethods("");
            }}
          >
            <HiOutlineLink />
            {t("Sign-in methods")}
          </Button>
          {auth.bootstrap?.account.hasPassword && (
            <Button
              className="w-full justify-start"
              onClick={() => {
                setOpen(false);
                setPasswordOpen(true);
              }}
              variant="ghost"
            >
              <HiOutlineKey />
              {t("Change password")}
            </Button>
          )}
          <Button
            className="w-full justify-start"
            onClick={() => void auth.logout()}
            variant="ghost"
          >
            <HiOutlineArrowRightOnRectangle />
            {t("Log out")}
          </Button>
        </PopoverContent>
      </Popover>
      {methods !== null && <SignInMethods close={() => setMethods(null)} result={methods} />}
      <Dialog onOpenChange={setPasswordOpen} open={passwordOpen}>
        <DialogContent>
          <form onSubmit={submit}>
            <DialogHeader>
              <DialogTitle>{t("Change password")}</DialogTitle>
            </DialogHeader>
            <DialogBody className="grid gap-4" data-demo-id="change-password-body">
              <div className="grid gap-2">
                <Label htmlFor="current-password">{t("Current password")}</Label>
                <Input
                  id="current-password"
                  {...passwordInputConstraints}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  required
                  type="password"
                  value={currentPassword}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="account-new-password">{t("New password")}</Label>
                <Input
                  id="account-new-password"
                  {...passwordInputConstraints}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  type="password"
                  value={password}
                />
              </div>
              {error && (
                <p className="text-sm font-medium text-destructive" role="alert">
                  {t(
                    auth.error === "invalid_password"
                      ? "Choose a less common password of 8 to 128 characters."
                      : "The current password is incorrect.",
                  )}
                </p>
              )}
            </DialogBody>
            <DialogFooter>
              <Button disabled={pending} type="submit">
                {t("Change password")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
