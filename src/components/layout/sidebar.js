"use client";
import React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  BedDouble,
  Layers,
  FileText,
  Bell,
  Stethoscope,
  ClipboardList,
  Pill,
  CreditCard,
  FlaskConical,
  Calendar,
  HeartPulse,
  Scan,
  Boxes,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";

export function Sidebar({ user }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const role = user?.roleSlug || "hospital_admin";
  const [collapsed, setCollapsed] = React.useState(false);
  const [openMenus, setOpenMenus] = React.useState({
    Masters: pathname.startsWith("/opd/masters"),
    OPD: pathname.startsWith("/opd/masters"),
    IPD:
      pathname.startsWith("/ipd") || pathname.startsWith("/admin/wards-beds"),
    Reports: pathname.startsWith("/opd/reports"),
  });

  React.useEffect(() => {
    setCollapsed(
      window.localStorage.getItem("jigyasa.sidebar.collapsed") === "true",
    );
    const handleToggle = () =>
      setCollapsed((value) => {
        const next = !value;
        window.localStorage.setItem("jigyasa.sidebar.collapsed", String(next));
        return next;
      });
    window.addEventListener("jigyasa:toggle-sidebar", handleToggle);
    return () =>
      window.removeEventListener("jigyasa:toggle-sidebar", handleToggle);
  }, []);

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
            {
              label: "Appointments & Queue",
              href: "/appointments",
              icon: Calendar,
            },
            { label: "OPD Consultations", href: "/opd", icon: Stethoscope },
            {
              label: "Masters",
              href: "/opd/masters",
              icon: Layers,
              children: [
                {
                  label: "OPD",
                  href: "/opd/masters",
                  children: [
                    { label: "Master overview", href: "/opd/masters" },
                    {
                      label: "Departments",
                      href: "/opd/masters?tab=departments",
                    },
                    { label: "Doctors", href: "/opd/masters?tab=doctors" },
                    { label: "Services", href: "/opd/masters?tab=services" },
                    {
                      label: "Tariffs & billing",
                      href: "/opd/masters?tab=tariffs",
                    },
                    {
                      label: "Patient & visit rules",
                      href: "/opd/masters?tab=rules",
                    },
                  ],
                },
                {
                  label: "IPD",
                  href: "/ipd?view=masters",
                  children: [
                    { label: "IPD master overview", href: "/ipd?view=masters" },
                    {
                      label: "Locations & wards",
                      href: "/admin/wards-beds?master=locations",
                    },
                    {
                      label: "Beds & bed types",
                      href: "/admin/wards-beds?master=beds",
                    },
                    {
                      label: "IPD tariffs",
                      href: "/ipd?view=masters&master=tariffs",
                    },
                    {
                      label: "Packages",
                      href: "/ipd?view=masters&master=packages",
                    },
                    {
                      label: "IPD services & auto-posting",
                      href: "/ipd?view=masters&master=services",
                    },
                    {
                      label: "IPD billing desk",
                      href: "/ipd?view=billing",
                    },
                  ],
                },
              ],
            },
            {
              label: "Reports",
              href: "/opd/reports",
              icon: FileText,
              children: [
                {
                  label: "OPD clinical reports",
                  href: "/opd/reports?group=clinical&report=activity",
                },
                {
                  label: "Financial & collection",
                  href: "/opd/reports?group=financial&report=collection",
                },
                {
                  label: "Doctor & master reports",
                  href: "/opd/reports?group=doctor&report=doctorCount",
                },
                {
                  label: "Registration & audit",
                  href: "/opd/reports?group=governance&report=patientRegister",
                },
              ],
            },
            {
              label: "Inpatient Care (IPD)",
              href: "/ipd",
              icon: BedDouble,
              children: [
                { label: "IPD dashboard", href: "/ipd" },
                { label: "Admissions & census", href: "/ipd?view=admissions" },
                { label: "Ward & bed board", href: "/admin/wards-beds" },
                { label: "Transfers", href: "/ipd?view=transfers" },
                { label: "Nursing & eMAR", href: "/ipd?view=clinical" },
                { label: "Discharge desk", href: "/ipd?view=discharge" },
                { label: "IPD reports", href: "/ipd?view=reports" },
              ],
            },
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
      ];
    }

    // 2. Doctor (Consultant, Resident, Emergency)
    if (
      role === "doctor" ||
      role === "resident_doctor" ||
      role === "emergency_doctor"
    ) {
      return [
        {
          category: "Clinical Workspace",
          items: [
            {
              label: "Doctor Dashboard",
              href: "/dashboard",
              icon: LayoutDashboard,
            },
            {
              label: "OPD Consultation Queue",
              href: "/opd",
              icon: Stethoscope,
            },
            {
              label: "OPD Masters",
              href: "/opd/masters",
              icon: Layers,
              children: [
                { label: "Master overview", href: "/opd/masters" },
                { label: "Departments & doctors", href: "/admin/departments" },
                {
                  label: "Services & tariffs",
                  href: "/admin/services-tariffs",
                },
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
          category: "Alerts",
          items: [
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
            {
              label: "Nursing Dashboard",
              href: "/dashboard",
              icon: LayoutDashboard,
            },
            { label: "Inpatient Wards & eMAR", href: "/ipd", icon: BedDouble },
            {
              label: "Vitals & Care Worklist",
              href: "/vitals",
              icon: HeartPulse,
            },
            { label: "Patient Directory", href: "/patients", icon: Users },
            { label: "Staff & Doctor Directory", href: "/staff", icon: Users },
            { label: "Lab Requisitions", href: "/lab", icon: FlaskConical },
            { label: "Pharmacy Supply", href: "/pharmacy", icon: Pill },
            {
              label: "Notifications & Tasks",
              href: "/notifications",
              icon: Bell,
            },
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
            {
              label: "Reception Dashboard",
              href: "/dashboard",
              icon: LayoutDashboard,
            },
            { label: "Patient Directory", href: "/patients", icon: Users },
            { label: "Staff & Doctor Directory", href: "/staff", icon: Users },
            {
              label: "Appointments & Tokens",
              href: "/appointments",
              icon: Calendar,
            },
            { label: "OPD Workbench", href: "/opd", icon: Stethoscope },
            {
              label: "OPD Masters",
              href: "/opd/masters",
              icon: Layers,
              children: [
                { label: "Master overview", href: "/opd/masters" },
                { label: "Departments & doctors", href: "/admin/departments" },
                {
                  label: "Services & tariffs",
                  href: "/admin/services-tariffs",
                },
              ],
            },
            {
              label: "Bed Availability",
              href: "/admin/wards-beds",
              icon: BedDouble,
            },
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
            {
              label: "Diagnostic Services",
              href: "/admin/services-tariffs",
              icon: Layers,
            },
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
            {
              label: "Medicines & Tariffs",
              href: "/admin/services-tariffs",
              icon: Layers,
            },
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
            {
              label: "Billing Counter",
              href: "/dashboard",
              icon: LayoutDashboard,
            },
            { label: "Patient Directory", href: "/patients", icon: Users },
            {
              label: "Services & Tariffs",
              href: "/admin/services-tariffs",
              icon: Layers,
            },
            {
              label: "Financial Notifications",
              href: "/notifications",
              icon: Bell,
            },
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
  const isCurrentLink = (href, nested = false) => {
    if (nested) return false;
    const [targetPath, query = ""] = href.split("?");
    if (pathname !== targetPath) return false;
    const targetParams = new URLSearchParams(query);
    if (!targetParams.size) return !searchParams.toString();
    return Array.from(targetParams.entries()).every(
      ([key, value]) => searchParams.get(key) === value,
    );
  };

  return (
    <aside
      className={cn(
        "dashboard-shell-sidebar smartcare-sidebar flex flex-col shrink-0 select-none transition-[width] duration-200 text-slate-700",
        collapsed ? "w-[4.5rem] sidebar-collapsed" : "w-60",
      )}
    >
      {/* Brand Header */}
      <div
        className={cn(
          "h-16 flex items-center gap-3 border-b border-slate-100",
          collapsed ? "justify-center px-2" : "px-4",
        )}
      >
        <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center text-[#08a4b1] font-black text-lg tracking-wider shadow-md">
          ✚
        </div>
        <div className="flex flex-col sidebar-brand-copy">
          <span className="sidebar-brand-copy font-bold text-sm tracking-wide text-white leading-tight">
            HMS
          </span>
          <span className="sidebar-brand-copy text-[10px] text-teal-400 font-medium tracking-wider uppercase">
            SmartCare
          </span>
        </div>
      </div>

      {/* Navigation Groups */}
      <nav
        className={cn(
          "flex-1 overflow-y-auto py-4 space-y-4",
          collapsed ? "px-2" : "px-3",
        )}
      >
        {navGroups.map((group, idx) => (
          <div key={idx} className="space-y-1">
            <h4 className="sidebar-category px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
              {group.category}
            </h4>
            <div className="space-y-0.5 pt-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const hasChildren = item.children?.length > 0;
                const isActive = isCurrentLink(item.href, hasChildren);
                const isExpanded = Boolean(openMenus[item.label]) || isActive;
                return (
                  <div key={item.href}>
                    <div className="flex items-center">
                      <Link
                        href={item.href}
                        data-active={isActive ? "true" : "false"}
                        className={cn(
                          "flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-xl transition-all group",
                          isActive
                            ? "text-teal-800 font-semibold"
                            : "text-slate-600 hover:text-slate-900",
                        )}
                      >
                        <Icon
                          className={cn(
                            "w-4 h-4 shrink-0 transition-colors",
                            isActive
                              ? "text-teal-700"
                              : "text-slate-400 group-hover:text-slate-700",
                          )}
                        />
                        <span className="sidebar-label truncate">
                          {item.label}
                        </span>
                      </Link>
                      {hasChildren && (
                        <button
                          type="button"
                          aria-label={`${isExpanded ? "Collapse" : "Expand"} ${item.label}`}
                          onClick={() =>
                            setOpenMenus((current) => ({
                              ...current,
                              [item.label]: !isExpanded,
                            }))
                          }
                          className="mr-1 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          <ChevronDown
                            className={cn(
                              "h-3.5 w-3.5 transition-transform",
                              isExpanded && "rotate-180",
                            )}
                          />
                        </button>
                      )}
                    </div>
                    {hasChildren && isExpanded && (
                      <div className="ml-5 border-l border-slate-200 pl-3 py-1 space-y-0.5">
                        {item.children.map((child) => {
                          const hasGrandchildren = child.children?.length > 0;
                          const childActive = isCurrentLink(
                            child.href,
                            hasGrandchildren,
                          );
                          const childExpanded =
                            Boolean(openMenus[child.label]) || childActive;
                          return (
                            <div
                              key={`${item.label}-${child.href}-${child.label}`}
                            >
                              <div className="flex items-center gap-1">
                                <Link
                                  href={child.href}
                                  className={cn(
                                    "block min-w-0 flex-1 rounded-lg px-3 py-2 text-xs transition-colors",
                                    childActive
                                      ? "bg-teal-50 font-semibold text-teal-800"
                                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-900",
                                  )}
                                >
                                  {child.label}
                                </Link>
                                {hasGrandchildren && (
                                  <button
                                    type="button"
                                    aria-label={`${childExpanded ? "Collapse" : "Expand"} ${child.label}`}
                                    onClick={() =>
                                      setOpenMenus((current) => ({
                                        ...current,
                                        [child.label]: !childExpanded,
                                      }))
                                    }
                                    className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
                                  >
                                    <ChevronDown
                                      className={cn(
                                        "h-3 w-3 transition-transform",
                                        childExpanded && "rotate-180",
                                      )}
                                    />
                                  </button>
                                )}
                              </div>
                              {hasGrandchildren && childExpanded && (
                                <div className="ml-3 border-l border-slate-200 pl-2 py-1 space-y-0.5">
                                  {child.children.map((grandchild) => (
                                    <Link
                                      key={`${child.label}-${grandchild.href}-${grandchild.label}`}
                                      href={grandchild.href}
                                      className={cn(
                                        "block rounded-lg px-2 py-1.5 text-[11px] transition-colors",
                                        isCurrentLink(grandchild.href)
                                          ? "bg-teal-50 font-semibold text-teal-800"
                                          : "text-slate-500 hover:bg-slate-50 hover:text-slate-900",
                                      )}
                                    >
                                      {grandchild.label}
                                    </Link>
                                  ))}
                                </div>
                              )}
                            </div>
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
          <span className="sidebar-status-copy truncate font-mono text-[11px]">
            System Online · PostgreSQL
          </span>
        </div>
      </div>

      <nav className="mobile-nav fixed bottom-0 left-0 right-0 z-40 grid grid-cols-4 border-t border-slate-200 bg-white/95 p-1.5 shadow-[0_-8px_24px_rgba(15,23,42,0.12)] backdrop-blur sm:hidden">
        {mobileItems.map((item) => {
          const Icon = item.icon;
          const isActive = isCurrentLink(item.href, item.children?.length > 0);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              className={cn(
                "flex min-w-0 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[10px] font-semibold",
                isActive ? "bg-teal-50 text-teal-800" : "text-slate-500",
              )}
            >
              <Icon className="h-4 w-4" />
              <span className="max-w-full truncate">
                {item.label.split(" ")[0]}
              </span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
