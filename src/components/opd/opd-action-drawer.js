"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, FileText, IndianRupee, Pill, Printer, ShieldCheck, Syringe, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const actions = [
  ["FOLLOW_UP", "Follow-up", Calendar],
  ["BILLING", "Billing / Receipt", IndianRupee],
  ["VACCINATION", "Vaccination", Syringe],
  ["CERTIFICATE", "Certificate", ShieldCheck],
  ["DOCUMENT", "Document", FileText],
  ["SERVICE_ADVICE", "Service Advice", Pill],
];

export function OpdActionDrawer({ patient, encounter }) {
  const [active, setActive] = useState(null);
  const [activities, setActivities] = useState([]);
  const [form, setForm] = useState({ title: "", date: "", amount: "", paymentMode: "CASH", billingAction: "RECEIPT", payerPlan: "GENERAL", notes: "" });
  const [saving, setSaving] = useState(false);

  const loadActivities = async () => {
    const res = await fetch(`/api/opd/activities?encounterId=${encounter.id}`);
    const data = await res.json();
    setActivities(data.activities || []);
  };

  useEffect(() => { loadActivities(); }, [encounter.id]);

  const open = (type) => {
    setActive(type);
    setForm({
      title: type === "BILLING" ? "OPD Consultation Receipt" : "",
      date: type === "FOLLOW_UP" ? "" : new Date().toISOString().slice(0, 10),
      amount: "",
      paymentMode: "CASH", billingAction: "RECEIPT", payerPlan: "GENERAL",
      notes: "",
    });
  };

  const save = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/opd/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: patient.id,
          encounterId: encounter.id,
          activityType: active,
          title: form.title,
          details: { date: form.date, amount: form.amount, paymentMode: form.paymentMode, billingAction: form.billingAction, payerPlan: form.payerPlan, notes: form.notes },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to save OPD activity");
      await loadActivities();
      setActive(null);
    } catch (err) { alert(err.message); } finally { setSaving(false); }
  };

  const labels = {
    FOLLOW_UP: "Follow-up Visit",
    BILLING: "OPD Billing / Receipt",
    VACCINATION: "Vaccination Chart Entry",
    CERTIFICATE: "Certificate Creation",
    DOCUMENT: "Patient Document",
    SERVICE_ADVICE: "Service Advice / Cross Reference",
  };

  return (
    <>
      <div className="smartcare-surface p-3">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div>
            <h3 className="text-xs font-bold text-slate-900">OPD Actions</h3>
            <p className="text-[10px] text-slate-500">All visit-related work stays on this encounter.</p>
          </div>
          <button type="button" onClick={() => window.print()} className="text-[11px] text-teal-700 font-semibold inline-flex items-center gap-1">
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {actions.map(([type, label, Icon]) => (
            <button key={type} type="button" onClick={() => open(type)} className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 bg-white text-left text-[11px] font-semibold text-slate-700 hover:border-teal-300 hover:bg-teal-50 transition-colors">
              <Icon className="w-3.5 h-3.5 text-teal-700" /> {label}
            </button>
          ))}
        </div>
        <div className="mt-3 pt-2 border-t border-slate-100 flex gap-2 text-[11px]">
          <Link href={`/patients/${patient.id}`} className="text-teal-700 font-semibold hover:underline">Patient 360</Link>
          <Link href={`/ipd?patientUhid=${encodeURIComponent(patient.uhid)}&sourceOpdNumber=${encodeURIComponent(encounter.encounterNumber)}`} className="text-indigo-700 font-semibold hover:underline">Admit to IPD</Link>
        </div>
        {activities.length > 0 && <div className="mt-3 space-y-1.5">
          {activities.slice(0, 4).map((item) => <div key={item.id} className="flex justify-between gap-2 text-[10px] text-slate-600"><span className="font-semibold">{item.title}</span><span>{item.details?.date || "Recorded"}</span></div>)}
        </div>}
      </div>

      {active && <div className="fixed inset-0 z-50 bg-slate-900/30 flex justify-end" onClick={() => setActive(null)}>
        <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="h-full w-full max-w-md bg-white shadow-2xl p-5 overflow-y-auto space-y-4">
          <div className="flex items-start justify-between border-b border-slate-100 pb-3">
            <div><h2 className="text-base font-bold text-slate-900">{labels[active]}</h2><p className="text-[11px] text-slate-500">{patient.uhid} · {encounter.encounterNumber}</p></div>
            <button type="button" onClick={() => setActive(null)}><X className="w-5 h-5 text-slate-400" /></button>
          </div>
          <label className="block text-xs font-semibold text-slate-700">Title / Reference<input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm" /></label>
          {active === "BILLING" && <div className="grid grid-cols-2 gap-3"><label className="text-xs font-semibold text-slate-700">Action<select value={form.billingAction} onChange={(e) => setForm({ ...form, billingAction: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 bg-white"><option value="RECEIPT">OPD Receipt</option><option value="ADVANCE">General Advance</option><option value="REFUND_CREDIT_NOTE">Refund / Credit Note</option><option value="REFUND_ADVANCE">Refund / General Advance</option><option value="CANCEL_RECEIPT">Cancel Receipt</option></select></label><label className="text-xs font-semibold text-slate-700">Amount<input type="number" min="0" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 p-2.5" /></label><label className="text-xs font-semibold text-slate-700">Payment Mode<select value={form.paymentMode} onChange={(e) => setForm({ ...form, paymentMode: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 bg-white"><option>CASH</option><option>UPI</option><option>CARD</option><option>NEFT</option><option>CREDIT</option></select></label><label className="text-xs font-semibold text-slate-700">Payer Plan<select value={form.payerPlan} onChange={(e) => setForm({ ...form, payerPlan: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 bg-white"><option>GENERAL</option><option>CGHS</option><option>ECHS</option><option>TPA</option></select></label></div>}
          {active !== "DOCUMENT" && <label className="block text-xs font-semibold text-slate-700">Date<input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 p-2.5" /></label>}
          <label className="block text-xs font-semibold text-slate-700">Notes<textarea rows={5} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 p-2.5" placeholder="Document the clinical or front-desk details..." /></label>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100"><Button type="button" variant="outline" onClick={() => setActive(null)}>Cancel</Button><Button type="submit" isLoading={saving}>Save Activity</Button></div>
        </form>
      </div>}
    </>
  );
}
