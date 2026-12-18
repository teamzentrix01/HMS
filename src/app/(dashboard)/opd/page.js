"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import {
  Stethoscope,
  Clock,
  Ticket,
  HeartPulse,
  User,
  ArrowRight,
  Flame,
  CheckCircle2,
  Search,
  X,
} from "lucide-react";
import { formatDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";

export default function DoctorOpdQueuePage() {
  const [encountersList, setEncountersList] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const fetchQueue = async () => {
    setIsLoading(true);
    try {
      const [res, hisRes] = await Promise.all([
        fetch("/api/appointments?date=" + new Date().toISOString().split("T")[0]),
        fetch("/api/opd/activities?report=his&group=clinical"),
      ]);
      const data = await res.json();
      const hisData = await hisRes.json();
      // Filter for active queue items
      const active = (data.appointments || []).filter(
        (a) => a.status === "WAITING" || a.status === "IN_CONSULTATION" || a.status === "SCHEDULED"
      );
      const hisQueue = (hisData.rows || []).map((row) => {
        const payload = row.payload || {};
        const value = (parts) => Object.entries(payload).find(([key, item]) => item != null && item !== "" && parts.some((part) => key.toLowerCase().includes(part)))?.[1];
        return {
          id: `his-${row.id}`,
          source: "HIS_SQLSERVER",
          status: "WAITING",
          tokenNumber: value(["opdno", "token"]),
          opdNumber: value(["ptopd_kid", "opdid"]) || row.source_key,
          patientName: row.resolved?.patientName || "Historical patient",
          patientUhid: value(["uhid", "regno", "ptmastid"]) || row.resolved?.patientId || "-",
          patientGender: value(["sex", "gender"]) || "-",
          appointmentTime: row.report_date ? new Date(row.report_date).toLocaleString("en-IN") : "-",
          departmentName: row.resolved?.departmentName || "Department not mapped",
          doctorName: row.resolved?.doctorName || "Doctor not mapped",
          chiefComplaint: value(["complaint", "diagnosis", "reason"]) || "-",
        };
      });
      setEncountersList([...active, ...hisQueue]);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchQueue();
    const interval = setInterval(fetchQueue, 15000); // 15s queue refresh
    return () => clearInterval(interval);
  }, []);

  const filteredEncounters = encountersList.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    const doc = (item.doctorName || "").toLowerCase();
    const pat = (item.patientName || "").toLowerCase();
    const uhid = (item.patientUhid || "").toLowerCase();
    const token = (item.tokenNumber || "").toLowerCase();
    const dept = (item.departmentName || "").toLowerCase();
    return doc.includes(q) || pat.includes(q) || uhid.includes(q) || token.includes(q) || dept.includes(q);
  });
  const visibleEncounters = filteredEncounters.slice((page - 1) * pageSize, page * pageSize);
  useEffect(() => setPage(1), [searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Doctor OPD Consultation Workstation & Live Queue
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Module 4 & 16: Active outpatient queue, intake triage, vitals verification and clinical workspace entry
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link className="inline-flex h-8 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 shadow-sm hover:bg-slate-50" href="/opd/masters">Masters</Link>
          <Link className="inline-flex h-8 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 shadow-sm hover:bg-slate-50" href="/opd/reports">Reports</Link>
          <Badge variant="teal" className="font-mono text-xs px-2.5 py-1">
            {encountersList.filter((e) => e.status === "WAITING").length} Patients In Waiting
          </Badge>
        </div>
      </div>

      {/* OPD Queue Doctor & Patient Search Bar */}
      <Card>
        <CardContent className="p-3">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:max-w-md">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by Doctor (e.g. Sharma), Patient UHID, or Token #..."
                className="w-full h-9 rounded-lg border border-slate-300 pl-9 pr-8 text-xs text-slate-900 placeholder-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-500 w-full sm:w-auto justify-between sm:justify-end">
              <span>Showing <strong>{filteredEncounters.length}</strong> of <strong>{encountersList.length}</strong> in queue</span>
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="text-xs text-teal-700 font-bold hover:underline cursor-pointer"
                >
                  Clear Search
                </button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Token #</TableHead>
                <TableHead>OPD Visit ID</TableHead>
                <TableHead>Patient & UHID</TableHead>
                <TableHead>Gender / Age</TableHead>
                <TableHead>Scheduled Slot</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Chief Complaint</TableHead>
                <TableHead>Queue State</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredEncounters.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="py-12 text-center text-xs text-slate-400">
                    {searchQuery ? `No queue records match "${searchQuery}".` : "No waiting OPD patients in queue right now."}
                  </TableCell>
                </TableRow>
              ) : (
                visibleEncounters.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      {item.tokenNumber ? (
                        <Badge variant="teal" className="font-mono text-xs font-bold py-1 px-2">
                          <Ticket className="w-3.5 h-3.5 mr-1 inline" /> {item.tokenNumber}
                        </Badge>
                      ) : (
                        <span className="text-xs text-slate-400 font-mono">Not Checked In</span>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-teal-800">
                      {item.opdNumber || (item.encounterId ? `ENC-${item.encounterId}` : "-")}
                    </TableCell>
                    <TableCell>
                      <div className="font-bold text-slate-900 text-sm">
                        {item.patientName}
                      </div>
                      <div className="text-[11px] font-mono text-teal-800">
                        {item.patientUhid}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-slate-700">
                      {item.patientGender}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-slate-800">
                      {item.appointmentTime}
                    </TableCell>
                    <TableCell className="text-xs text-slate-700">
                      {item.departmentName}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600 max-w-xs truncate">
                      {item.chiefComplaint || "-"}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          item.status === "IN_CONSULTATION"
                            ? "teal"
                            : item.status === "WAITING"
                            ? "warning"
                            : "default"
                        }
                      >
                        {item.status === "WAITING" ? "Waiting for Doctor" : item.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {item.encounterId ? (
                        <Link
                          href={`/opd/${item.encounterId}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs shadow-xs transition-colors"
                        >
                          <Stethoscope className="w-3.5 h-3.5" /> Start Consult →
                        </Link>
                      ) : (
                        <span className="text-xs text-slate-400">Awaiting Check-in</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          <Pagination page={page} pageSize={pageSize} total={filteredEncounters.length} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} />
        </CardContent>
      </Card>
    </div>
  );
}

