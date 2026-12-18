"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ClipboardList,
  FileBarChart,
  Users,
  ArrowLeft,
  Search,
  Printer,
  Download,
  X,
} from "lucide-react";

export default function OpdReportsPage() {
  const searchParams = useSearchParams();
  const [report, setReport] = useState(
    searchParams.get("report") || "activity",
  );
  const [reportGroup, setReportGroup] = useState(
    searchParams.get("group") || "clinical",
  );
  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [patientPagination, setPatientPagination] = useState({
    page: 1,
    pageSize: 25,
    total: 0,
  });
  const [hisReport, setHisReport] = useState({
    summary: { total_rows: 0, source_tables: 0 },
    rows: [],
  });
  const [loading, setLoading] = useState(true);
  const [reportApplied, setReportApplied] = useState(false);
  const [filters, setFilters] = useState({
    query: "",
    from: "",
    to: "",
    status: "ALL",
  });

  const generateReport = async (applyReport = false) => {
    setLoading(true);
    try {
      const [appointmentsResponse, patientsResponse] = await Promise.all([
        fetch(`/api/appointments?date=${filters.from}`),
        fetch(
          `/api/opd/activities?report=his-patients&page=${patientPagination.page}&pageSize=${patientPagination.pageSize}${filters.query ? `&q=${encodeURIComponent(filters.query)}` : ""}`,
        ),
      ]);
      const hisGroup =
        reportGroup === "financial"
          ? "billing"
          : reportGroup === "doctor"
            ? "orders"
            : reportGroup === "governance"
              ? "registration"
              : "clinical";
      const hisResponse = await fetch(
        `/api/opd/activities?report=his&group=${hisGroup}&from=${filters.from}&to=${filters.to}${filters.query ? `&q=${encodeURIComponent(filters.query)}` : ""}`,
      );
      const appointmentData = await appointmentsResponse.json();
      const patientData = await patientsResponse.json();
      const hisData = await hisResponse.json();
      setAppointments(appointmentData.appointments || []);
      setPatients(patientData.patients || []);
      setPatientPagination((current) => ({
        ...current,
        ...(patientData.pagination || {}),
      }));
      setHisReport(hisData);
      if (applyReport) setReportApplied(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    generateReport();
  }, [reportGroup, patientPagination.page, patientPagination.pageSize]);
  const filteredAppointments = useMemo(
    () =>
      appointments.filter(
        (item) => filters.status === "ALL" || item.status === filters.status,
      ),
    [appointments, filters.status],
  );
  const counts = {
    total: filteredAppointments.length,
    waiting: filteredAppointments.filter((a) => a.status === "WAITING").length,
    completed: filteredAppointments.filter((a) => a.status === "COMPLETED")
      .length,
    cancelled: filteredAppointments.filter((a) => a.status === "CANCELLED")
      .length,
  };
  const reportGroups = {
    clinical: {
      label: "OPD clinical",
      reports: [
        [
          "activity",
          "Daily OPD activity",
          "Live queue, visits and completion status",
        ],
        [
          "patients",
          "Patient directory",
          "UHID, demographics, contact and emergency details",
        ],
        [
          "appointments",
          "Appointments & queue",
          "Doctor-wise slots, tokens and visit status",
        ],
      ],
    },
    financial: {
      label: "Financial & collection",
      reports: [
        [
          "collection",
          "Collection summary",
          "Date-wise OPD receipts and payment modes",
        ],
        [
          "billStatus",
          "Bill status report",
          "Paid, due, cancelled and pending bills",
        ],
        [
          "discountRefund",
          "Discount & refund report",
          "Discount approvals, refunds and cancellations",
        ],
      ],
    },
    doctor: {
      label: "Doctor & master",
      reports: [
        [
          "doctorCount",
          "Doctor-wise OPD count",
          "Consultations and visits by consultant",
        ],
        [
          "departmentService",
          "Department-wise service",
          "Services ordered by department",
        ],
        [
          "serviceDetails",
          "Service details report",
          "Service usage, tariff and billing snapshot",
        ],
      ],
    },
    governance: {
      label: "Registration & audit",
      reports: [
        [
          "patientRegister",
          "Daily patient register",
          "New registrations and UHID generation",
        ],
        ["followup", "Follow-up report", "Due and completed follow-up visits"],
        [
          "userActivity",
          "User activity report",
          "Report generation and operational audit trail",
        ],
      ],
    },
  };

  useEffect(() => {
    const group = searchParams.get("group");
    if (group && reportGroups[group]) setReportGroup(group);
    if (searchParams.get("report"))
      setReport(
        searchParams.get("report") === "patientRegister"
          ? "patients"
          : searchParams.get("report"),
      );
  }, [searchParams]);

  const exportReport = async () => {
    const hisGroup =
      reportGroup === "financial"
        ? "billing"
        : reportGroup === "doctor"
          ? "orders"
          : reportGroup === "governance"
            ? "registration"
            : "clinical";
    const params = new URLSearchParams({
      report: "his",
      group: hisGroup,
      export: "1",
    });
    if (filters.from) params.set("from", filters.from);
    if (filters.to) params.set("to", filters.to);
    if (filters.query) params.set("q", filters.query);
    const response = await fetch(`/api/opd/activities?${params.toString()}`);
    const data = await response.json();
    const rows = data.rows || [];
    if (!rows.length) return;
    const values = rows.map((row) => ({
      ...row.payload,
      source_table: row.source_table,
      source_key: row.source_key,
      report_date: row.report_date,
    }));
    const keys = [...new Set(values.flatMap((row) => Object.keys(row)))];
    const csv = [
      keys,
      ...values.map((row) => keys.map((key) => JSON.stringify(row[key] ?? ""))),
    ]
      .map((row) => row.join(","))
      .join("\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    link.download = `opd-${reportGroup}-report.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href="/opd"
            className="inline-flex items-center gap-1 text-xs text-teal-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> OPD Workbench
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            OPD Reports
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Generate live OPD activity and patient directory reports from one
            workspace.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="mr-1.5 h-4 w-4" /> Print
          </Button>
          <Button variant="outline" size="sm" onClick={exportReport}>
            <Download className="mr-1.5 h-4 w-4" /> Export
          </Button>
        </div>
      </div>
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-end">
          <label className="flex-1 text-xs font-semibold text-slate-600">
            Patient / UHID / mobile
            <input
              value={filters.query}
              onChange={(e) => {
                setFilters({ ...filters, query: e.target.value });
                setReportApplied(false);
              }}
              placeholder="Search patient directory"
              className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
            />
          </label>
          <label className="text-xs font-semibold text-slate-600">
            From
            <input
              type="date"
              value={filters.from}
              onChange={(e) => {
                setFilters({ ...filters, from: e.target.value });
                setReportApplied(false);
              }}
              className="mt-1 h-9 rounded-lg border border-slate-300 px-3 text-sm font-normal"
            />
          </label>
          <label className="text-xs font-semibold text-slate-600">
            To
            <input
              type="date"
              value={filters.to}
              onChange={(e) => {
                setFilters({ ...filters, to: e.target.value });
                setReportApplied(false);
              }}
              className="mt-1 h-9 rounded-lg border border-slate-300 px-3 text-sm font-normal"
            />
          </label>
          <select
            value={filters.status}
            onChange={(e) => {
              setFilters({ ...filters, status: e.target.value });
              setReportApplied(false);
            }}
            className="h-9 rounded-lg border border-slate-300 px-3 text-sm"
          >
            <option value="ALL">All statuses</option>
            <option value="WAITING">Waiting</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
          <Button size="sm" onClick={() => generateReport(true)}>
            <Search className="mr-1.5 h-4 w-4" /> Generate report
          </Button>
        </CardContent>
      </Card>
      {report === "patients" ? (
        <PatientReport
          patients={patients}
          loading={loading}
          pagination={patientPagination}
          onPageChange={(page) =>
            setPatientPagination((current) => ({ ...current, page }))
          }
          onPageSizeChange={(pageSize) =>
            setPatientPagination((current) => ({
              ...current,
              page: 1,
              pageSize,
            }))
          }
        />
      ) : (
        <div className="flex flex-col gap-5">
          {reportApplied && (
            <div className="order-1 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["Records", hisReport.summary?.total_rows || 0, Users],
                [
                  "Record types",
                  hisReport.summary?.source_tables || 0,
                  ClipboardList,
                ],
                [
                  "First record",
                  formatReportDate(hisReport.summary?.first_date),
                  FileBarChart,
                ],
                [
                  "Latest record",
                  formatReportDate(hisReport.summary?.last_date),
                  ClipboardList,
                ],
              ].map(([label, value, Icon]) => (
                <Card key={label}>
                  <CardContent className="flex items-center gap-3 p-4">
                    <div className="rounded-xl bg-teal-50 p-3 text-teal-700">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">{value}</p>
                      <p className="text-xs text-slate-500">{label}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
          {reportApplied && (
            <div className="order-3">
              <HisReportSnapshot report={hisReport} loading={loading} />
            </div>
          )}
          <Card className="order-2">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-bold">Current OPD activity</h2>
                <Badge variant="outline">{loading ? "Loading" : "Live"}</Badge>
              </div>
              <div className="mt-4 space-y-2">
                {filteredAppointments.slice(0, 50).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-lg border border-slate-100 p-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold">
                        {item.patientName || "Patient"}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.patientUhid} · {item.doctorName || "Unassigned"} ·{" "}
                        {item.time || "—"}
                      </p>
                    </div>
                    <Badge
                      variant={
                        item.status === "COMPLETED"
                          ? "success"
                          : item.status === "WAITING"
                            ? "warning"
                            : "default"
                      }
                    >
                      {item.status}
                    </Badge>
                  </div>
                ))}
                {!loading && !filteredAppointments.length && (
                  <p className="py-8 text-center text-sm text-slate-400">
                    No OPD activity found for the selected filters.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function HisReportSnapshot({ report, loading }) {
  const rows = report?.rows || [];
  const [selectedRow, setSelectedRow] = useState(null);
  return (
    <>
      <Card>
        <CardContent className="p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
            <div>
              <h2 className="font-bold text-slate-900">OPD report records</h2>
              <p className="text-xs text-slate-500">
                Select View to see the complete, readable record context.
              </p>
            </div>
            <div className="flex gap-2">
              <Badge variant="outline">
                {loading
                  ? "Loading"
                  : `${report?.summary?.total_rows || 0} rows`}
              </Badge>
              <Badge variant="outline">
                {report?.summary?.source_tables || 0} record types
              </Badge>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Record type</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Record</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 30).map((row) => (
                  <tr key={row.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-800">
                      {formatRecordType(row.source_table)}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {row.report_date
                        ? new Date(row.report_date).toLocaleString("en-IN")
                        : "—"}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      Record {row.source_key?.split("-").pop()}
                    </td>
                    <td className="max-w-xl px-4 py-3 text-xs text-slate-600">
                      <div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedRow(row)}
                        >
                          View
                        </Button>
                        {JSON.stringify(row.payload).length > 320 ? "…" : ""}
                      </div>
                    </td>
                  </tr>
                ))}
                {!loading && !rows.length && (
                  <tr>
                    <td
                      colSpan="4"
                      className="px-4 py-8 text-center text-sm text-slate-400"
                    >
                      No historical report rows found for the selected filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
      {selectedRow && (
        <RecordDetailsModal
          row={selectedRow}
          onClose={() => setSelectedRow(null)}
        />
      )}
    </>
  );
}

function formatReportDate(value) {
  return value ? new Date(value).toLocaleDateString("en-IN") : "—";
}

function formatRecordType(sourceTable) {
  const labels = {
    h_ptmast: "Patient registration",
    h_ptopd: "OPD consultation",
    h_PtPrescription: "Prescription",
    h_PtPrescriptionData: "Clinical prescription details",
    h_trm: "OPD bill",
    h_trd: "Bill service detail",
    ph_Refund: "Refund",
    h_BillCancel: "Bill cancellation",
    cl_PtSerAdvice: "Service advice",
    cl_PtSerAdvicedet: "Service advice detail",
    h_PtAppointmentReg: "Appointment",
  };
  return labels[sourceTable] || "OPD record";
}

function RecordDetailsModal({ row, onClose }) {
  const entries = Object.entries(row.payload || {}).filter(([key, value]) => {
    if (value === null || value === "") return false;
    const name = key.toLowerCase();
    if (row.resolved?.patientName && name.includes("ptmastid")) return false;
    if (row.resolved?.doctorName && name.includes("consdocid")) return false;
    if (row.resolved?.serviceName && name.includes("sdtid")) return false;
    if (row.resolved?.departmentName && name.includes("deptid")) return false;
    if (
      row.resolved?.userName &&
      (name.includes("iusrid") || name.includes("iuserid"))
    )
      return false;
    return true;
  });
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="OPD record details"
      onClick={onClose}
    >
      <div
        className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-slate-100 p-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
              {formatRecordType(row.source_table)}
            </p>
            <h3 className="mt-1 text-xl font-bold text-slate-900">
              Record details
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {row.report_date
                ? new Date(row.report_date).toLocaleString("en-IN")
                : "Date not available"}{" "}
              {" · Reference: "}
              {row.source_key || "Not available"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            aria-label="Close details"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <ResolvedReferences resolved={row.resolved} />
        <div className="grid gap-3 p-5 sm:grid-cols-2">
          {entries.map(([key, value]) => (
            <div
              key={key}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
            >
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {humanFieldLabel(key)}
              </p>
              <p className="mt-1 break-words text-sm font-semibold text-slate-800">
                {formatFieldValue(key, value)}
              </p>
            </div>
          ))}
        </div>
        <div className="mx-5 mb-5 rounded-xl border border-teal-100 bg-teal-50 px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">
            What this means
          </p>
          <p className="mt-1 text-sm text-slate-700">{recordContext(row)}</p>
        </div>
      </div>
    </div>
  );
}

function humanFieldLabel(key) {
  const name = key.toLowerCase();
  const labels = {
    refund_no: "Refund number",
    refund_kid: "Refund record ID",
    refund_date: "Refund date",
    refund_amt: "Refund amount",
    refund_amount: "Refund amount",
    refund_paymode: "Payment mode",
    refund_status: "Refund status",
    trm_billno: "Bill number",
    trm_ptmastid: "Patient record ID",
    trm_pctid: "Patient category ID",
    trm_netamt: "Bill net amount",
    trm_disc: "Bill discount",
    trd_sdtid: "Service ID",
    trd_qty: "Quantity",
    trd_rate: "Service rate",
    trd_netamt: "Service net amount",
    ptopd_ptmastid: "Patient record ID",
    ptopd_consdocid: "Consultant ID",
    ptopd_opdno: "OPD number",
    ptopd_date: "Visit date",
  };
  if (labels[name]) return labels[name];
  if (name.includes("iusrid") || name.includes("iuserid"))
    return "Processed / created by user";
  if (name.includes("paymode")) return "Payment mode";
  if (name.includes("ptmastid") || name.includes("patientid"))
    return "Patient record ID";
  if (name.includes("billno")) return "Bill number";
  if (name.includes("date")) return "Date";
  if (name.includes("status")) return "Status";
  if (name.includes("amt") || name.includes("amount")) return "Amount";
  return key
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function ResolvedReferences({ resolved = {} }) {
  const items = [
    ["Patient", resolved.patientName, resolved.patientId],
    ["Consultant / doctor", resolved.doctorName, resolved.doctorId],
    ["Department", resolved.departmentName, resolved.departmentId],
    ["Service", resolved.serviceName, resolved.serviceId],
    [
      "Processed by",
      resolved.userName ||
        (resolved.userId ? "Staff name unavailable in source master" : null),
      resolved.userId,
    ],
  ].filter(([, name]) => name);
  if (!items.length) return null;
  return (
    <div className="grid gap-3 px-5 pt-5 sm:grid-cols-2">
      {items.map(([label, name, id]) => (
        <div
          key={label}
          className="rounded-xl border border-teal-100 bg-teal-50 px-3 py-2"
        >
          <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-700">
            {label}
          </p>
          <p className="mt-1 text-sm font-bold text-slate-800">{name}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">Source ID: {id}</p>
        </div>
      ))}
    </div>
  );
}

function formatFieldValue(key, value) {
  const name = key.toLowerCase();
  if (name.includes("date") || name.includes("time")) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
    }
  }
  if (name.includes("iusrid") || name.includes("iuserid"))
    return "Staff user ID " + value + " (name unavailable in source master)";
  if (name.includes("paymode")) return "Source payment code: " + value;
  if (name.includes("status"))
    return value === "A" ? "Active / approved (source code A)" : String(value);
  if (name.includes("amt") || name.includes("amount")) {
    const amount = Number(value);
    return Number.isFinite(amount)
      ? "₹" + amount.toLocaleString("en-IN")
      : String(value);
  }
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function recordContext(row) {
  const entries = Object.entries(row.payload || {});
  const patient = entries.find(([key]) => {
    const name = key.toLowerCase();
    return name.includes("ptmastid") || name.includes("patientid");
  });
  const user = entries.find(([key]) => {
    const name = key.toLowerCase();
    return name.includes("iusrid") || name.includes("iuserid");
  });
  const parts = [];
  if (patient)
    parts.push(
      "This record is linked to patient record ID " + patient[1] + ".",
    );
  if (user)
    parts.push(
      row.resolved?.userName
        ? "It was processed or created by " + row.resolved.userName + "."
        : "It was processed or created by staff user ID " +
            user[1] +
            "; the staff name is not available in the imported staff master.",
    );
  if (row.source_table === "ph_Refund")
    parts.push(
      "For a refund, the amount and payment code are shown above. The payment code is retained exactly as stored in the source record.",
    );
  return (
    parts.join(" ") || "The complete imported record fields are shown above."
  );
}

function RecordDetails({ payload }) {
  const entries = Object.entries(payload || {})
    .filter(([, value]) => value !== null && value !== "" && value !== 0)
    .slice(0, 8);
  return (
    <details className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
      <summary className="cursor-pointer font-semibold text-teal-800">
        View record details
      </summary>
      <div className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2">
        {entries.map(([key, value]) => (
          <div key={key} className="min-w-0">
            <span className="font-semibold text-slate-600">
              {key.replaceAll("_", " ")}:{" "}
            </span>
            <span className="break-words text-slate-700">{String(value)}</span>
          </div>
        ))}
      </div>
    </details>
  );
}

function PatientReport({
  patients,
  loading,
  pagination,
  onPageChange,
  onPageSizeChange,
}) {
  const [selectedPatient, setSelectedPatient] = useState(null);
  const totalPages = Math.max(
    1,
    Math.ceil((pagination?.total || 0) / (pagination?.pageSize || 25)),
  );
  return (
    <>
      <Card>
        <CardContent className="p-0">
          <div className="flex items-center justify-between border-b border-slate-100 p-4">
            <div>
              <h2 className="font-bold text-slate-900">
                OPD patient directory report
              </h2>
              <p className="text-xs text-slate-500">
                Registered patient identity, contact and emergency details.
              </p>
            </div>
            <Badge variant="outline">
              {loading ? "Loading" : `${pagination?.total || 0} patients`}
            </Badge>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">UHID</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Gender / Age</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Emergency contact</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {patients.map((patient) => (
                  <tr key={patient.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-teal-800">
                      {patient.uhid}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold">
                        {patient.firstName} {patient.lastName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {patient.city || "—"}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {patient.gender || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {patient.phone || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {patient.emergencyContactName || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedPatient(patient)}
                      >
                        View
                      </Button>
                    </td>
                  </tr>
                ))}
                {!loading && !patients.length && (
                  <tr>
                    <td
                      colSpan="6"
                      className="px-4 py-10 text-center text-sm text-slate-400"
                    >
                      No patients found for the selected search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 p-4 text-xs text-slate-600">
            <span>
              Page {pagination?.page || 1} of {totalPages} ·{" "}
              {pagination?.total || 0} total patients
            </span>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2">
                Rows
                <select
                  value={pagination?.pageSize || 25}
                  onChange={(event) =>
                    onPageSizeChange(Number(event.target.value))
                  }
                  className="h-8 rounded-md border border-slate-300 px-2"
                >
                  <option value="10">10</option>
                  <option value="25">25</option>
                  <option value="50">50</option>
                  <option value="100">100</option>
                </select>
              </label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={(pagination?.page || 1) <= 1}
                onClick={() => onPageChange((pagination?.page || 1) - 1)}
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={(pagination?.page || 1) >= totalPages}
                onClick={() => onPageChange((pagination?.page || 1) + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
      {selectedPatient && (
        <PatientDetailsModal
          patient={selectedPatient}
          onClose={() => setSelectedPatient(null)}
        />
      )}
    </>
  );
}

function PatientDetailsModal({ patient, onClose }) {
  const fields = Object.entries(patient.details || {}).filter(
    ([, value]) => value !== null && value !== "",
  );
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-slate-100 p-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
              Patient profile
            </p>
            <h3 className="mt-1 text-xl font-bold text-slate-900">
              {patient.firstName} {patient.lastName}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              UHID: {patient.uhid} · Source ID: {patient.legacyId}
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
        <div className="grid gap-3 p-5 sm:grid-cols-2">
          {fields.map(([key, value]) => (
            <div
              key={key}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
            >
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {patientFieldLabel(key)}
              </p>
              <p className="mt-1 break-words text-sm font-semibold text-slate-800">
                {formatPatientFieldValue(key, value)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function patientFieldLabel(key) {
  const normalized = key.toLowerCase().replace(/^ptmast_?/, "");
  const labels = {
    kid: "Patient record ID",
    ename: "Patient name",
    fname: "First name",
    lname: "Last name",
    sex: "Gender",
    dob: "Date of birth",
    date: "Registration date",
    idate: "Registration date",
    udate: "Last updated",
    blgrp: "Blood group",
    add1: "Address",
    add2: "Address line 2",
    city: "City",
    state: "State",
    pin: "PIN code",
    pincode: "PIN code",
    mobile: "Mobile number",
    mobno: "Mobile number",
    phone: "Phone number",
    email: "Email address",
    aged: "Age (days)",
    agem: "Age (months)",
    agey: "Age (years)",
    flag: "Record status",
    roflg: "Registration flag",
    mobile: "Mobile number",
    mobno: "Mobile number",
    regno: "UHID / registration number",
    pctid: "Patient category ID",
    iusrid: "Registered by user ID",
    uusrid: "Last updated by user ID",
    cityid: "City ID",
    stateid: "State ID",
    deptid: "Department ID",
    efname: "Father / guardian name",
    elname: "Father / guardian surname",
    ptitlid: "Patient title ID",
    ptitledfh: "Patient title ID",
    machineid: "Source terminal",
    refbydocid: "Referring doctor ID",
    reftodocid: "Referred-to doctor ID",
    cntrloctionid: "Registration centre ID",
    cntrlocationid: "Registration centre ID",
    status: "Record status",
  };
  if (labels[normalized]) return labels[normalized];
  return normalized
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatPatientFieldValue(key, value) {
  const normalized = key.toLowerCase();
  if (normalized === "ptmast_sex" || normalized.endsWith("_sex")) {
    return (
      { M: "Male", F: "Female", O: "Other" }[String(value)] || String(value)
    );
  }
  if (normalized === "status" || normalized.endsWith("_status")) {
    return (
      { A: "Active", D: "Inactive", I: "Inactive" }[String(value)] ||
      String(value)
    );
  }
  if (
    normalized.includes("dob") ||
    normalized.includes("date") ||
    normalized.includes("idate") ||
    normalized.includes("udate") ||
    normalized.includes("time")
  ) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) {
      const hasTime =
        String(value).includes("T") || String(value).includes(":");
      return date.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        ...(hasTime
          ? { hour: "2-digit", minute: "2-digit", second: "2-digit" }
          : {}),
      });
    }
  }
  return String(value);
}
