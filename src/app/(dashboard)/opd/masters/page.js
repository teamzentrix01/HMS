"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pagination } from "@/components/ui/pagination";
import { Building2, ChevronRight, ClipboardList, CreditCard, Database, Layers3, Pencil, Plus, Search, Save, Stethoscope, Trash2, UsersRound, X } from "lucide-react";

const tabs = [
  { id: "overview", label: "Master overview", icon: Database },
  { id: "clinical", label: "Departments & doctors", icon: Stethoscope },
  { id: "services", label: "Services", icon: Layers3 },
  { id: "billing", label: "Tariffs & billing", icon: CreditCard },
  { id: "reference", label: "Patient & visit rules", icon: ClipboardList },
];

const categories = ["GENERAL", "CASH", "CREDIT", "PACKAGE", "AYUSHMAN", "TPA / INSURANCE", "GOVERNMENT"];
const visitTypes = ["NEW CONSULTATION", "FOLLOW-UP", "REVIEW", "EMERGENCY", "INVESTIGATION ONLY", "PROCEDURE"];

export default function OpdMastersPage() {
  const [activeTab, setActiveTab] = useState("overview");
  const [search, setSearch] = useState("");
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [serviceSaving, setServiceSaving] = useState(false);
  const [serviceForm, setServiceForm] = useState({ name: "", code: "", baseCharge: "", category: "INVESTIGATION", isActive: true });
  const [servicePage, setServicePage] = useState(1);
  const [servicePageSize, setServicePageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({ departments: [], services: [], tariffs: [], staff: [] });
  const [legacy, setLegacy] = useState({ serviceHeads: [], categories: [], diagnoses: [], doctors: [], services: [], tariffs: [], serviceRates: [], categoryRates: [] });
  const [rules, setRules] = useState({ categories, visitTypes, paymentModes: ["CASH", "CARD", "UPI", "NEFT", "CHEQUE / DD", "CREDIT", "TPA / INSURANCE"], clinicalReferences: ["Diagnosis library", "Chief complaints", "Allergy categories", "Follow-up advice", "Prescription profiles"] });
  const [editingRules, setEditingRules] = useState(false);
  const [ruleDraft, setRuleDraft] = useState(rules);
  const [ruleMessage, setRuleMessage] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/departments").then((res) => res.json()),
      fetch("/api/admin/services-tariffs").then((res) => res.json()),
      fetch("/api/staff").then((res) => res.json()),
    ]).then(([departments, services, staff]) => {
      setData({
        departments: departments.departments || [],
        services: services.services || [],
        tariffs: services.tariffs || [],
        staff: staff.staff || [],
      });
    }).catch(() => setData({ departments: [], services: [], tariffs: [], staff: [] }))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetch("/api/opd/masters/legacy").then((res) => res.json()).then((result) => {
      if (result.services) setLegacy(result);
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    fetch("/api/opd/masters/rules").then((res) => res.json()).then((result) => {
      if (result.categories) {
        setRules(result);
        setRuleDraft(result);
      }
    }).catch(() => undefined);
  }, []);

  const saveRules = async () => {
    setRuleMessage("");
    const response = await fetch("/api/opd/masters/rules", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ruleDraft) });
    const result = await response.json();
    if (!response.ok) {
      setRuleMessage(result.error || "Unable to save rules.");
      return;
    }
    setRules(ruleDraft);
    setEditingRules(false);
    setRuleMessage("Rules saved successfully.");
  };

  const doctors = useMemo(() => legacy.doctors.length ? legacy.doctors : data.staff.filter((item) => ["doctor", "resident_doctor", "emergency_doctor"].includes(item.roleSlug)), [legacy.doctors, data.staff]);
  const services = useMemo(() => [
    ...legacy.services.map((item) => ({ ...item, sourceSystem: item.sourceSystem || "HIS_SQLSERVER" })),
    ...data.services.map((item) => ({ ...item, sourceSystem: item.sourceSystem || "HMS" })),
  ], [legacy.services, data.services]);
  const filteredServices = useMemo(() => services.filter((service) => {
    const query = search.trim().toLowerCase();
    return !query || `${service.name} ${service.code} ${service.category} ${service.departmentName || ""}`.toLowerCase().includes(query);
  }), [services, search]);
  const visibleServices = filteredServices.slice((servicePage - 1) * servicePageSize, servicePage * servicePageSize);
  useEffect(() => setServicePage(1), [search]);

  const openServiceEditor = (service = null) => {
    setEditingService(service);
    setServiceForm({
      name: service?.name || "",
      code: service?.code || "",
      baseCharge: service?.baseCharge ?? service?.basePrice ?? "",
      category: service?.category || "INVESTIGATION",
      isActive: service?.isActive !== false,
    });
    setServiceModalOpen(true);
  };

  const saveService = async (event) => {
    event.preventDefault();
    setServiceSaving(true);
    try {
      const isLegacy = editingService?.sourceSystem === "HIS_SQLSERVER";
      const response = await fetch(isLegacy ? "/api/opd/masters/legacy" : "/api/admin/services-tariffs", {
        method: editingService ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingService ? { ...serviceForm, id: editingService.id, basePrice: serviceForm.baseCharge } : { ...serviceForm, basePrice: serviceForm.baseCharge }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to save service");
      setServiceModalOpen(false);
      const [serviceData, legacyData] = await Promise.all([
        fetch("/api/admin/services-tariffs").then((res) => res.json()),
        fetch("/api/opd/masters/legacy").then((res) => res.json()),
      ]);
      setData((current) => ({ ...current, services: serviceData.services || current.services, tariffs: serviceData.tariffs || current.tariffs }));
      setLegacy((current) => ({ ...current, ...(legacyData.services ? legacyData : {}) }));
    } catch (error) {
      window.alert(error.message);
    } finally {
      setServiceSaving(false);
    }
  };

  if (activeTab === "services") {
    return <div className="space-y-5"><div className="flex items-center justify-between"><div><h1 className="text-2xl font-bold text-slate-900">OPD Services</h1><p className="text-sm text-slate-500">Create, edit, activate or deactivate authorized services.</p></div><div className="flex gap-2"><button type="button" onClick={() => openServiceEditor()} className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white"><Plus className="mr-1 inline h-3.5 w-3.5" />Create service</button><button type="button" onClick={() => setActiveTab("overview")} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700">Back to Masters</button></div></div><Card><CardContent className="p-0"><div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-bold text-slate-900">HIS OPD service catalog</h2><p className="text-xs text-slate-500">Search and paginate the complete service catalog.</p></div><div className="relative w-full sm:w-80"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search service or code..." className="pl-9" /></div></div><Table><TableHeader><TableRow>{["Legacy ID", "Code", "Service", "Service head", "Base rate", "Status", "Actions"].map((header) => <TableHead key={header}>{header}</TableHead>)}</TableRow></TableHeader><TableBody>{visibleServices.map((item) => <TableRow key={`${item.sourceSystem}-${item.id}`}><TableCell className="font-mono text-xs text-teal-800">{item.legacyId || item.id}</TableCell><TableCell className="font-mono text-xs">{item.code || "—"}</TableCell><TableCell className="font-semibold">{item.name}<div className="text-[10px] font-normal text-slate-400">{item.sourceSystem}</div></TableCell><TableCell className="text-xs text-slate-600">{item.legacyHeadId || "—"}</TableCell><TableCell className="font-semibold">₹{Number(item.baseCharge ?? item.basePrice ?? 0).toLocaleString("en-IN")}</TableCell><TableCell><Badge variant={item.isActive ? "success" : "outline"}>{item.isActive ? "Active" : "Inactive"}</Badge></TableCell><TableCell><div className="flex justify-end gap-1"><button type="button" onClick={() => openServiceEditor(item)} className="rounded-md border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"><Pencil className="mr-1 inline h-3 w-3" />Edit</button><button type="button" onClick={() => openServiceEditor(item)} className={`rounded-md border px-2 py-1 text-xs font-semibold ${item.isActive ? "border-red-200 text-red-700 hover:bg-red-50" : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"}`}><Power className="mr-1 inline h-3 w-3" />{item.isActive ? "Deactivate" : "Activate"}</button></div></TableCell></TableRow>)}{!visibleServices.length && <TableRow><TableCell colSpan={7} className="py-10 text-center text-sm text-slate-400">{loading ? "Loading services..." : "No services found."}</TableCell></TableRow>}</TableBody></Table><Pagination page={servicePage} pageSize={servicePageSize} total={filteredServices.length} onPageChange={setServicePage} onPageSizeChange={(size) => { setServicePageSize(size); setServicePage(1); }} /></CardContent></Card>{serviceModalOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"><form onSubmit={saveService} className="w-full max-w-lg space-y-4 rounded-xl bg-white p-5 shadow-xl"><div className="flex items-center justify-between"><h2 className="text-lg font-bold text-slate-900">{editingService ? "Edit service" : "Create service"}</h2><button type="button" onClick={() => setServiceModalOpen(false)}><X className="h-4 w-4" /></button></div><Input label="Service name" value={serviceForm.name} onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })} required /><div className="grid grid-cols-2 gap-3"><Input label="Service code" value={serviceForm.code} onChange={(e) => setServiceForm({ ...serviceForm, code: e.target.value })} /><Input label="Base rate" type="number" min="0" value={serviceForm.baseCharge} onChange={(e) => setServiceForm({ ...serviceForm, baseCharge: e.target.value })} required /></div><label className="flex items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" checked={serviceForm.isActive} onChange={(e) => setServiceForm({ ...serviceForm, isActive: e.target.checked })} /> Active for new workflows</label><div className="flex justify-end gap-2 border-t border-slate-100 pt-3"><button type="button" onClick={() => setServiceModalOpen(false)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold">Cancel</button><button type="submit" disabled={serviceSaving} className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{serviceSaving ? "Saving..." : "Save service"}</button></div></form></div>}</div>;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-teal-700"><Link href="/opd" className="hover:underline">OPD Workbench</Link><ChevronRight className="h-3.5 w-3.5" /> Masters</div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">OPD Masters</h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-500">Configure the reference data used by registration, queue, consultation, orders and billing from one controlled workspace.</p>
        </div>
        <div className="flex gap-2">
          <Link className="inline-flex h-8 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 shadow-sm hover:bg-slate-50" href="/admin/departments">Manage departments</Link>
          <Link className="inline-flex h-8 items-center justify-center rounded-lg border border-teal-800 bg-teal-700 px-3 text-xs font-semibold text-white shadow-sm hover:bg-teal-800" href="/admin/services-tariffs">Manage services & tariffs</Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-white p-2 md:grid-cols-5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)} className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition ${activeTab === tab.id ? "bg-teal-700 text-white shadow-sm" : "text-slate-600 hover:bg-slate-50"}`}><Icon className="h-4 w-4" />{tab.label}</button>;
        })}
      </div>

      {activeTab === "overview" && <>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MasterCard icon={UsersRound} title="Patient categories" value={legacy.categories.length || categories.length} description="Imported HIS payer categories" tone="teal" />
          <MasterCard icon={Building2} title="Departments / heads" value={legacy.serviceHeads.length || data.departments.length} description="Imported HIS clinical ownership" tone="blue" />
          <MasterCard icon={Stethoscope} title="Consultants" value={doctors.length} description="Available OPD clinicians" tone="violet" />
          <MasterCard icon={Layers3} title="Services" value={services.length} description="Imported HIS chargeable services" tone="amber" />
        </div>
        <Card><CardContent className="grid gap-4 p-5 md:grid-cols-2">
          <MasterGroup title="Clinical masters" items={["Departments", "Consultant doctors", "Service heads & services", "Diagnosis library"]} onSelect={(item) => setActiveTab(item === "Departments" || item === "Consultant doctors" ? "clinical" : "services")} />
          <MasterGroup title="Registration & billing masters" items={["Patient category", "Visit type", "Payment mode", "Tariff and discount rules"]} onSelect={(item) => setActiveTab(item.includes("Tariff") ? "billing" : "reference")} />
        </CardContent></Card>
        <div className="rounded-xl border border-teal-100 bg-teal-50 p-4 text-sm text-teal-900"><p className="font-bold">Legacy HIS mapping policy</p><p className="mt-1 text-teal-800">Existing source IDs remain preserved for historical OPD records. Inactive or duplicate legacy masters are hidden from new workflows, not deleted.</p></div>
      </>}

      {activeTab === "clinical" && <MasterTable title="Departments & service heads" subtitle="Imported HIS department/service ownership references" headers={["Legacy ID", "Name", "Source", "Status"]} rows={(legacy.serviceHeads.length ? legacy.serviceHeads : data.departments).map((item) => [item.legacyId || item.id, item.name, item.sourceSystem || "HMS", item.isActive ? "Active" : "Inactive"])} empty={loading ? "Loading departments…" : "No departments found."} />}
      {activeTab === "clinical" && <MasterTable title="Consultant doctors" subtitle="OPD clinicians imported from the HIS doctor master" headers={["Legacy ID", "Name", "Qualification / role", "Status"]} rows={doctors.filter((item) => !search || `${item.name || item.firstName || ""} ${item.qualification || item.roleName || ""}`.toLowerCase().includes(search.toLowerCase())).slice(0, 100).map((item) => [item.legacyId || item.id, item.name || `${item.firstName || ""} ${item.lastName || ""}`.trim(), item.qualification || item.designation || item.roleName || item.roleSlug || "Consultant", item.isActive === false || item.status === "INACTIVE" ? "Inactive" : "Active"])} empty={loading ? "Loading consultants…" : "No consultants found."} />}

      {activeTab === "services" && <Card><CardContent className="p-0"><div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-bold text-slate-900">HIS OPD service catalog</h2><p className="text-xs text-slate-500">Showing imported legacy services with preserved HIS IDs.</p></div><div className="relative w-full sm:w-80"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search service or code…" className="pl-9" /></div></div><Table><TableHeader><TableRow><TableHead>Legacy ID</TableHead><TableHead>Code</TableHead><TableHead>Service</TableHead><TableHead>Service head</TableHead><TableHead>Base rate</TableHead><TableHead>Status</TableHead></TableRow></TableHeader><TableBody>{filteredServices.map((item) => <TableRow key={item.id}><TableCell className="font-mono text-xs text-teal-800">{item.legacyId || item.id}</TableCell><TableCell className="font-mono text-xs">{item.code || "—"}</TableCell><TableCell className="font-semibold">{item.name}</TableCell><TableCell className="text-xs text-slate-600">{item.legacyHeadId || "—"}</TableCell><TableCell className="font-semibold">₹{Number(item.baseCharge ?? item.basePrice ?? 0).toLocaleString("en-IN")}</TableCell><TableCell><Badge variant={item.isActive ? "success" : "outline"}>{item.isActive ? "Active" : "Inactive"}</Badge></TableCell></TableRow>)}{!filteredServices.length && <TableRow><TableCell colSpan={6} className="py-10 text-center text-sm text-slate-400">{loading ? "Loading services…" : "No services found."}</TableCell></TableRow>}</TableBody></Table></CardContent></Card>}

      {activeTab === "billing" && <Card><CardContent className="p-5"><h2 className="font-bold text-slate-900">OPD tariff and billing rules</h2><p className="mt-1 text-sm text-slate-500">Tariff plans are managed centrally and applied as a rate snapshot when a bill is finalized.</p><div className="mt-5 overflow-hidden rounded-lg border border-slate-200"><Table><TableHeader><TableRow><TableHead>Plan</TableHead><TableHead>Configured rates</TableHead><TableHead>Use in OPD</TableHead></TableRow></TableHeader><TableBody>{data.tariffs.slice(0, 100).map((item) => <TableRow key={item.id}><TableCell className="font-semibold">{item.planName}</TableCell><TableCell>{data.services.find((service) => service.id === item.serviceId)?.name || `Service #${item.serviceId}`} — ₹{Number(item.rate || 0).toLocaleString("en-IN")}</TableCell><TableCell><Badge variant={item.isActive ? "success" : "outline"}>{item.isActive ? "Active" : "Inactive"}</Badge></TableCell></TableRow>)}{!data.tariffs.length && <TableRow><TableCell colSpan={3} className="py-10 text-center text-sm text-slate-400">No tariff rows configured yet.</TableCell></TableRow>}</TableBody></Table></div></CardContent></Card>}

      {activeTab === "billing" && <Card><CardContent className="p-5"><div className="flex items-center justify-between"><div><h2 className="font-bold text-slate-900">HIS tariff master</h2><p className="text-xs text-slate-500">Imported tariff plans and patient-category discount mappings from HIS.</p></div><Badge variant="outline">{legacy.tariffs.length} plans · {legacy.categoryRates.length} category mappings</Badge></div><div className="mt-4 overflow-x-auto"><Table><TableHeader><TableRow><TableHead>Legacy ID</TableHead><TableHead>Tariff</TableHead><TableHead>Billing</TableHead><TableHead>Doctor visit</TableHead><TableHead>Bed charges</TableHead><TableHead>Status</TableHead></TableRow></TableHeader><TableBody>{legacy.tariffs.map((item) => <TableRow key={item.id}><TableCell className="font-mono text-xs text-teal-800">{item.legacyId}</TableCell><TableCell className="font-semibold">{item.name}</TableCell><TableCell>{item.billingFlag || "—"}</TableCell><TableCell>{item.visitFlag || "—"}</TableCell><TableCell>{item.bedChargeFlag || "—"}</TableCell><TableCell><Badge variant={item.isActive ? "success" : "outline"}>{item.isActive ? "Active" : "Inactive"}</Badge></TableCell></TableRow>)}{!legacy.tariffs.length && <TableRow><TableCell colSpan={6} className="py-8 text-center text-sm text-slate-400">No HIS tariff records imported.</TableCell></TableRow>}</TableBody></Table></div></CardContent></Card>}

      {activeTab === "reference" && <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <div><h2 className="font-bold text-slate-900">Patient & visit rules</h2><p className="text-xs text-slate-500">Changes apply to new OPD registrations only. Historical bills and visits remain unchanged.</p></div>
          <div className="flex items-center gap-2">{ruleMessage && <span className="text-xs font-semibold text-emerald-700">{ruleMessage}</span>}{editingRules ? <><button type="button" onClick={() => { setRuleDraft(rules); setEditingRules(false); }} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"><X className="h-3.5 w-3.5" /> Cancel</button><button type="button" onClick={saveRules} className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white"><Save className="h-3.5 w-3.5" /> Save changes</button></> : <button type="button" onClick={() => { setRuleDraft(rules); setEditingRules(true); setRuleMessage(""); }} className="inline-flex items-center gap-1 rounded-lg border border-teal-700 px-3 py-2 text-xs font-semibold text-teal-800"><Pencil className="h-3.5 w-3.5" /> Edit rules</button>}</div>
        </div>
        <div className="grid gap-4 md:grid-cols-2"><ReferenceCard title="Patient categories" items={editingRules ? ruleDraft.categories : (legacy.categories.length ? legacy.categories.map((item) => item.name) : rules.categories)} description="Imported from HIS patient category master." editable={editingRules} onChange={(items) => setRuleDraft((current) => ({ ...current, categories: items }))} /><ReferenceCard title="Visit types" items={editingRules ? ruleDraft.visitTypes : rules.visitTypes} description="Used during appointment and walk-in OPD registration." editable={editingRules} onChange={(items) => setRuleDraft((current) => ({ ...current, visitTypes: items }))} /><ReferenceCard title="Payment modes" items={editingRules ? ruleDraft.paymentModes : rules.paymentModes} description="Available in the billing drawer and receipt flow." editable={editingRules} onChange={(items) => setRuleDraft((current) => ({ ...current, paymentModes: items }))} /><ReferenceCard title="Clinical reference" items={editingRules ? ruleDraft.clinicalReferences : rules.clinicalReferences} description="Clinical masters remain available from the consultation workspace." editable={editingRules} onChange={(items) => setRuleDraft((current) => ({ ...current, clinicalReferences: items }))} /></div>
      </div>}
    </div>
  );
}

function MasterCard({ icon: Icon, title, value, description, tone }) { return <Card><CardContent className="flex items-center gap-3 p-4"><div className={`rounded-xl p-3 ${tone === "teal" ? "bg-teal-50 text-teal-700" : tone === "blue" ? "bg-blue-50 text-blue-700" : tone === "violet" ? "bg-violet-50 text-violet-700" : "bg-amber-50 text-amber-700"}`}><Icon className="h-5 w-5" /></div><div><p className="text-2xl font-bold text-slate-900">{value}</p><p className="text-xs font-bold text-slate-700">{title}</p><p className="text-[11px] text-slate-500">{description}</p></div></CardContent></Card>; }
function MasterGroup({ title, items, onSelect }) { return <div className="rounded-xl border border-slate-200 p-4"><h3 className="font-bold text-slate-900">{title}</h3><div className="mt-3 space-y-1">{items.map((item) => <button key={item} type="button" onClick={() => onSelect(item)} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-slate-600 hover:bg-teal-50 hover:text-teal-800"><span>{item}</span><ChevronRight className="h-4 w-4" /></button>)}</div></div>; }
function MasterTable({ title, subtitle, headers, rows, empty }) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const visibleRows = rows.slice((page - 1) * pageSize, page * pageSize);
  useEffect(() => setPage(1), [rows.length]);
  return <Card><CardContent className="p-0"><div className="border-b border-slate-100 p-4"><h2 className="font-bold text-slate-900">{title}</h2><p className="text-xs text-slate-500">{subtitle}</p></div><Table><TableHeader><TableRow>{headers.map((header) => <TableHead key={header}>{header}</TableHead>)}</TableRow></TableHeader><TableBody>{visibleRows.map((row, index) => <TableRow key={`${row[0]}-${index}`}>{row.map((cell, cellIndex) => <TableCell key={`${cell}-${cellIndex}`} className={cellIndex === 0 ? "font-semibold" : "text-xs text-slate-600"}>{cell}</TableCell>)}</TableRow>)}{!visibleRows.length && <TableRow><TableCell colSpan={headers.length} className="py-10 text-center text-sm text-slate-400">{empty}</TableCell></TableRow>}</TableBody></Table><Pagination page={page} pageSize={pageSize} total={rows.length} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} /></CardContent></Card>;
}
function ReferenceCard({ title, items, description, editable, onChange }) {
  const [newItem, setNewItem] = useState("");
  const addItem = () => { const value = newItem.trim(); if (!value || items.includes(value)) return; onChange([...items, value]); setNewItem(""); };
  return <Card><CardContent className="p-5"><div className="flex items-start justify-between gap-3"><div><h2 className="font-bold text-slate-900">{title}</h2><p className="mt-1 text-xs text-slate-500">{description}</p></div>{editable && <span className="rounded-full bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-700">Editing</span>}</div><div className="mt-4 flex flex-wrap gap-2">{items.map((item) => editable ? <span key={item} className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700">{item}<button type="button" aria-label={`Remove ${item}`} onClick={() => onChange(items.filter((value) => value !== item))} className="text-slate-400 hover:text-red-600"><Trash2 className="h-3 w-3" /></button></span> : <Badge key={item} variant="outline" className="bg-slate-50 px-3 py-1.5">{item}</Badge>)}</div>{editable && <div className="mt-4 flex gap-2"><Input value={newItem} onChange={(event) => setNewItem(event.target.value)} onKeyDown={(event) => event.key === "Enter" && addItem()} placeholder="Add a rule" className="h-8 text-xs" /><button type="button" onClick={addItem} className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" /> Add</button></div>}</CardContent></Card>;
}

