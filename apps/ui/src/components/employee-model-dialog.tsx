"use client";

import type {
  CustomEmployeeCompositeField,
  CustomEmployeeFieldDefinition,
  CustomEmployeeFieldHash,
  CustomEmployeeValueType,
  Employee,
  EmployeeDisplayFormats,
  EmployeeDisplayLineGaps,
  EmployeeFieldId,
} from "@org-tools/types";
import { observer } from "mobx-react-lite";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  HiOutlineCircleStack,
  HiOutlineCodeBracket,
  HiOutlineEye,
  HiOutlinePlus,
  HiOutlineSquares2X2,
  HiOutlineTrash,
} from "react-icons/hi2";
import { EmployeeCard } from "@/components/employee-card-list";
import { TemplateFormatInput } from "@/components/template-format-input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { describeError, type UiMessageDescriptor } from "@/i18n/messages";
import { useMessageText, useUiText } from "@/i18n/use-ui-text";
import {
  BUILT_IN_EMPLOYEE_TEMPLATE_KEYS,
  EMPLOYEE_CONTEXT_FIELD_KEYS,
  EMPLOYEE_DISPLAY_POSITIONS_KEY,
  EMPLOYEE_TEMPLATE_FIELD_KEYS,
  isEmployeeDisplayPositionsKey,
  wouldCreateTemplateDependencyCycle,
} from "@/lib/custom-employee-fields";
import { createUuid } from "@/lib/employee-data";
import {
  EMPLOYEE_DISPLAY_LINE_GAP_MAX,
  EMPLOYEE_DISPLAY_LINE_GAP_MIN,
  normalizeEmployeeDisplayLineGapInput,
  parseEmployeeDisplayLineGapInput,
} from "@/lib/employee-display-line-gap";
import { createOrgUnitContext } from "@/lib/employee-unit-contexts";
import { useOrgStore } from "@/stores/org-store-context";

const VALUE_TYPES: CustomEmployeeValueType[] = ["text", "number", "boolean", "date", "option"];
const HASHES: CustomEmployeeFieldHash[] = ["none", "md5", "sha256"];

const DISPLAY_FORMAT_SECTIONS: Array<{
  key: keyof EmployeeDisplayFormats;
  label: "Editor card" | "Editor export card" | "Employees section" | "Units section";
}> = [
  { key: "employees", label: "Employees section" },
  { key: "units", label: "Units section" },
  { key: "editor", label: "Editor card" },
  { key: "editorExport", label: "Editor export card" },
];

const EMPTY_PREVIEW_EMPLOYEE: Employee = {
  avatarBase64Url: null,
  birthday: null,
  customFieldValues: {},
  email: "avery.stone@example.test",
  firstName: "Avery",
  fullName: "Avery Stone",
  gender: "unspecified",
  id: "00000000-0000-4000-8000-000000000001",
  lastName: "Stone",
  phone: "+1 202 555 0101",
  profileUrl: null,
  tagPriority: 0,
  tags: [{ color: "blue", date: null, label: "Design" }],
  unitIds: ["00000000-0000-4000-8000-000000000002"],
  unitPositions: [
    {
      isBoss: true,
      parentId: null,
      position: "Lead",
      unitId: "00000000-0000-4000-8000-000000000002",
      unitName: "Product",
      unitPath: {
        fullName: "Product",
        ids: ["00000000-0000-4000-8000-000000000002"],
        names: ["Product"],
      },
    },
  ],
  username: "avery",
};

const createDraft = (): CustomEmployeeFieldDefinition => ({
  hash: "none",
  id: createUuid(),
  key: "customField",
  kind: "template",
  name: "",
  template: "",
});

const createCompositeDraft = (
  draft: Pick<CustomEmployeeFieldDefinition, "id" | "key" | "name">,
): CustomEmployeeCompositeField => {
  const primaryFieldId = createUuid();
  return {
    fields: [
      {
        id: primaryFieldId,
        name: "",
        options: [],
        required: true,
        valueType: "text",
      },
    ],
    id: draft.id,
    key: draft.key,
    kind: "composite",
    name: draft.name,
    primaryFieldId,
    required: false,
  };
};

type PendingDraftChange = {
  description:
    | "Changing the field kind or type clears its stored values and filters."
    | "Deleting this option clears it from every Employee.";
  next: CustomEmployeeFieldDefinition;
};

export const EmployeeModelDialog = observer(function EmployeeModelDialog({
  onOpenChange,
  open,
}: {
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) {
  const store = useOrgStore();
  const t = useUiText();
  const messageText = useMessageText();
  const [draft, setDraft] = useState<CustomEmployeeFieldDefinition | null>(null);
  const [deleteId, setDeleteId] = useState<EmployeeFieldId | null>(null);
  const [pendingDraftChange, setPendingDraftChange] = useState<PendingDraftChange | null>(null);
  const [error, setError] = useState<UiMessageDescriptor | null>(null);
  const [activeTab, setActiveTab] = useState<"display" | "model">("model");
  const [activeLineGapKey, setActiveLineGapKey] = useState<keyof EmployeeDisplayLineGaps | null>(
    null,
  );
  const [lineGapInputs, setLineGapInputs] = useState<Record<keyof EmployeeDisplayLineGaps, string>>(
    () => ({
      editor: String(store.employeeDisplayLineGaps.editor),
      editorExport: String(store.employeeDisplayLineGaps.editorExport),
      employees: String(store.employeeDisplayLineGaps.employees),
      units: String(store.employeeDisplayLineGaps.units),
    }),
  );
  const previousOpenRef = useRef(false);
  const tokenOptions = useMemo(
    () => [
      ...EMPLOYEE_TEMPLATE_FIELD_KEYS.map((key) => ({ description: key, key })),
      ...store.employeeFieldDefinitions
        .filter((field) => field.id !== draft?.id)
        .filter(
          (field) =>
            !draft ||
            !wouldCreateTemplateDependencyCycle(store.employeeFieldDefinitions, draft.id, field.id),
        )
        .map((field) => ({ description: field.name, key: field.key })),
    ],
    [draft, store.employeeFieldDefinitions],
  );
  const displayTokenOptions = useMemo(() => {
    const hasCustomPositionsKey = store.employeeFieldDefinitions.some((field) =>
      isEmployeeDisplayPositionsKey(field.key),
    );
    return [
      ...BUILT_IN_EMPLOYEE_TEMPLATE_KEYS.map((key) => ({ description: key, key })),
      ...(hasCustomPositionsKey
        ? []
        : [
            {
              description: EMPLOYEE_DISPLAY_POSITIONS_KEY,
              key: EMPLOYEE_DISPLAY_POSITIONS_KEY,
            },
          ]),
      ...store.employeeFieldDefinitions.map((field) => ({
        description: field.name,
        key: field.key,
      })),
    ];
  }, [store.employeeFieldDefinitions]);
  const previewEmployee =
    store.units?.allEmployees.find(
      (employee) => (store.employeeUnitContextsByEmployeeId.get(employee.id)?.length ?? 0) > 0,
    ) ??
    store.units?.allEmployees[0] ??
    EMPTY_PREVIEW_EMPLOYEE;
  const previewUnitContexts =
    previewEmployee === EMPTY_PREVIEW_EMPLOYEE
      ? previewEmployee.unitPositions.map(createOrgUnitContext)
      : (store.employeeUnitContextsByEmployeeId.get(previewEmployee.id) ?? []);
  const editorPreviewEmployee =
    store.editorUnits?.allEmployees.find((employee) => employee.unitPositions.length > 0) ??
    store.editorUnits?.allEmployees[0] ??
    previewEmployee;
  const editorPreviewUnitContexts = editorPreviewEmployee.unitPositions
    .slice(0, 1)
    .map(createOrgUnitContext);

  useEffect(() => {
    if (open && !previousOpenRef.current) {
      setActiveTab("model");
      setActiveLineGapKey(null);
      setLineGapInputs({
        editor: String(store.employeeDisplayLineGaps.editor),
        editorExport: String(store.employeeDisplayLineGaps.editorExport),
        employees: String(store.employeeDisplayLineGaps.employees),
        units: String(store.employeeDisplayLineGaps.units),
      });
    }
    previousOpenRef.current = open;
  }, [open, store.employeeDisplayLineGaps]);
  useEffect(() => {
    if (!open) return;
    setLineGapInputs((current) => {
      const next = { ...current };
      let changed = false;
      for (const { key } of DISPLAY_FORMAT_SECTIONS) {
        if (activeLineGapKey === key && parseEmployeeDisplayLineGapInput(current[key]) === null) {
          continue;
        }
        const stored = String(store.employeeDisplayLineGaps[key]);
        if (next[key] === stored) continue;
        next[key] = stored;
        changed = true;
      }
      return changed ? next : current;
    });
  }, [activeLineGapKey, open, store.employeeDisplayLineGaps]);
  const setDraftKind = (kind: "composite" | "template" | "value") => {
    if (!draft || draft.kind === kind) return;
    const next: CustomEmployeeFieldDefinition =
      kind === "template"
        ? {
            hash: "none",
            id: draft.id,
            key: draft.key,
            kind,
            name: draft.name,
            template: "",
          }
        : kind === "value"
          ? {
              allowCustomOptions: false,
              id: draft.id,
              key: draft.key,
              kind,
              multiple: false,
              name: draft.name,
              options: [],
              required: false,
              valueType: "text",
            }
          : createCompositeDraft(draft);
    if (store.employeeFieldDefinitions.some((field) => field.id === draft.id)) {
      setPendingDraftChange({
        description: "Changing the field kind or type clears its stored values and filters.",
        next,
      });
    } else {
      setDraft(next);
    }
  };
  const save = () => {
    if (!draft) return;
    try {
      store.saveEmployeeFieldDefinition(draft);
      setDraft(null);
      setError(null);
    } catch (saveError) {
      setError(describeError(saveError));
    }
  };
  const commitLineGapInput = (key: keyof EmployeeDisplayLineGaps) => {
    const lineGap = normalizeEmployeeDisplayLineGapInput(
      lineGapInputs[key],
      store.employeeDisplayLineGaps[key],
    );
    setLineGapInputs((current) => ({ ...current, [key]: String(lineGap) }));
    store.setEmployeeDisplayLineGap(key, lineGap);
  };
  return (
    <>
      <Dialog onOpenChange={onOpenChange} open={open}>
        <DialogContent
          className="flex max-h-[90dvh] max-w-4xl flex-col"
          data-demo-id="employee-model-dialog"
        >
          <DialogHeader>
            <DialogTitle>{t("Employee model")}</DialogTitle>
          </DialogHeader>
          <DialogBody className="min-h-0 flex-1 overflow-y-auto">
            <Tabs
              className="min-h-0 gap-4"
              onValueChange={(value) => setActiveTab(value as "display" | "model")}
              value={activeTab}
            >
              <TabsList className="justify-start">
                <TabsTrigger data-demo-id="employee-model-tab-model" value="model">
                  <HiOutlineCircleStack aria-hidden="true" className="size-4" />
                  {t("Model")}
                </TabsTrigger>
                <TabsTrigger data-demo-id="employee-model-tab-display" value="display">
                  <HiOutlineEye aria-hidden="true" className="size-4" />
                  {t("Display")}
                </TabsTrigger>
              </TabsList>
              <TabsContent className="grid gap-5" value="model">
                <section className="grid gap-2">
                  <h3 className="text-sm font-medium">{t("Employee fields")}</h3>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {EMPLOYEE_TEMPLATE_FIELD_KEYS.map((key) => (
                      <div className="rounded-md bg-muted/45 px-3 py-2" key={key}>
                        <div className="text-sm font-medium">{key}</div>
                        <code className="text-xs text-muted-foreground">{`{${key}}`}</code>
                      </div>
                    ))}
                  </div>
                </section>
                <section className="grid gap-2">
                  <h3 className="text-sm font-medium">{t("Unit context fields")}</h3>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {[...EMPLOYEE_CONTEXT_FIELD_KEYS, EMPLOYEE_DISPLAY_POSITIONS_KEY].map((key) => (
                      <div className="rounded-md bg-muted/45 px-3 py-2" key={key}>
                        <div className="flex items-center gap-2 text-sm font-medium">
                          <span>{key}</span>
                          {key === EMPLOYEE_DISPLAY_POSITIONS_KEY && (
                            <span className="rounded-full bg-background px-1.5 py-0.5 text-[10px] font-normal text-muted-foreground">
                              {t("Display only")}
                            </span>
                          )}
                        </div>
                        <code className="text-xs text-muted-foreground">{`{${key}}`}</code>
                      </div>
                    ))}
                  </div>
                </section>
                <section className="grid gap-2">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-sm font-medium">{t("Custom fields")}</h3>
                    <Button
                      onClick={() => {
                        setDraft(createDraft());
                        setError(null);
                      }}
                      size="sm"
                      type="button"
                      variant="secondary"
                    >
                      <HiOutlinePlus />
                      {t("Add field")}
                    </Button>
                  </div>
                  {store.employeeFieldDefinitions.length === 0 ? (
                    <div className="rounded-md bg-muted/35 p-4 text-sm text-muted-foreground">
                      {t("No custom fields")}
                    </div>
                  ) : (
                    store.employeeFieldDefinitions.map((field) => (
                      <div
                        className="flex items-center gap-3 rounded-md bg-muted/35 px-3 py-2"
                        key={field.id}
                      >
                        <HiOutlineCodeBracket className="size-4 text-muted-foreground" />
                        <button
                          className="min-w-0 flex-1 text-left"
                          onClick={() => {
                            setDraft(structuredClone(field));
                            setError(null);
                          }}
                          type="button"
                        >
                          <div className="truncate text-sm font-medium">{field.name}</div>
                          <div className="truncate text-xs text-muted-foreground">{`{${field.key}} · ${
                            field.kind === "template"
                              ? t("Template")
                              : field.kind === "composite"
                                ? t("Composite")
                                : t("Value")
                          }`}</div>
                        </button>
                        <Button
                          aria-label={t("Delete field")}
                          onClick={() => setDeleteId(field.id)}
                          size="icon"
                          title={t("Delete field")}
                          type="button"
                          variant="ghost"
                        >
                          <HiOutlineTrash />
                        </Button>
                      </div>
                    ))
                  )}
                </section>
                {draft && (
                  <section
                    className="grid gap-4 rounded-lg bg-muted/25 p-4"
                    data-demo-id="employee-field-editor"
                  >
                    <Tabs
                      value={draft.kind}
                      onValueChange={(kind) =>
                        setDraftKind(kind as "composite" | "template" | "value")
                      }
                    >
                      <TabsList className="grid grid-cols-3">
                        <TabsTrigger value="template">
                          <HiOutlineCodeBracket />
                          {t("Template")}
                        </TabsTrigger>
                        <TabsTrigger value="value">
                          <HiOutlinePlus />
                          {t("Value")}
                        </TabsTrigger>
                        <TabsTrigger value="composite">
                          <HiOutlineSquares2X2 />
                          {t("Composite")}
                        </TabsTrigger>
                      </TabsList>
                    </Tabs>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="grid gap-2">
                        <Label htmlFor="custom-field-name">{t("Name")}</Label>
                        <Input
                          id="custom-field-name"
                          onChange={(event) =>
                            setDraft({ ...draft, name: event.currentTarget.value })
                          }
                          value={draft.name}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="custom-field-key">{t("Token key")}</Label>
                        <Input
                          id="custom-field-key"
                          onChange={(event) =>
                            setDraft({ ...draft, key: event.currentTarget.value })
                          }
                          value={draft.key}
                        />
                      </div>
                    </div>
                    {draft.kind === "template" ? (
                      <>
                        <TemplateFormatInput
                          id="custom-field-template"
                          label={t("Format")}
                          onChange={(template) => setDraft({ ...draft, template })}
                          tokens={tokenOptions}
                          value={draft.template}
                        />
                        <div className="grid gap-2">
                          <Label>{t("Hashing")}</Label>
                          <Select
                            onValueChange={(hash) =>
                              setDraft({ ...draft, hash: hash as CustomEmployeeFieldHash })
                            }
                            value={draft.hash}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {HASHES.map((hash) => (
                                <SelectItem key={hash} value={hash}>
                                  {hash === "none" ? t("No hashing") : hash.toUpperCase()}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </>
                    ) : draft.kind === "value" ? (
                      <>
                        <div className="grid gap-2">
                          <Label>{t("Field type")}</Label>
                          <Select
                            onValueChange={(valueType) => {
                              const next: CustomEmployeeFieldDefinition = {
                                ...draft,
                                allowCustomOptions:
                                  valueType === "option" ? draft.allowCustomOptions : false,
                                multiple: valueType === "option" ? draft.multiple : false,
                                options: valueType === "option" ? draft.options : [],
                                valueType: valueType as CustomEmployeeValueType,
                              };
                              const original = store.employeeFieldDefinitions.find(
                                (field) => field.id === draft.id,
                              );
                              if (original?.kind === "value" && original.valueType !== valueType) {
                                setPendingDraftChange({
                                  description:
                                    "Changing the field kind or type clears its stored values and filters.",
                                  next,
                                });
                              } else {
                                setDraft(next);
                              }
                            }}
                            value={draft.valueType}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {VALUE_TYPES.map((type) => (
                                <SelectItem key={type} value={type}>
                                  {t(
                                    type === "text"
                                      ? "Text"
                                      : type === "number"
                                        ? "Number"
                                        : type === "boolean"
                                          ? "Flag"
                                          : type === "date"
                                            ? "Date"
                                            : "Option",
                                  )}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="flex items-center justify-between gap-3 text-sm">
                          <span>{t("Required")}</span>
                          <Switch
                            aria-label={t("Required")}
                            checked={draft.required}
                            onCheckedChange={(required) => setDraft({ ...draft, required })}
                          />
                        </div>
                        {draft.valueType === "option" && (
                          <div className="grid gap-2">
                            <div className="flex items-center justify-between gap-3 rounded-md bg-background px-3 py-2 text-sm">
                              <span>{t("Multiple selection")}</span>
                              <Switch
                                aria-label={t("Multiple selection")}
                                checked={draft.multiple}
                                onCheckedChange={(multiple) =>
                                  setDraft({
                                    ...draft,
                                    allowCustomOptions: multiple ? draft.allowCustomOptions : false,
                                    multiple,
                                  })
                                }
                              />
                            </div>
                            <div className="flex items-center justify-between gap-3 rounded-md bg-background px-3 py-2 text-sm">
                              <span>{t("Allow custom options")}</span>
                              <Switch
                                aria-label={t("Allow custom options")}
                                checked={draft.allowCustomOptions}
                                disabled={!draft.multiple}
                                onCheckedChange={(allowCustomOptions) =>
                                  setDraft({ ...draft, allowCustomOptions })
                                }
                              />
                            </div>
                            <Label>{t("Options")}</Label>
                            {draft.options.map((option, index) => (
                              <div className="flex gap-2" key={option.id}>
                                <Input
                                  onChange={(event) =>
                                    setDraft({
                                      ...draft,
                                      options: draft.options.map((current, currentIndex) =>
                                        currentIndex === index
                                          ? { ...current, label: event.currentTarget.value }
                                          : current,
                                      ),
                                    })
                                  }
                                  value={option.label}
                                />
                                <Button
                                  aria-label={t("Delete option")}
                                  onClick={() => {
                                    const next: CustomEmployeeFieldDefinition = {
                                      ...draft,
                                      options: draft.options.filter(
                                        (current) => current.id !== option.id,
                                      ),
                                    };
                                    const original = store.employeeFieldDefinitions.find(
                                      (field) => field.id === draft.id,
                                    );
                                    if (
                                      original?.kind === "value" &&
                                      original.options.some(
                                        (candidate) => candidate.id === option.id,
                                      )
                                    ) {
                                      setPendingDraftChange({
                                        description:
                                          "Deleting this option clears it from every Employee.",
                                        next,
                                      });
                                    } else {
                                      setDraft(next);
                                    }
                                  }}
                                  size="icon"
                                  type="button"
                                  variant="ghost"
                                >
                                  <HiOutlineTrash />
                                </Button>
                              </div>
                            ))}
                            <Button
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  options: [...draft.options, { id: createUuid(), label: "" }],
                                })
                              }
                              size="sm"
                              type="button"
                              variant="secondary"
                            >
                              <HiOutlinePlus />
                              {t("Add option")}
                            </Button>
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <div className="flex items-center justify-between gap-3 text-sm">
                          <span>{t("Required")}</span>
                          <Switch
                            aria-label={t("Required")}
                            checked={draft.required}
                            onCheckedChange={(required) => setDraft({ ...draft, required })}
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label>{t("Primary key")}</Label>
                          <Select
                            onValueChange={(primaryFieldId) => {
                              const next: CustomEmployeeCompositeField = {
                                ...draft,
                                fields: draft.fields.map((field) => ({
                                  ...field,
                                  required: field.id === primaryFieldId ? true : field.required,
                                })),
                                primaryFieldId,
                              };
                              const original = store.employeeFieldDefinitions.find(
                                (field) => field.id === draft.id,
                              );
                              if (
                                original?.kind === "composite" &&
                                original.primaryFieldId !== primaryFieldId
                              ) {
                                setPendingDraftChange({
                                  description:
                                    "Changing the field kind or type clears its stored values and filters.",
                                  next,
                                });
                              } else {
                                setDraft(next);
                              }
                            }}
                            value={draft.primaryFieldId}
                          >
                            <SelectTrigger aria-label={t("Primary key")}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {draft.fields.map((field, index) => (
                                <SelectItem key={field.id} value={field.id}>
                                  {field.name || `${t("Subfield")} ${index + 1}`}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="grid gap-3">
                          <Label>{t("Subfields")}</Label>
                          {draft.fields.map((field, index) => (
                            <div className="grid gap-3 rounded-md bg-background p-3" key={field.id}>
                              <div className="flex items-start gap-2">
                                <Input
                                  aria-label={t("Subfield name")}
                                  onChange={(event) =>
                                    setDraft({
                                      ...draft,
                                      fields: draft.fields.map((candidate) =>
                                        candidate.id === field.id
                                          ? { ...candidate, name: event.currentTarget.value }
                                          : candidate,
                                      ),
                                    })
                                  }
                                  placeholder={t("Subfield name")}
                                  value={field.name}
                                />
                                <Button
                                  aria-label={t("Delete subfield")}
                                  disabled={draft.fields.length === 1}
                                  onClick={() => {
                                    const remaining = draft.fields.filter(
                                      (candidate) => candidate.id !== field.id,
                                    );
                                    const next: CustomEmployeeCompositeField = {
                                      ...draft,
                                      fields: remaining.map((candidate, remainingIndex) => ({
                                        ...candidate,
                                        required:
                                          field.id === draft.primaryFieldId && remainingIndex === 0
                                            ? true
                                            : candidate.required,
                                      })),
                                      primaryFieldId:
                                        field.id === draft.primaryFieldId
                                          ? (remaining[0]?.id ?? draft.primaryFieldId)
                                          : draft.primaryFieldId,
                                    };
                                    const original = store.employeeFieldDefinitions.find(
                                      (candidate) => candidate.id === draft.id,
                                    );
                                    if (
                                      original?.kind === "composite" &&
                                      original.fields.some((candidate) => candidate.id === field.id)
                                    ) {
                                      setPendingDraftChange({
                                        description:
                                          "Changing the field kind or type clears its stored values and filters.",
                                        next,
                                      });
                                    } else {
                                      setDraft(next);
                                    }
                                  }}
                                  size="icon"
                                  type="button"
                                  variant="ghost"
                                >
                                  <HiOutlineTrash />
                                </Button>
                              </div>
                              <Select
                                onValueChange={(valueType) => {
                                  const next: CustomEmployeeCompositeField = {
                                    ...draft,
                                    fields: draft.fields.map((candidate) =>
                                      candidate.id === field.id
                                        ? {
                                            ...candidate,
                                            options:
                                              valueType === "option" ? candidate.options : [],
                                            valueType: valueType as CustomEmployeeValueType,
                                          }
                                        : candidate,
                                    ),
                                  };
                                  const original = store.employeeFieldDefinitions.find(
                                    (candidate) => candidate.id === draft.id,
                                  );
                                  const originalField =
                                    original?.kind === "composite"
                                      ? original.fields.find(
                                          (candidate) => candidate.id === field.id,
                                        )
                                      : undefined;
                                  if (originalField && originalField.valueType !== valueType) {
                                    setPendingDraftChange({
                                      description:
                                        "Changing the field kind or type clears its stored values and filters.",
                                      next,
                                    });
                                  } else {
                                    setDraft(next);
                                  }
                                }}
                                value={field.valueType}
                              >
                                <SelectTrigger aria-label={t("Field type")}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {VALUE_TYPES.map((type) => (
                                    <SelectItem key={type} value={type}>
                                      {t(
                                        type === "text"
                                          ? "Text"
                                          : type === "number"
                                            ? "Number"
                                            : type === "boolean"
                                              ? "Flag"
                                              : type === "date"
                                                ? "Date"
                                                : "Option",
                                      )}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <div className="flex items-center justify-between gap-3 text-sm">
                                <span>{t("Required")}</span>
                                <Switch
                                  aria-label={`${field.name || `${t("Subfield")} ${index + 1}`} · ${t("Required")}`}
                                  checked={field.required}
                                  disabled={field.id === draft.primaryFieldId}
                                  onCheckedChange={(required) =>
                                    setDraft({
                                      ...draft,
                                      fields: draft.fields.map((candidate) =>
                                        candidate.id === field.id
                                          ? { ...candidate, required }
                                          : candidate,
                                      ),
                                    })
                                  }
                                />
                              </div>
                              {field.valueType === "option" && (
                                <div className="grid gap-2">
                                  <Label>{t("Options")}</Label>
                                  {field.options.map((option, optionIndex) => (
                                    <div className="flex gap-2" key={option.id}>
                                      <Input
                                        onChange={(event) =>
                                          setDraft({
                                            ...draft,
                                            fields: draft.fields.map((candidate) =>
                                              candidate.id === field.id
                                                ? {
                                                    ...candidate,
                                                    options: candidate.options.map(
                                                      (current, currentIndex) =>
                                                        currentIndex === optionIndex
                                                          ? {
                                                              ...current,
                                                              label: event.currentTarget.value,
                                                            }
                                                          : current,
                                                    ),
                                                  }
                                                : candidate,
                                            ),
                                          })
                                        }
                                        value={option.label}
                                      />
                                      <Button
                                        aria-label={t("Delete option")}
                                        onClick={() => {
                                          const next: CustomEmployeeCompositeField = {
                                            ...draft,
                                            fields: draft.fields.map((candidate) =>
                                              candidate.id === field.id
                                                ? {
                                                    ...candidate,
                                                    options: candidate.options.filter(
                                                      (current) => current.id !== option.id,
                                                    ),
                                                  }
                                                : candidate,
                                            ),
                                          };
                                          const original = store.employeeFieldDefinitions.find(
                                            (candidate) => candidate.id === draft.id,
                                          );
                                          const originalField =
                                            original?.kind === "composite"
                                              ? original.fields.find(
                                                  (candidate) => candidate.id === field.id,
                                                )
                                              : undefined;
                                          if (
                                            originalField?.options.some(
                                              (candidate) => candidate.id === option.id,
                                            )
                                          ) {
                                            setPendingDraftChange({
                                              description:
                                                "Deleting this option clears it from every Employee.",
                                              next,
                                            });
                                          } else {
                                            setDraft(next);
                                          }
                                        }}
                                        size="icon"
                                        type="button"
                                        variant="ghost"
                                      >
                                        <HiOutlineTrash />
                                      </Button>
                                    </div>
                                  ))}
                                  <Button
                                    onClick={() =>
                                      setDraft({
                                        ...draft,
                                        fields: draft.fields.map((candidate) =>
                                          candidate.id === field.id
                                            ? {
                                                ...candidate,
                                                options: [
                                                  ...candidate.options,
                                                  { id: createUuid(), label: "" },
                                                ],
                                              }
                                            : candidate,
                                        ),
                                      })
                                    }
                                    size="sm"
                                    type="button"
                                    variant="secondary"
                                  >
                                    <HiOutlinePlus />
                                    {t("Add option")}
                                  </Button>
                                </div>
                              )}
                            </div>
                          ))}
                          <Button
                            onClick={() =>
                              setDraft({
                                ...draft,
                                fields: [
                                  ...draft.fields,
                                  {
                                    id: createUuid(),
                                    name: "",
                                    options: [],
                                    required: false,
                                    valueType: "text",
                                  },
                                ],
                              })
                            }
                            size="sm"
                            type="button"
                            variant="secondary"
                          >
                            <HiOutlinePlus />
                            {t("Add subfield")}
                          </Button>
                        </div>
                      </>
                    )}
                    {error && (
                      <div className="text-sm text-destructive" role="alert">
                        {messageText(error)}
                      </div>
                    )}
                    <div className="flex justify-end gap-2">
                      <Button onClick={() => setDraft(null)} type="button" variant="ghost">
                        {t("Cancel")}
                      </Button>
                      <Button onClick={save} type="button">
                        {t("Save")}
                      </Button>
                    </div>
                  </section>
                )}
              </TabsContent>
              <TabsContent className="grid gap-4" value="display">
                {DISPLAY_FORMAT_SECTIONS.map(({ key, label }) => {
                  const isEditor = key === "editor" || key === "editorExport";
                  const employee = isEditor ? editorPreviewEmployee : previewEmployee;
                  const unitContexts = isEditor
                    ? editorPreviewUnitContexts
                    : key === "units"
                      ? previewUnitContexts.slice(0, 1)
                      : previewUnitContexts;
                  return (
                    <section
                      className="grid gap-3"
                      data-demo-id={`employee-display-${key}`}
                      key={key}
                    >
                      <h3 className="text-sm font-medium">{t(label)}</h3>
                      <TemplateFormatInput
                        id={`employee-display-${key}-format`}
                        inlineMarkdownTools
                        label={t("Format")}
                        labelAction={
                          <Button
                            className="h-auto p-0 text-sm font-normal"
                            data-demo-id={`employee-display-${key}-reset`}
                            onClick={() => store.resetEmployeeDisplayFormat(key)}
                            type="button"
                            variant="link"
                          >
                            {t("Reset")}
                          </Button>
                        }
                        onChange={(format) => store.setEmployeeDisplayFormat(key, format)}
                        tokens={displayTokenOptions}
                        value={store.employeeDisplayFormats[key]}
                      />
                      <div className="grid gap-2">
                        <Label htmlFor={`employee-display-${key}-line-gap`}>
                          {t("Line spacing")}
                        </Label>
                        <Input
                          aria-label={t("Line spacing")}
                          className="w-24 tabular-nums"
                          data-demo-id={`employee-display-${key}-line-gap`}
                          id={`employee-display-${key}-line-gap`}
                          inputMode="numeric"
                          max={EMPLOYEE_DISPLAY_LINE_GAP_MAX}
                          min={EMPLOYEE_DISPLAY_LINE_GAP_MIN}
                          onBlur={() => {
                            commitLineGapInput(key);
                            setActiveLineGapKey(null);
                          }}
                          onChange={(event) => {
                            const value = event.currentTarget.value;
                            setLineGapInputs((current) => ({ ...current, [key]: value }));
                            const lineGap = parseEmployeeDisplayLineGapInput(value);
                            if (lineGap !== null) store.setEmployeeDisplayLineGap(key, lineGap);
                          }}
                          onFocus={() => setActiveLineGapKey(key)}
                          onKeyDown={(event) => {
                            if (event.key !== "Enter") return;
                            event.preventDefault();
                            event.currentTarget.blur();
                          }}
                          step={1}
                          type="number"
                          value={lineGapInputs[key]}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label>{t("Preview")}</Label>
                        <div
                          className={
                            key === "editorExport"
                              ? "overflow-hidden rounded-md border bg-white text-slate-950"
                              : "overflow-hidden rounded-md border bg-background"
                          }
                          data-demo-id={`employee-display-${key}-preview`}
                        >
                          <EmployeeCard
                            className="hover:bg-transparent active:bg-transparent"
                            displayFormat={store.employeeDisplayFormats[key]}
                            displayLineGap={store.employeeDisplayLineGaps[key]}
                            displayUnitContexts={unitContexts}
                            employee={employee}
                            variant={isEditor ? "compact" : "list"}
                          />
                        </div>
                      </div>
                    </section>
                  );
                })}
              </TabsContent>
            </Tabs>
          </DialogBody>
          <DialogFooter>
            <Button onClick={() => onOpenChange(false)} type="button" variant="outline">
              {t("Close")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog onOpenChange={(next) => !next && setDeleteId(null)} open={deleteId !== null}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Delete custom field?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("Values stored for every Employee will be removed.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deleteId) {
                  try {
                    store.deleteEmployeeFieldDefinition(deleteId);
                    setError(null);
                  } catch (deleteError) {
                    setError(describeError(deleteError));
                  }
                }
                setDeleteId(null);
              }}
            >
              {t("Delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        onOpenChange={(nextOpen) => !nextOpen && setPendingDraftChange(null)}
        open={pendingDraftChange !== null}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Clear stored values?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDraftChange ? t(pendingDraftChange.description) : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingDraftChange) setDraft(pendingDraftChange.next);
                setPendingDraftChange(null);
              }}
            >
              {t("Continue")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
});
