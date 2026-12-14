"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ClipboardList, FileBarChart, Users, ArrowLeft, Search, Printer, Download } from "lucide-react";

export default function OpdReportsPage() {
  const searchParams = useSearchParams();
  const [report, setReport] = useState(searchParams.get("report") || "activity");
  const [reportGroup, setReportGroup] = useState(searchParams.get("group") || "clinical");
  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ query: "", from: new Date().toISOString().split("T")[0], to: new Date().toISOString().split("T")[0], status: "ALL" });

  const generateReport = async () => {
    setLoading(true);
    try {
      const [appointmentsResponse, patientsResponse] = await Promise.all([
        fetch(`/api/appointments?date=${filters.from}`),
        fetch(`/api/patients${filters.query ? `?q=${encodeURIComponent(filters.query)}` : ""}`),
      ]);
      const appointmentData = await appointmentsResponse.json();
      const patientData = await patientsResponse.json();
      setAppointments(appointmentData.appointments || []);
      setPatients(patientData.patients || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { generateReport(); }, []);
  const filteredAppointments = useMemo(() => appointments.filter((item) => filters.status === "ALL" || item.status === filters.status), [appointments, filters.status]);
  const counts = { total: filteredAppointments.length, waiting: filteredAppointments.filter((a) => a.status === "WAITING").length, completed: filteredAppointments.filter((a) => a.status === "COMPLETED").length, cancelled: filteredAppointments.filter((a) => a.status === "CANCELLED").length };
  const reportGroups = {
    clinical: { label: "OPD clinical", reports: [["activity", "Daily OPD activity", "Live queue, visits and completion status"], ["patients", "Patient directory", "UHID, demographics, contact and emergency details"], ["appointments", "Appointments & queue", "Doctor-wise slots, tokens and visit status"]] },
    financial: { label: "Financial & collection", reports: [["collection", "Collection summary", "Date-wise OPD receipts and payment modes"], ["billStatus", "Bill status report", "Paid, due, cancelled and pending bills"], ["discountRefund", "Discount & refund report", "Discount approvals, refunds and cancellations"]] },
    doctor: { label: "Doctor & master", reports: [["doctorCount", "Doctor-wise OPD count", "Consultations and visits by consultant"], ["departmentService", "Department-wise service", "Services ordered by department"], ["serviceDetails", "Service details report", "Service usage, tariff and billing snapshot"]] },
    governance: { label: "Registration & audit", reports: [["patientRegister", "Daily patient register", "New registrations and UHID generation"], ["followup", "Follow-up report", "Due and completed follow-up visits"], ["userActivity", "User activity report", "Report generation and operational audit trail"]] },
  };

  useEffect(() => {
    const group = searchParams.get("group");
    if (group && reportGroups[group]) setReportGroup(group);
    if (searchParams.get("report")) setReport(searchParams.get("report") === "patientRegister" ? "patients" : searchParams.get("report"));
  }, [searchParams]);

  return <div className="space-y-5">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><Link href="/opd" className="inline-flex items-center gap-1 text-xs text-teal-700"><ArrowLeft className="h-3.5 w-3.5" /> OPD Workbench</Link><h1 className="mt-2 text-2xl font-bold text-slate-900">OPD Reports</h1><p className="mt-1 text-sm text-slate-500">Generate live OPD activity and patient directory reports from one workspace.</p></div><div className="flex gap-2"><Button variant="outline" size="sm" onClick={() => window.print()}><Printer className="mr-1.5 h-4 w-4" /> Print</Button><Button variant="outline" size="sm" onClick={() => window.print()}><Download className="mr-1.5 h-4 w-4" /> Export</Button></div></div>
    <Card><CardContent className="p-4"><div className="flex flex-wrap gap-2 border-b border-slate-100 pb-3">{Object.entries(reportGroups).map(([key, group]) => <button key={key} type="button" onClick={() => setReportGroup(key)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${reportGroup === key ? "bg-teal-700 text-white" : "text-slate-600 hover:bg-slate-50"}`}>{group.label}</button>)}</div><div className="mt-3 grid gap-2 md:grid-cols-3">{reportGroups[reportGroup].reports.map(([key, title, description]) => <button key={`${reportGroup}-${title}`} type="button" onClick={() => setReport(key)} className="rounded-lg border border-slate-200 p-3 text-left transition hover:border-teal-300 hover:bg-teal-50"><p className="text-sm font-semibold text-slate-800">{title}</p><p className="mt-1 text-xs text-slate-500">{description}</p></button>)}</div></CardContent></Card>
    <Card><CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-end"><label className="flex-1 text-xs font-semibold text-slate-600">Patient / UHID / mobile<input value={filters.query} onChange={(e) => setFilters({ ...filters, query: e.target.value })} placeholder="Search patient directory" className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal" /></label><label className="text-xs font-semibold text-slate-600">From<input type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} className="mt-1 h-9 rounded-lg border border-slate-300 px-3 text-sm font-normal" /></label><label className="text-xs font-semibold text-slate-600">To<input type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} className="mt-1 h-9 rounded-lg border border-slate-300 px-3 text-sm font-normal" /></label><select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })} className="h-9 rounded-lg border border-slate-300 px-3 text-sm"><option value="ALL">All statuses</option><option value="WAITING">Waiting</option><option value="COMPLETED">Completed</option><option value="CANCELLED">Cancelled</option></select><Button size="sm" onClick={generateReport}><Search className="mr-1.5 h-4 w-4" /> Generate report</Button></CardContent></Card>
    {report === "patients" ? <PatientReport patients={patients} loading={loading} /> : <><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[["Visits", counts.total, Users], ["Waiting", counts.waiting, ClipboardList], ["Completed", counts.completed, FileBarChart], ["Cancelled", counts.cancelled, ClipboardList]].map(([label, value, Icon]) => <Card key={label}><CardContent className="flex items-center gap-3 p-4"><div className="rounded-xl bg-teal-50 p-3 text-teal-700"><Icon className="h-5 w-5" /></div><div><p className="text-2xl font-bold">{value}</p><p className="text-xs text-slate-500">{label}</p></div></CardContent></Card>)}</div><Card><CardContent className="p-5"><div className="flex items-center justify-between"><h2 className="font-bold">Live OPD activity</h2><Badge variant="outline">{loading ? "Loading" : "Live"}</Badge></div><div className="mt-4 space-y-2">{filteredAppointments.slice(0, 50).map((item) => <div key={item.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-3 text-sm"><div><p className="font-semibold">{item.patientName || "Patient"}</p><p className="text-xs text-slate-500">{item.patientUhid} · {item.doctorName || "Unassigned"} · {item.time || "—"}</p></div><Badge variant={item.status === "COMPLETED" ? "success" : item.status === "WAITING" ? "warning" : "default"}>{item.status}</Badge></div>)}{!loading && !filteredAppointments.length && <p className="py-8 text-center text-sm text-slate-400">No OPD activity found for the selected filters.</p>}</div></CardContent></Card></>}
  </div>;
}

function PatientReport({ patients, loading }) {
  return <Card><CardContent className="p-0"><div className="flex items-center justify-between border-b border-slate-100 p-4"><div><h2 className="font-bold text-slate-900">OPD patient directory report</h2><p className="text-xs text-slate-500">Registered patient identity, contact and emergency details.</p></div><Badge variant="outline">{loading ? "Loading" : `${patients.length} patients`}</Badge></div><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">UHID</th><th className="px-4 py-3">Patient</th><th className="px-4 py-3">Gender / Age</th><th className="px-4 py-3">Contact</th><th className="px-4 py-3">Emergency contact</th><th className="px-4 py-3">Actions</th></tr></thead><tbody>{patients.map((patient) => <tr key={patient.id} className="border-t border-slate-100"><td className="px-4 py-3 font-mono text-xs font-bold text-teal-800">{patient.uhid}</td><td className="px-4 py-3"><p className="font-semibold">{patient.firstName} {patient.lastName}</p><p className="text-xs text-slate-500">{patient.city || "—"}</p></td><td className="px-4 py-3 text-xs">{patient.gender || "—"}</td><td className="px-4 py-3 text-xs">{patient.phone || "—"}</td><td className="px-4 py-3 text-xs">{patient.emergencyContactName || "—"}</td><td className="px-4 py-3"><div className="flex gap-2"><Link href={`/patients/${patient.id}`} className="text-xs font-semibold text-teal-700 hover:underline">View EHR</Link><Link href={`/patients/${patient.id}?edit=1`} className="text-xs font-semibold text-slate-600 hover:underline">Edit</Link></div></td></tr>)}{!loading && !patients.length && <tr><td colSpan="6" className="px-4 py-10 text-center text-sm text-slate-400">No patients found for the selected search.</td></tr>}</tbody></table></div></CardContent></Card>;
}
