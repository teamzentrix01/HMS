import Link from "next/link";
import { Users, BedDouble, Flame, Stethoscope, Search, Phone } from "lucide-react";
import { db } from "@/db";
import { beds, departmentAssignments, encounters, departments, roles, users, patients } from "@/db/schema";
import { count, eq } from "drizzle-orm";
import { getCurrentSession } from "@/lib/auth/session";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function DashboardPage() {
  const session = await getCurrentSession();
  const [patientResult, opdResult, emergencyResult, bedsResult, occupiedResult, staffCountResult, staffWithRoles] = await Promise.all([
    db.select({ value: count() }).from(patients),
    db.select({ value: count() }).from(encounters).where(eq(encounters.encounterType, "OPD")),
    db.select({ value: count() }).from(encounters).where(eq(encounters.encounterType, "EMERGENCY")),
    db.select({ value: count() }).from(beds),
    db.select({ value: count() }).from(beds).where(eq(beds.status, "OCCUPIED")),
    db.select({ value: count() }).from(users),
    db.select({ id: users.id, firstName: users.firstName, lastName: users.lastName, specialization: users.specialization, designation: users.designation, phone: users.phone, roleName: roles.name, roleSlug: roles.slug, departmentName: departments.name }).from(users).leftJoin(roles, eq(users.roleId, roles.id)).leftJoin(departmentAssignments, eq(users.id, departmentAssignments.userId)).leftJoin(departments, eq(departmentAssignments.departmentId, departments.id)).limit(6),
  ]);
  const totalPatients = Number(patientResult[0]?.value || 0);
  const opdCount = Number(opdResult[0]?.value || 0);
  const emergencyCount = Number(emergencyResult[0]?.value || 0);
  const totalBeds = Number(bedsResult[0]?.value || 0);
  const occupiedBeds = Number(occupiedResult[0]?.value || 0);
  const occupancyRate = totalBeds ? Math.round((occupiedBeds / totalBeds) * 100) : 0;
  const staffCount = Number(staffCountResult[0]?.value || 0);
  const stats = [
    { title: "Registered Patients", value: totalPatients, subtext: "Active patient identities", icon: Users, color: "text-teal-700 bg-teal-50 border-teal-200" },
    { title: "OPD Queue", value: opdCount, subtext: "Outpatient encounters", icon: Stethoscope, color: "text-blue-700 bg-blue-50 border-blue-200" },
    { title: "Bed Occupancy", value: `${occupancyRate}%`, subtext: `${occupiedBeds} of ${totalBeds} beds occupied`, icon: BedDouble, color: "text-indigo-700 bg-indigo-50 border-indigo-200" },
    { title: "Emergency Cases", value: emergencyCount, subtext: "Emergency encounters", icon: Flame, color: "text-red-700 bg-red-50 border-red-200" },
  ];

  return <div className="space-y-6">
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-[11px] font-bold uppercase tracking-[0.18em] text-teal-700">Hospital overview</p><h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard</h1><p className="mt-1 text-sm text-slate-500">{session?.departmentName || "Jigyasa Super Speciality Hospital"}</p></div><span className="text-xs text-slate-500">{new Intl.DateTimeFormat("en-IN", { dateStyle: "long" }).format(new Date())}</span></div>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">{stats.map((stat) => { const Icon = stat.icon; return <Card key={stat.title} className="rounded-xl"><CardContent className="p-4"><div className="flex items-center justify-between"><span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{stat.title}</span><span className={`rounded-lg border p-1.5 ${stat.color}`}><Icon className="h-4 w-4" /></span></div><div className="mt-3 text-2xl font-bold text-slate-900">{stat.value}</div><div className="mt-0.5 text-[11px] text-slate-500">{stat.subtext}</div></CardContent></Card>; })}</div>
    <Card><CardContent className="p-5"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-bold text-slate-900">On-duty medical staff</h2><p className="text-xs text-slate-500">Quick access to the hospital workforce directory.</p></div><Link href="/staff" className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800"><Search className="h-3.5 w-3.5" /> Search all staff ({staffCount})</Link></div><div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{staffWithRoles.map((staff) => <div key={staff.id} className="flex items-start gap-3 rounded-lg border border-slate-200 p-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-700 text-xs font-bold text-white">{staff.firstName?.[0] || "S"}</div><div className="min-w-0"><div className="truncate text-xs font-bold text-slate-900">{staff.roleSlug?.includes("doctor") ? "Dr. " : ""}{staff.firstName} {staff.lastName}</div><div className="truncate text-[11px] font-medium text-teal-700">{staff.departmentName || "General Staff"}</div><div className="truncate text-[10px] text-slate-500">{staff.specialization || staff.designation || staff.roleName}</div>{staff.phone && <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-500"><Phone className="h-2.5 w-2.5" />{staff.phone}</div>}</div><Badge variant="outline" className="ml-auto shrink-0 text-[10px]">{staff.roleName || "Staff"}</Badge></div>)}</div></CardContent></Card>
  </div>;
}
