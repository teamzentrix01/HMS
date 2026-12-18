"use client";
import React, { useState, useEffect } from "react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/select";
import { Modal } from "@/components/ui/modal";
import {
  BedDouble,
  CheckCircle2,
  Sparkles,
  AlertCircle,
  Wrench,
  Shield,
  User,
  Plus,
  X,
} from "lucide-react";

export default function WardsAndBedsPage() {
  const [data, setData] = useState({ wards: [], beds: [] });
  const [isLoading, setIsLoading] = useState(true);
  const [selectedWard, setSelectedWard] = useState("ALL");
  const [selectedStatus, setSelectedStatus] = useState("ALL");
  const [activeBed, setActiveBed] = useState(null);
  const [newStatus, setNewStatus] = useState("");
  const [cleaningStaff, setCleaningStaff] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  const [masterModal, setMasterModal] = useState(null);
  const [masterForm, setMasterForm] = useState({
    name: "",
    code: "",
    type: "GENERAL",
    floor: "Ground Floor",
    wing: "",
    wardId: "",
    bedNumber: "",
    dailyCharge: "0",
  });
  const [isSavingMaster, setIsSavingMaster] = useState(false);

  const fetchBeds = async () => {
    try {
      const res = await fetch("/api/admin/wards-beds");
      const d = await res.json();
      setData(d);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchBeds();
  }, []);

  const handleUpdateBed = async (e) => {
    e.preventDefault();
    if (!activeBed || !newStatus) return;

    setIsUpdating(true);
    try {
      const res = await fetch("/api/admin/wards-beds", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bedId: activeBed.id,
          status: newStatus,
          cleaningAssignedTo: cleaningStaff,
        }),
      });
      if (res.ok) {
        setActiveBed(null);
        fetchBeds();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCreateMaster = async (event) => {
    event.preventDefault();
    setIsSavingMaster(true);
    try {
      const response = await fetch("/api/admin/wards-beds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: masterModal, ...masterForm }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error || "Could not create master record");
      setMasterModal(null);
      fetchBeds();
    } catch (error) {
      window.alert(error.message);
    } finally {
      setIsSavingMaster(false);
    }
  };

  const statusConfig = {
    AVAILABLE: {
      color: "border-emerald-300 bg-emerald-50/60 text-emerald-950",
      badge: "success",
      label: "Available",
      dot: "bg-emerald-500",
    },
    OCCUPIED: {
      color: "border-amber-300 bg-amber-50/60 text-amber-950",
      badge: "warning",
      label: "Occupied",
      dot: "bg-amber-500",
    },
    CLEANING: {
      color: "border-orange-300 bg-orange-50/60 text-orange-950",
      badge: "warning",
      label: "Terminal Cleaning",
      dot: "bg-orange-500 animate-pulse",
    },
    RESERVED: {
      color: "border-sky-300 bg-sky-50/60 text-sky-950",
      badge: "info",
      label: "Reserved",
      dot: "bg-sky-500",
    },
    MAINTENANCE: {
      color: "border-red-300 bg-red-50/60 text-red-950",
      badge: "danger",
      label: "Maintenance",
      dot: "bg-red-500",
    },
    ISOLATION: {
      color: "border-purple-300 bg-purple-50/60 text-purple-950",
      badge: "purple",
      label: "Isolation",
      dot: "bg-purple-500",
    },
  };

  // Filter beds
  const filteredBeds = data.beds.filter((b) => {
    if (selectedWard !== "ALL" && b.wardId !== parseInt(selectedWard, 10))
      return false;
    if (selectedStatus !== "ALL" && b.status !== selectedStatus) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Interactive Ward & Visual Bed Board
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Real-time inpatient occupancy, terminal sanitization pipeline and
            bed turnover workflow
          </p>
        </div>

        {/* Filters */}
        <div className="flex items-center justify-end gap-2 flex-wrap">
          <select
            value={selectedWard}
            onChange={(e) => setSelectedWard(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 font-medium"
          >
            <option value="ALL">All Hospital Wards</option>
            {data.wards.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 font-medium"
          >
            <option value="ALL">All Bed States</option>
            <option value="AVAILABLE">Available</option>
            <option value="OCCUPIED">Occupied</option>
            <option value="CLEANING">Terminal Cleaning</option>
            <option value="RESERVED">Reserved</option>
            <option value="MAINTENANCE">Maintenance</option>
          </select>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setMasterModal("ward")}
            className="flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Create ward
          </Button>
          <Button
            size="sm"
            onClick={() => setMasterModal("bed")}
            className="bg-teal-700 hover:bg-teal-800 text-white flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Create bed
          </Button>
        </div>
      </div>

      {masterModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form
            onSubmit={handleCreateMaster}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Create {masterModal === "ward" ? "ward" : "bed"}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  HMS master record. HIS-restored records remain read-only.
                </p>
              </div>
              <button type="button" onClick={() => setMasterModal(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            {masterModal === "ward" ? (
              <>
                <input
                  required
                  placeholder="Ward name"
                  value={masterForm.name}
                  onChange={(e) =>
                    setMasterForm({ ...masterForm, name: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  required
                  placeholder="Ward code"
                  value={masterForm.code}
                  onChange={(e) =>
                    setMasterForm({ ...masterForm, code: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={masterForm.type}
                    onChange={(e) =>
                      setMasterForm({ ...masterForm, type: e.target.value })
                    }
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option>GENERAL</option>
                    <option>SEMI_PRIVATE</option>
                    <option>PRIVATE</option>
                    <option>ICU</option>
                    <option>CCU</option>
                    <option>NICU</option>
                  </select>
                  <input
                    required
                    placeholder="Floor"
                    value={masterForm.floor}
                    onChange={(e) =>
                      setMasterForm({ ...masterForm, floor: e.target.value })
                    }
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <input
                  placeholder="Wing"
                  value={masterForm.wing}
                  onChange={(e) =>
                    setMasterForm({ ...masterForm, wing: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </>
            ) : (
              <>
                <select
                  required
                  value={masterForm.wardId}
                  onChange={(e) =>
                    setMasterForm({ ...masterForm, wardId: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Select local ward</option>
                  {data.wards
                    .filter((ward) => !ward.sourceReadOnly)
                    .map((ward) => (
                      <option key={ward.id} value={ward.id}>
                        {ward.name}
                      </option>
                    ))}
                </select>
                <input
                  required
                  placeholder="Bed number"
                  value={masterForm.bedNumber}
                  onChange={(e) =>
                    setMasterForm({ ...masterForm, bedNumber: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={masterForm.type}
                    onChange={(e) =>
                      setMasterForm({ ...masterForm, type: e.target.value })
                    }
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option>STANDARD</option>
                    <option>ICU</option>
                    <option>VENTILATOR</option>
                    <option>ISOLATION</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    placeholder="Daily charge"
                    value={masterForm.dailyCharge}
                    onChange={(e) =>
                      setMasterForm({
                        ...masterForm,
                        dailyCharge: e.target.value,
                      })
                    }
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </>
            )}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setMasterModal(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSavingMaster}
                className="bg-teal-700 hover:bg-teal-800 text-white"
              >
                {isSavingMaster ? "Saving..." : "Create master"}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Visual Bed Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5">
        {filteredBeds.map((bed) => {
          const cfg = statusConfig[bed.status] || statusConfig.AVAILABLE;
          return (
            <div
              key={bed.id}
              onClick={() => {
                setActiveBed(bed);
                setNewStatus(bed.status);
                setCleaningStaff(bed.cleaningAssignedTo || "");
              }}
              className={`p-4 rounded-xl border-2 transition-all cursor-pointer shadow-xs hover:shadow-md hover:scale-[1.01] flex flex-col justify-between ${cfg.color}`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-base tracking-tight text-slate-900 font-mono">
                    {bed.bedNumber}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
                    <Badge
                      variant={cfg.badge}
                      className="text-[10px] py-0 px-1.5"
                    >
                      {cfg.label}
                    </Badge>
                  </div>
                </div>

                <div className="text-[11px] text-slate-500 font-medium mt-1">
                  Type: {bed.type}
                  {bed.tariffName ? ` • ${bed.tariffName}` : ""} • ₹
                  {bed.dailyCharge || "0"}/day
                </div>
              </div>

              {/* Patient / Occupancy Information */}
              <div className="mt-4 pt-3 border-t border-slate-200/60">
                {bed.status === "OCCUPIED" ? (
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-slate-900 flex items-center gap-1">
                      <User className="w-3.5 h-3.5 text-amber-700" />
                      {bed.patientName || "Patient details unavailable"}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500">
                      UHID: {bed.patientUhid || "—"}
                    </div>
                  </div>
                ) : bed.status === "CLEANING" ? (
                  <div className="text-xs text-orange-900 font-medium flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-orange-600 animate-spin" />
                    <span>Sanitization in progress</span>
                  </div>
                ) : bed.status === "AVAILABLE" ? (
                  <div className="text-xs text-emerald-800 font-medium flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>
                      {bed.sourceReadOnly
                        ? "Available in HIS bed master"
                        : "Ready for Admission"}
                    </span>
                  </div>
                ) : (
                  <div className="text-xs text-slate-700 font-medium flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 text-slate-500" />
                    <span>{cfg.label} — not available for admission</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bed State Transition Modal */}
      <Modal
        isOpen={!!activeBed}
        onClose={() => setActiveBed(null)}
        title={`Bed Operations: ${activeBed?.bedNumber}`}
        description="Hospital Bed Turnover & Housekeeping Certification"
        maxWidth="max-w-md"
      >
        {activeBed?.sourceReadOnly ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
              <p className="font-semibold text-slate-900">
                HIS bed status:{" "}
                {statusConfig[activeBed.status]?.label || activeBed.status}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600">
                <span>
                  Ward: <strong>{activeBed.wardId || "-"}</strong>
                </span>
                <span>
                  Bed type: <strong>{activeBed.type || "-"}</strong>
                </span>
                <span>
                  Tariff:{" "}
                  <strong>{activeBed.tariffName || "Not configured"}</strong>
                </span>
                <span>
                  Daily charge:{" "}
                  <strong>
                    {activeBed.dailyCharge && Number(activeBed.dailyCharge) > 0
                      ? `₹${activeBed.dailyCharge}`
                      : "Not configured"}
                  </strong>
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                This bed is restored from HIS and is read-only here. Its state
                comes from the HIS bed master; HMS status actions are available
                only for beds created in HMS.
              </p>
            </div>
            <div className="flex justify-end border-t border-slate-100 pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveBed(null)}
              >
                Close
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleUpdateBed} className="space-y-4">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
              <div className="font-semibold text-slate-800">
                Current State: {activeBed?.status}
              </div>
              <div className="text-slate-500">
                Bed Daily Rate: ₹{activeBed?.dailyCharge} • Type:{" "}
                {activeBed?.type}
              </div>
            </div>

            <Select
              label="Transition Bed State"
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
            >
              <option value="AVAILABLE">
                Available (Sanitized & Inspected)
              </option>
              <option value="OCCUPIED">Occupied (Patient Admitted)</option>
              <option value="CLEANING">
                Terminal Cleaning (Housekeeping Active)
              </option>
              <option value="RESERVED">Reserved (Scheduled Admission)</option>
              <option value="MAINTENANCE">Maintenance / Out of Order</option>
              <option value="ISOLATION">Isolation Room Protocol</option>
            </Select>

            {newStatus === "CLEANING" && (
              <div className="p-3 bg-orange-50 rounded-lg border border-orange-200 text-xs text-orange-800 space-y-1">
                <strong>Terminal Disinfection Protocol:</strong>
                <p>
                  Housekeeping task will be automatically dispatched to ward
                  sanitation team.
                </p>
              </div>
            )}

            {newStatus === "AVAILABLE" && activeBed?.status === "CLEANING" && (
              <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200 text-xs text-emerald-800">
                <strong>Housekeeping Clearance:</strong>
                <p>
                  Certifying terminal disinfection and readiness for immediate
                  patient admission.
                </p>
              </div>
            )}

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActiveBed(null)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" isLoading={isUpdating}>
                Confirm Transition
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
