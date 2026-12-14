"use client";
import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  Users,
  Settings,
  BedDouble,
  Activity,
  Layers,
  FileText,
  ShieldAlert,
  Bell,
  Stethoscope,
  ClipboardList,
  Pill,
  CreditCard,
  FlaskConical,
  Hash,
  Calendar,
  HeartPulse,
  Scan,
  Boxes,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";

export function Sidebar({ user }) {
  const pathname = usePathname();
  const role = user?.roleSlug || "hospital_admin";
  const [openMenus, setOpenMenus] = React.useState({
    "OPD Masters": pathname.startsWith("/opd/masters"),
    Reports: pathname.startsWith("/opd/reports"),
  });

  const getNavItems = () => {
    // 1. Super Admin & Hospital Admin
    if (role === "super_admin" || role === "hospital_admin") {
      return [
        {
          category: "Overview",
          items: [
            { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
          ],
        },
        {
          category: "Patient & Clinical Operations",
          items: [
            { label: "Patient Directory", href: "/patients", icon: Users },
            { label: "Appointments & Queue", href: "/appointments", icon: Calendar },
            { label: "OPD Consultations", href: "/opd", icon: Stethoscope },
            {
              label: "OPD Masters",
              href: "/opd/masters",
              icon: Layers,
              children: [
                { label: "Master overview", href: "/opd/masters" },
                { label: "Departments & doctors", href: "/admin/departments" },
                { label: "Services & tariffs", href: "/admin/services-tariffs" },
                { label: "Patient & visit rules", href: "/opd/masters" },
              ],
            },
            {
              label: "Reports",
              href: "/opd/reports",
              icon: FileText,
              children: [
                { label: "OPD clinical reports", href: "/opd/reports?group=clinical&report=activity" },
                { label: "Financial & collection", href: "/opd/reports?group=financial&report=collection" },
                { label: "Doctor & master reports", href: "/opd/reports?group=doctor&report=doctorCount" },
                { label: "Registration & audit", href: "/opd/reports?group=governance&report=patientRegister" },
              ],
            },
            { label: "Inpatient Care (IPD)", href: "/ipd", icon: BedDouble },
            { label: "Vitals Worklist", href: "/vitals", icon: HeartPulse },
          ],
        },
        {
          category: "Diagnostics & Pharmacy",
          items: [
            { label: "Laboratory (LIMS)", href: "/lab", icon: FlaskConical },
            { label: "Radiology (RIS)", href: "/radiology", icon: Scan },
            { label: "Pharmacy Dispense", href: "/pharmacy", icon: Pill },
            { label: "Store & Inventory", href: "/inventory", icon: Boxes },
          ],
        },
        {
          category: "Hospital Administration",
          items: [
            { label: "Hospital Settings", href: "/admin/settings", icon: Settings },
            { label: "Departments & Units", href: "/admin/departments", icon: Building2 },
            { label: "Wards & Bed Board", href: "/admin/wards-beds", icon: BedDouble },
            { label: "Operating Theatres", href: "/admin/operating-rooms", icon: Activity },
            { label: "Services & Tariffs", href: "/admin/services-tariffs", icon: Layers },
            { label: "Numbering Rules", href: "/admin/numbering", icon: Hash },
          ],
        },
        {
          category: "Workforce & Governance",
          items: [
            { label: "Staff & Credentials", href: "/staff", icon: Users },
            { label: "Security & Audit Logs", href: "/security/audit-logs", icon: FileText },
            { label: "Break-Glass Protocol", href: "/security/break-glass", icon: ShieldAlert },
          ],
        },
        {
          category: "Communications",
          items: [
            { label: "Notification Center", href: "/notifications", icon: Bell },
          ],
        },
      ];
    }

    // 2. Doctor (Consultant, Resident, Emergency)
    if (role === "doctor" || role === "resident_doctor" || role === "emergency_doctor") {
      return [
        {
          category: "Clinical Workspace",
          items: [
            { label: "Doctor Dashboard", href: "/dashboard", icon: LayoutDashboard },
            { label: "OPD Consultation Queue", href: "/opd", icon: Stethoscope },
            {
              label: "OPD Masters",
              href: "/opd/masters",
              icon: Layers,
              children: [
                { label: "Master overview", href: "/opd/masters" },
                { label: "Departments & doctors", href: "/admin/departments" },
                { label: "Services & tariffs", href: "/admin/services-tariffs" },
              ],
            },
            { label: "Inpatient Ward Rounds", href: "/ipd", icon: BedDouble },
            { label: "Patient Records", href: "/patients", icon: Users },
            { label: "Staff Directory", href: "/staff", icon: Users },
          ],
        },
        {
          category: "Diagnostic Results",
          items: [
            { label: "Lab Reports", href: "/lab", icon: FlaskConical },
            { label: "Radiology Imaging", href: "/radiology", icon: Scan },
            { label: "Pharmacy Formulary", href: "/pharmacy", icon: Pill },
          ],
        },
        {
          category: "Emergency & Safety",
          items: [
            { label: "Break-Glass Access", href: "/security/break-glass", icon: ShieldAlert },
            { label: "Clinical Alerts", href: "/notifications", icon: Bell },
          ],
        },
      ];
    }

    // 3. Nurse
    if (role === "nurse") {
      return [
        {
          category: "Nursing Operations",
          items: [
            { label: "Nursing Dashboard", href: "/dashboard", icon: LayoutDashboard },
            { label: "Inpatient Wards & eMAR", href: "/ipd", icon: BedDouble },
            { label: "Vitals & Care Worklist", href: "/vitals", icon: HeartPulse },
            { label: "Patient Directory", href: "/patients", icon: Users },
            { label: "Staff & Doctor Directory", href: "/staff", icon: Users },
            { label: "Lab Requisitions", href: "/lab", icon: FlaskConical },
            { label: "Pharmacy Supply", href: "/pharmacy", icon: Pill },
            { label: "Notifications & Tasks", href: "/notifications", icon: Bell },
          ],
        },
        {
          category: "Emergency",
          items: [
            { label: "Break-Glass Override", href: "/security/break-glass", icon: ShieldAlert },
          ],
        },
      ];
    }

    // 4. Receptionist
    if (role === "receptionist") {
      return [
        {
          category: "Front Desk & Queue",
          items: [
            { label: "Reception Dashboard", href: "/dashboard", icon: LayoutDashboard },
            { label: "Patient Directory", href: "/patients", icon: Users },
            { label: "Staff & Doctor Directory", href: "/staff", icon: Users },
            { label: "Appointments & Tokens", href: "/appointments", icon: Calendar },
            { label: "OPD Workbench", href: "/opd", icon: Stethoscope },
            {
              label: "OPD Masters",
              href: "/opd/masters",
              icon: Layers,
              children: [
                { label: "Master overview", href: "/opd/masters" },
                { label: "Departments & doctors", href: "/admin/departments" },
                { label: "Services & tariffs", href: "/admin/services-tariffs" },
              ],
            },
            { label: "Bed Availability", href: "/admin/wards-beds", icon: BedDouble },
            { label: "Notifications", href: "/notifications", icon: Bell },
          ],
        },
      ];
    }

    // 5. Lab Technician / Pathologist
    if (role === "lab_tech" || role === "pathologist") {
      return [
        {
          category: "Diagnostics / LIMS",
          items: [
            { label: "Lab Workstation", href: "/lab", icon: FlaskConical },
            { label: "Patient Directory", href: "/patients", icon: Users },
            { label: "Diagnostic Services", href: "/admin/services-tariffs", icon: Layers },
            { label: "Critical Alerts", href: "/notifications", icon: Bell },
          ],
        },
      ];
    }

    // 6. Pharmacist
    if (role === "pharmacist") {
      return [
        {
          category: "Pharmacy Dispensing",
          items: [
            { label: "Dispensing Desk", href: "/pharmacy", icon: Pill },
            { label: "Inventory & Stock", href: "/inventory", icon: Boxes },
            { label: "Patient Records", href: "/patients", icon: Users },
            { label: "Medicines & Tariffs", href: "/admin/services-tariffs", icon: Layers },
            { label: "Stock Alerts", href: "/notifications", icon: Bell },
          ],
        },
      ];
    }

    // 7. Cashier / Billing Executive
    if (role === "cashier") {
      return [
        {
          category: "Patient Billing",
          items: [
            { label: "Billing Counter", href: "/dashboard", icon: LayoutDashboard },
            { label: "Patient Directory", href: "/patients", icon: Users },
            { label: "Services & Tariffs", href: "/admin/services-tariffs", icon: Layers },
            { label: "Financial Notifications", href: "/notifications", icon: Bell },
          ],
        },
      ];
    }

    return [
      {
        category: "Menu",
        items: [
          { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
          { label: "Notifications", href: "/notifications", icon: Bell },
        ],
      },
    ];
  };

  const navGroups = getNavItems();
  const mobileItems = navGroups.flatMap((group) => group.items).slice(0, 4);

  return (
    <aside className="dashboard-shell-sidebar smartcare-sidebar w-64 text-white flex flex-col shrink-0 select-none transition-[width] duration-200">
      {/* Brand Header */}
      <div className="h-[4.5rem] flex items-center px-5 gap-3">
        <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center text-[#08a4b1] font-black text-lg tracking-wider shadow-md">
          ✚
        </div>
        <div className="flex flex-col">
          <span className="sidebar-brand-copy font-bold text-sm tracking-wide text-white leading-tight">
            HMS
          </span>
          <span className="sidebar-brand-copy text-[10px] text-teal-400 font-medium tracking-wider uppercase">
            SmartCare
          </span>
        </div>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-4">
        {navGroups.map((group, idx) => (
          <div key={idx} className="space-y-1">
            <h4 className="sidebar-category px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white/55">
              {group.category}
            </h4>
            <div className="space-y-0.5 pt-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const hasChildren = item.children?.length > 0;
                const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
                const isExpanded = Boolean(openMenus[item.label]) || isActive;
                return (
                  <div key={item.href}>
                    <div className="flex items-center">
                      <Link
                        href={item.href}
                        data-active={isActive ? "true" : "false"}
                        className={cn(
                          "flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-xl transition-all group",
                          isActive ? "text-white shadow-xs font-semibold" : "text-white/80 hover:text-white"
                        )}
                      >
                        <Icon className={cn("w-4 h-4 shrink-0 transition-colors", isActive ? "text-white" : "text-white/75 group-hover:text-white")} />
                        <span className="sidebar-label truncate">{item.label}</span>
                      </Link>
                      {hasChildren && (
                        <button
                          type="button"
                          aria-label={`${isExpanded ? "Collapse" : "Expand"} ${item.label}`}
                          onClick={() => setOpenMenus((current) => ({ ...current, [item.label]: !isExpanded }))}
                          className="mr-1 rounded-md p-1 text-white/70 hover:bg-white/10 hover:text-white"
                        >
                          <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", isExpanded && "rotate-180")} />
                        </button>
                      )}
                    </div>
                    {hasChildren && isExpanded && (
                      <div className="ml-5 border-l border-white/20 pl-3 py-1 space-y-0.5">
                        {item.children.map((child) => {
                          const childActive = pathname === child.href;
                          return (
                            <Link
                              key={`${item.label}-${child.href}-${child.label}`}
                              href={child.href}
                              className={cn(
                                "block rounded-lg px-3 py-2 text-xs transition-colors",
                                childActive ? "bg-white/15 font-semibold text-white" : "text-white/65 hover:bg-white/10 hover:text-white"
                              )}
                            >
                              {child.label}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Facility Status */}
      <div className="p-3 border-t border-white/15">
        <div className="flex items-center gap-2 px-2 py-1.5 rounded-md bg-white/10 text-xs text-white/80">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="sidebar-status-copy truncate font-mono text-[11px]">System Online · PostgreSQL</span>
        </div>
      </div>

      <nav className="mobile-nav fixed bottom-0 left-0 right-0 z-40 grid grid-cols-4 border-t border-slate-200 bg-white/95 p-1.5 shadow-[0_-8px_24px_rgba(15,23,42,0.12)] backdrop-blur sm:hidden">
        {mobileItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              className={cn(
                "flex min-w-0 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[10px] font-semibold",
                isActive ? "bg-teal-50 text-teal-800" : "text-slate-500"
              )}
            >
              <Icon className="h-4 w-4" />
              <span className="max-w-full truncate">{item.label.split(" ")[0]}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
