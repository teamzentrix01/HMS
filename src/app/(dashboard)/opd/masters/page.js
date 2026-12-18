"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Building2,
  ChevronRight,
  ClipboardList,
  CreditCard,
  Database,
  Layers3,
  Pencil,
  Plus,
  Search,
  Stethoscope,
  Power,
  UsersRound,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Modal } from "@/components/ui/modal";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Pagination } from "@/components/ui/pagination";

const tabs = [
  { id: "overview", label: "Master overview", icon: Database },
  {
    id: "departments",
    label: "Departments",
    icon: Building2,
    entity: "departments",
  },
  { id: "doctors", label: "Doctors", icon: Stethoscope, entity: "doctors" },
  { id: "services", label: "Services", icon: Layers3, entity: "services" },
  {
    id: "tariffs",
    label: "Tariffs & billing",
    icon: CreditCard,
    entity: "tariffs",
  },
  { id: "rules", label: "Patient & visit rules", icon: ClipboardList },
];

const emptyForm = {
  name: "",
  code: "",
  type: "CLINICAL",
  description: "",
  headOfDepartment: "",
  phoneExtension: "",
  registrationNumber: "",
  qualification: "",
  designation: "",
  legacyDepartmentId: "",
  legacyHeadId: "",
  baseCharge: "",
  percentage: "",
  billingFlag: "",
  visitFlag: "",
  bedChargeFlag: "",
  isActive: true,
};

export default function OpdMastersPage() {
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState("overview");
  const [search, setSearch] = useState("");
  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    totalRecords: 0,
    totalPages: 0,
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [rules, setRules] = useState({
    categories: [],
    visitTypes: [],
    paymentModes: [],
    clinicalReferences: [],
  });
  const [ruleDraft, setRuleDraft] = useState(rules);
  const [ruleSaving, setRuleSaving] = useState(false);

  const tab = tabs.find((item) => item.id === activeTab) || tabs[0];

  useEffect(() => {
    const requestedTab = searchParams.get("tab") || "overview";
    setActiveTab(
      tabs.some((item) => item.id === requestedTab) ? requestedTab : "overview",
    );
    setPage(1);
    setSearch("");
  }, [searchParams]);

  const loadRecords = async (
    requestedPage = page,
    requestedLimit = pageSize,
    requestedSearch = search,
  ) => {
    if (!tab.entity) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({
        entity: tab.entity,
        page: String(requestedPage),
        limit: String(requestedLimit),
      });
      if (requestedSearch.trim()) params.set("q", requestedSearch.trim());
      const response = await fetch(
        `/api/opd/masters/catalog?${params.toString()}`,
      );
      const result = await response.json();
      setRecords(result.data || []);
      setPagination(
        result.pagination || {
          page: requestedPage,
          limit: requestedLimit,
          totalRecords: 0,
          totalPages: 0,
        },
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (tab.entity) loadRecords(page, pageSize, search);
  }, [activeTab, page, pageSize]);

  useEffect(() => {
    if (!tab.entity) return;
    const timer = setTimeout(() => {
      setPage(1);
      loadRecords(1, pageSize, search);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    fetch("/api/opd/masters/rules")
      .then((response) => response.json())
      .then((result) => {
        setRules(result);
        setRuleDraft(result);
      })
      .catch(() => undefined);
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };
  const openEdit = (record) => {
    setEditing(record);
    setForm({
      ...emptyForm,
      ...record,
      baseCharge: record.baseCharge || "",
      isActive: record.isActive !== false,
    });
    setModalOpen(true);
  };
  const entityForApi =
    tab.entity === "departments"
      ? "department"
      : tab.entity === "doctors"
        ? "doctor"
        : tab.entity === "services"
          ? "service"
          : "tariff";

  const saveRecord = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch("/api/opd/masters/catalog", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          id: editing?.id,
          entity: entityForApi,
        }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error || "Unable to save master record");
      setModalOpen(false);
      loadRecords(page, pageSize, search);
    } catch (error) {
      window.alert(error.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleRecord = async (record) => {
    if (
      !window.confirm(
        `${record.isActive ? "Deactivate" : "Activate"} ${record.name}?`,
      )
    )
      return;
    const response = await fetch("/api/opd/masters/catalog", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...record,
        entity: entityForApi,
        isActive: !record.isActive,
      }),
    });
    if (response.ok) loadRecords(page, pageSize, search);
  };

  const saveRules = async () => {
    setRuleSaving(true);
    try {
      const response = await fetch("/api/opd/masters/rules", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(ruleDraft),
      });
      if (!response.ok) throw new Error("Unable to save rules");
      setRules(ruleDraft);
    } catch (error) {
      window.alert(error.message);
    } finally {
      setRuleSaving(false);
    }
  };

  const countLabel = useMemo(
    () => `${pagination.totalRecords || 0} records`,
    [pagination.totalRecords],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-teal-700">
            <Link href="/opd" className="hover:underline">
              OPD Workbench
            </Link>
            <ChevronRight className="h-3.5 w-3.5" /> Masters
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            OPD Masters
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-500">
            One controlled workspace for OPD departments, doctors, services,
            tariffs and registration rules.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            className="inline-flex h-8 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800"
            href="/admin/departments"
          >
            Hospital departments
          </Link>
          <Link
            className="inline-flex h-8 items-center justify-center rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white"
            href="/admin/services-tariffs"
          >
            All services
          </Link>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-white p-2 md:grid-cols-6">
        {tabs.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setSearch("");
                setPage(1);
              }}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold ${activeTab === item.id ? "bg-teal-700 text-white" : "text-slate-600 hover:bg-slate-50"}`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {activeTab === "overview" && <Overview onSelect={setActiveTab} />}
      {tab.entity && (
        <Card>
          <CardContent className="p-0">
            <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-bold text-slate-900">{tab.label}</h2>
                <p className="text-xs text-slate-500">
                  Server-side search and pagination · {countLabel}
                </p>
              </div>
              <div className="flex gap-2">
                <div className="relative w-full sm:w-72">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={`Search ${tab.label.toLowerCase()}...`}
                    className="pl-9"
                  />
                </div>
                <button
                  type="button"
                  onClick={openCreate}
                  className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create
                </button>
              </div>
            </div>
            <MasterTable
              entity={tab.entity}
              rows={records}
              loading={loading}
              onEdit={openEdit}
              onToggle={toggleRecord}
            />
            <Pagination
              page={pagination.page || page}
              pageSize={pagination.limit || pageSize}
              total={pagination.totalRecords || 0}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          </CardContent>
        </Card>
      )}
      {activeTab === "rules" && (
        <RulesPanel
          rules={rules}
          draft={ruleDraft}
          setDraft={setRuleDraft}
          saving={ruleSaving}
          onSave={saveRules}
        />
      )}

      {tab.entity && (
        <MasterFormModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          entity={entityForApi}
          editing={editing}
          form={form}
          setForm={setForm}
          saving={saving}
          onSubmit={saveRecord}
        />
      )}
    </div>
  );
}

function MasterTable({ entity, rows, loading, onEdit, onToggle }) {
  const columns =
    entity === "departments"
      ? ["Code", "Department", "Type", "HOD", "Status", "Actions"]
      : entity === "doctors"
        ? [
            "Legacy ID",
            "Doctor",
            "Registration",
            "Qualification",
            "Designation",
            "Department",
            "Visit",
            "Status",
            "Actions",
          ]
        : entity === "services"
          ? [
              "Legacy ID",
              "Code",
              "Service",
              "Service head",
              "Base rate",
              "Status",
              "Actions",
            ]
          : [
              "Legacy ID",
              "Tariff",
              "Percentage",
              "Billing",
              "Visit",
              "Status",
              "Actions",
            ];
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {columns.map((column) => (
            <TableHead key={column}>{column}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {loading ? (
          <TableRow>
            <TableCell
              colSpan={columns.length}
              className="py-12 text-center text-sm text-slate-400"
            >
              Loading records...
            </TableCell>
          </TableRow>
        ) : rows.length ? (
          rows.map((row) => (
            <TableRow key={row.id}>
              {entity === "departments" && (
                <>
                  <TableCell className="font-mono text-xs font-semibold text-teal-800">
                    {row.code}
                  </TableCell>
                  <TableCell className="font-semibold">
                    {row.name}
                    <div className="text-[11px] text-slate-500">
                      {row.description}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{row.type}</Badge>
                  </TableCell>
                  <TableCell className="text-xs">
                    {row.headOfDepartment || "—"}
                  </TableCell>
                </>
              )}
              {entity === "doctors" && (
                <>
                  <TableCell className="font-mono text-xs text-teal-800">
                    {row.legacyId}
                  </TableCell>
                  <TableCell className="font-semibold">
                    {row.name}
                    <div className="text-[11px] font-normal text-slate-500">
                      {row.designation || row.departmentName || row.visitFlag || "HIS doctor master"}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs">
                    {row.registrationNumber || "—"}
                  </TableCell>
                  <TableCell className="text-xs">
                    {row.qualification || "—"}
                  </TableCell>
                  <TableCell className="text-xs">
                    {row.designation || "—"}
                  </TableCell>
                  <TableCell className="text-xs">
                    {row.departmentName || (row.legacyDepartmentId ? `Legacy #${row.legacyDepartmentId}` : "—")}
                  </TableCell>
                  <TableCell className="text-xs">
                    {row.visitFlag || "—"}
                  </TableCell>
                </>
              )}
              {entity === "services" && (
                <>
                  <TableCell className="font-mono text-xs text-teal-800">
                    {row.legacyId}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {row.code || "—"}
                  </TableCell>
                  <TableCell className="font-semibold">{row.name}</TableCell>
                  <TableCell className="text-xs">
                    {row.legacyHeadId || "—"}
                  </TableCell>
                  <TableCell>
                    ₹{Number(row.baseCharge || 0).toLocaleString("en-IN")}
                  </TableCell>
                </>
              )}
              {entity === "tariffs" && (
                <>
                  <TableCell className="font-mono text-xs text-teal-800">
                    {row.legacyId}
                  </TableCell>
                  <TableCell className="font-semibold">{row.name}</TableCell>
                  <TableCell>{row.percentage || "—"}</TableCell>
                  <TableCell>{row.billingFlag || "—"}</TableCell>
                  <TableCell>{row.visitFlag || "—"}</TableCell>
                </>
              )}
              <TableCell>
                <Badge variant={row.isActive ? "success" : "outline"}>
                  {row.isActive ? "Active" : "Inactive"}
                </Badge>
              </TableCell>
              <TableCell className="text-right">
                <button
                  type="button"
                  onClick={() => onEdit(row)}
                  className="mr-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-semibold"
                >
                  <Pencil className="mr-1 inline h-3 w-3" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => onToggle(row)}
                  className="rounded-md border border-slate-200 px-2 py-1 text-xs font-semibold"
                >
                  <Power className="mr-1 inline h-3 w-3" />
                  {row.isActive ? "Deactivate" : "Activate"}
                </button>
              </TableCell>
            </TableRow>
          ))
        ) : (
          <TableRow>
            <TableCell
              colSpan={columns.length}
              className="py-12 text-center text-sm text-slate-400"
            >
              No matching records found.
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}

function MasterFormModal({
  open,
  onClose,
  entity,
  editing,
  form,
  setForm,
  saving,
  onSubmit,
}) {
  const field = (key, label, type = "text") => (
    <Input
      label={label}
      type={type}
      value={form[key] || ""}
      onChange={(event) => setForm({ ...form, [key]: event.target.value })}
      required={key === "name"}
    />
  );
  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title={`${editing ? "Edit" : "Create"} ${entity}`}
      description="OPD master record details"
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {field(
          "name",
          entity === "department"
            ? "Department name"
            : entity === "doctor"
              ? "Doctor name"
              : entity === "service"
                ? "Service name"
                : "Tariff name",
        )}
        {entity === "department" && (
          <>
            <div className="grid grid-cols-2 gap-3">
              {field("code", "Code")}
              {
                <Select
                  label="Type"
                  value={form.type}
                  onChange={(event) =>
                    setForm({ ...form, type: event.target.value })
                  }
                >
                  <option>CLINICAL</option>
                  <option>DIAGNOSTIC</option>
                  <option>PHARMACY</option>
                  <option>ADMINISTRATIVE</option>
                  <option>SUPPORT</option>
                </Select>
              }
            </div>
            {field("headOfDepartment", "Head of department")}
            {field("phoneExtension", "Phone extension")}
            {field("description", "Description")}
          </>
        )}
        {entity === "doctor" && (
          <>
            <div className="grid grid-cols-2 gap-3">
              {field("registrationNumber", "Registration number")}
              {field("qualification", "Qualification")}
            </div>
            {field("designation", "Designation")}
            {field("legacyDepartmentId", "Department legacy ID", "number")}
            {field("visitFlag", "Visit setting")}
          </>
        )}
        {entity === "service" && (
          <>
            <div className="grid grid-cols-2 gap-3">
              {field("code", "Service code")}
              {field("baseCharge", "Base charge", "number")}
            </div>
            {field("legacyHeadId", "Service head legacy ID", "number")}
          </>
        )}
        {entity === "tariff" && (
          <>
            <div className="grid grid-cols-2 gap-3">
              {field("percentage", "Percentage")}
              {field("billingFlag", "Billing flag")}
            </div>
            {field("visitFlag", "Visit flag")}
            {field("bedChargeFlag", "Bed charge flag")}
          </>
        )}
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={form.isActive !== false}
            onChange={(event) =>
              setForm({ ...form, isActive: event.target.checked })
            }
          />{" "}
          Active for new workflows
        </label>
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function Overview({ onSelect }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MasterCard
          icon={Building2}
          title="Departments"
          description="OPD departments and service heads"
          onClick={() => onSelect("departments")}
        />
        <MasterCard
          icon={Stethoscope}
          title="Doctors"
          description="Consultant and clinician master"
          onClick={() => onSelect("doctors")}
        />
        <MasterCard
          icon={Layers3}
          title="Services"
          description="Chargeable OPD services"
          onClick={() => onSelect("services")}
        />
        <MasterCard
          icon={CreditCard}
          title="Tariffs"
          description="Billing and rate masters"
          onClick={() => onSelect("tariffs")}
        />
      </div>
      <Card>
        <CardContent className="p-5">
          <div className="flex items-center gap-3 text-sm text-slate-600">
            <UsersRound className="h-5 w-5 text-teal-700" />
            Use the tabs above to search, paginate, create, edit, activate or
            deactivate each OPD master.
          </div>
        </CardContent>
      </Card>
    </>
  );
}
function MasterCard({ icon: Icon, title, description, onClick }) {
  return (
    <button type="button" onClick={onClick} className="text-left">
      <Card className="transition hover:border-teal-300 hover:shadow-sm">
        <CardContent className="p-4">
          <Icon className="h-5 w-5 text-teal-700" />
          <p className="mt-3 font-bold text-slate-900">{title}</p>
          <p className="mt-1 text-xs text-slate-500">{description}</p>
        </CardContent>
      </Card>
    </button>
  );
}
function RulesPanel({ rules, draft, setDraft, saving, onSave }) {
  const groups = [
    ["categories", "Patient categories"],
    ["visitTypes", "Visit types"],
    ["paymentModes", "Payment modes"],
    ["clinicalReferences", "Clinical references"],
  ];
  return (
    <Card>
      <CardContent className="space-y-5 p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-bold text-slate-900">Patient & visit rules</h2>
            <p className="text-xs text-slate-500">
              Small controlled reference lists used by OPD registration and
              billing.
            </p>
          </div>
          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white"
          >
            {saving ? "Saving..." : "Save rules"}
          </button>
        </div>
        {groups.map(([key, label]) => (
          <RuleEditor
            key={key}
            label={label}
            values={draft[key] || []}
            onChange={(values) => setDraft({ ...draft, [key]: values })}
          />
        ))}
      </CardContent>
    </Card>
  );
}
function RuleEditor({ label, values, onChange }) {
  const [value, setValue] = useState("");
  return (
    <div className="rounded-lg border border-slate-200 p-3">
      <div className="text-sm font-bold text-slate-800">{label}</div>
      <div className="mt-2 flex flex-wrap gap-2">
        {values.map((item) => (
          <span
            key={item}
            className="inline-flex items-center gap-1 rounded-md bg-slate-50 px-2 py-1 text-xs"
          >
            {item}
            <button
              type="button"
              onClick={() => onChange(values.filter((entry) => entry !== item))}
              className="font-bold text-red-600"
            >
              ×
            </button>
          </span>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <Input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={`Add ${label.toLowerCase()}`}
          className="h-8 text-xs"
        />
        <button
          type="button"
          onClick={() => {
            if (value.trim()) {
              onChange([...values, value.trim()]);
              setValue("");
            }
          }}
          className="rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white"
        >
          Add
        </button>
      </div>
    </div>
  );
}
