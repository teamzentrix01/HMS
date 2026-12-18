"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  BedDouble,
  UserPlus,
  ArrowRightLeft,
  FileText,
  Clock,
  Search,
  Filter,
  CheckCircle,
  AlertTriangle,
  RefreshCw,
  LogOut,
  User,
  HeartPulse,
  Pill,
  XCircle,
  Plus,
  Send,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";

export default function IpdManagementPage() {
  const searchParams = useSearchParams();
  const view = searchParams.get("view") || "dashboard";
  const selectedReport = searchParams.get("report");
  const selectedMaster = searchParams.get("master") || "overview";
  const [admissions, setAdmissions] = useState([]);
  const [wards, setWards] = useState([]);
  const [beds, setBeds] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedWard, setSelectedWard] = useState("ALL");
  const [selectedDoctor, setSelectedDoctor] = useState("ALL");
  const [activeTab, setActiveTab] = useState("all"); // all, admitted, discharged
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [detailTarget, setDetailTarget] = useState(null);
  const [billingBills, setBillingBills] = useState([]);
  const [billingForm, setBillingForm] = useState({
    description: "",
    quantity: "1",
    unitPrice: "0",
  });
  const [receiptForm, setReceiptForm] = useState({
    amount: "",
    paymentMode: "CASH",
    reference: "",
  });
  const [billingSaving, setBillingSaving] = useState(false);
  const [restoringHis, setRestoringHis] = useState(false);
  const [nursingForm, setNursingForm] = useState({
    shift: "DAY",
    nursingSummary: "",
    intakeOralMl: "",
    intakeIvMl: "",
    outputUrineMl: "",
    outputDrainMl: "",
    painScore: "",
    fallRiskScore: "",
    cannulaSite: "",
    sbarHandover: "",
  });
  const [nursingSaving, setNursingSaving] = useState(false);
  const [emarForm, setEmarForm] = useState({
    medicationName: "",
    dosage: "",
    route: "ORAL",
    scheduledTime: "",
    clinicalNotes: "",
  });
  const [emarSaving, setEmarSaving] = useState(false);
  const [reportRows, setReportRows] = useState([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportPage, setReportPage] = useState(1);
  const [reportPageSize, setReportPageSize] = useState(25);
  const [reportTotal, setReportTotal] = useState(0);
  const [reportFilters, setReportFilters] = useState({
    q: "",
    from: "",
    to: "",
  });
  const [ipdPackages, setIpdPackages] = useState([]);
  const [ipdServices, setIpdServices] = useState([]);
  const [packageServices, setPackageServices] = useState([]);
  const [postingRules, setPostingRules] = useState([]);
  const [packageForm, setPackageForm] = useState({
    name: "",
    code: "",
    description: "",
    basePrice: "0",
    durationDays: "1",
  });
  const [masterSaving, setMasterSaving] = useState(false);
  const [packageServiceForm, setPackageServiceForm] = useState({
    packageId: "",
    serviceId: "",
    quantity: "1",
    postingMode: "ON_ADMISSION",
  });
  const [ruleForm, setRuleForm] = useState({
    serviceId: "",
    eventType: "ON_ADMISSION",
    quantity: "1",
  });
  const [catalogServices, setCatalogServices] = useState([]);
  const [catalogTariffs, setCatalogTariffs] = useState([]);
  const [tariffForm, setTariffForm] = useState({
    name: "",
    code: "",
    category: "BED_CHARGE",
    basePrice: "0",
  });

  // Admission Modal State
  const [admitModalOpen, setAdmitModalOpen] = useState(false);
  const [admitForm, setAdmitForm] = useState({
    patientUhid: "",
    sourceOpdNumber: "",
    departmentId: "2", // Cardiology default
    admittingDoctorId: "",
    primaryConsultantId: "",
    wardId: "",
    bedId: "",
    admissionSource: "OPD_REFERRAL",
    provisionalDiagnosis: "",
    plannedProcedures: "",
    dietType: "NORMAL",
  });
  const [availableBeds, setAvailableBeds] = useState([]);

  // Transfer Modal State
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferTarget, setTransferTarget] = useState(null);
  const [transferType, setTransferType] = useState("BED_TRANSFER");
  const [toWardId, setToWardId] = useState("");
  const [toBedId, setToBedId] = useState("");
  const [toDoctorId, setToDoctorId] = useState("");
  const [transferReason, setTransferReason] = useState("");
  const [handoverNotes, setHandoverNotes] = useState("");

  // Discharge Modal State
  const [dischargeModalOpen, setDischargeModalOpen] = useState(false);
  const [dischargeTarget, setDischargeTarget] = useState(null);
  const [dischargeType, setDischargeType] = useState("ROUTINE");
  const [finalDiagnosis, setFinalDiagnosis] = useState("");
  const [hospitalCourse, setHospitalCourse] = useState("");
  const [conditionAtDischarge, setConditionAtDischarge] = useState("STABLE");
  const [followUpDate, setFollowUpDate] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchData();
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      setAdmitForm((prev) => ({
        ...prev,
        patientUhid: params.get("patientUhid") || prev.patientUhid,
        sourceOpdNumber: params.get("sourceOpdNumber") || prev.sourceOpdNumber,
      }));
      if (params.get("patientUhid") && params.get("sourceOpdNumber"))
        setAdmitModalOpen(true);
    }
  }, []);

  useEffect(() => {
    if (!detailTarget?.id || String(detailTarget.id).startsWith("his-")) {
      setBillingBills([]);
      return;
    }
    fetch(`/api/ipd/admissions?billingAdmissionId=${detailTarget.id}`)
      .then((response) => response.json())
      .then((data) => setBillingBills(data.bills || []))
      .catch(() => setBillingBills([]));
  }, [detailTarget]);

  const billingRequest = async (payload) => {
    setBillingSaving(true);
    try {
      const response = await fetch("/api/ipd/admissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Billing operation failed");
      const refreshed = await fetch(
        `/api/ipd/admissions?billingAdmissionId=${detailTarget.id}`,
      ).then((item) => item.json());
      setBillingBills(refreshed.bills || []);
      return data;
    } finally {
      setBillingSaving(false);
    }
  };

  const createBillingBill = async () => {
    try {
      await billingRequest({
        billingAction: "create-bill",
        admissionId: detailTarget.id,
        patientId: detailTarget.patientId,
      });
    } catch (error) {
      window.alert(error.message);
    }
  };

  const addBillingItem = async (event) => {
    event.preventDefault();
    const bill = billingBills[0];
    if (!bill) return;
    try {
      await billingRequest({
        billingAction: "add-item",
        billId: bill.id,
        ...billingForm,
      });
      setBillingForm({ description: "", quantity: "1", unitPrice: "0" });
    } catch (error) {
      window.alert(error.message);
    }
  };

  const collectReceipt = async (event) => {
    event.preventDefault();
    const bill = billingBills[0];
    if (!bill) return;
    try {
      await billingRequest({
        billingAction: "receipt",
        billId: bill.id,
        ...receiptForm,
      });
      setReceiptForm({ amount: "", paymentMode: "CASH", reference: "" });
    } catch (error) {
      window.alert(error.message);
    }
  };

  const restoreHisAdmission = async () => {
    if (!detailTarget?.id) return;
    setRestoringHis(true);
    try {
      const response = await fetch("/api/ipd/admissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "materialize-his",
          hisAdmissionId: detailTarget.id,
        }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "HIS admission could not be restored");
      await fetchData();
      setDetailTarget(data.admission);
      window.alert("HIS record is now available in the editable HMS workflow.");
    } catch (error) {
      window.alert(error.message);
    } finally {
      setRestoringHis(false);
    }
  };

  useEffect(() => {
    if (view !== "reports" || !selectedReport) {
      setReportRows([]);
      return;
    }
    let cancelled = false;
    setReportLoading(true);
    const reportQuery = new URLSearchParams({
      report: selectedReport,
      page: String(reportPage),
      pageSize: String(reportPageSize),
    });
    if (reportFilters.q) reportQuery.set("q", reportFilters.q);
    if (reportFilters.from) reportQuery.set("from", reportFilters.from);
    if (reportFilters.to) reportQuery.set("to", reportFilters.to);
    fetch(`/api/ipd/admissions?${reportQuery.toString()}`)
      .then((response) => response.json())
      .then((data) => {
        if (!cancelled) {
          setReportRows(data.rows || []);
          setReportTotal(data.pagination?.total || 0);
        }
      })
      .catch(() => {
        if (!cancelled) setReportRows([]);
      })
      .finally(() => {
        if (!cancelled) setReportLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [view, selectedReport, reportPage, reportPageSize, reportFilters]);

  useEffect(() => setReportPage(1), [selectedReport]);

  const exportReportCsv = () => {
    if (!selectedReportRows.length) return;
    const query = new URLSearchParams({ report: selectedReport, export: "1" });
    if (reportFilters.q) query.set("q", reportFilters.q);
    if (reportFilters.from) query.set("from", reportFilters.from);
    if (reportFilters.to) query.set("to", reportFilters.to);
    fetch(`/api/ipd/admissions?${query.toString()}`)
      .then((response) => response.json())
      .then((data) => {
        const rows = (data.rows || selectedReportRows).map(
          (row) => row.payload || row,
        );
        const keys = [...new Set(rows.flatMap((row) => Object.keys(row)))];
        const csv = [
          keys,
          ...rows.map((row) =>
            keys.map((key) => JSON.stringify(row[key] ?? "")),
          ),
        ]
          .map((row) => row.join(","))
          .join("\n");
        const link = document.createElement("a");
        link.href = URL.createObjectURL(
          new Blob([csv], { type: "text/csv;charset=utf-8" }),
        );
        link.download = `${selectedReport || "ipd-report"}.csv`;
        link.click();
        URL.revokeObjectURL(link.href);
      });
  };

  useEffect(() => {
    if (
      view !== "masters" ||
      !["packages", "posting-rules", "services"].includes(selectedMaster)
    )
      return;
    const master = selectedMaster === "packages" ? "packages" : "posting-rules";
    fetch(`/api/ipd/admissions?master=${master}`)
      .then((response) => response.json())
      .then((data) => {
        setIpdPackages(data.packages || []);
        setIpdServices(data.services || []);
        setPackageServices(data.packageServices || []);
        setPostingRules(data.rules || []);
      })
      .catch(() => undefined);
  }, [view, selectedMaster]);

  useEffect(() => {
    if (view !== "masters" || selectedMaster !== "tariffs") return;
    fetch("/api/admin/services-tariffs")
      .then((response) => response.json())
      .then((data) => {
        setCatalogServices(data.services || []);
        setCatalogTariffs(data.tariffs || []);
      })
      .catch(() => undefined);
  }, [view, selectedMaster]);

  const createPackage = async (event) => {
    event.preventDefault();
    setMasterSaving(true);
    try {
      const response = await fetch("/api/ipd/admissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          master: "packages",
          action: "create",
          ...packageForm,
        }),
      });
      if (!response.ok)
        throw new Error(
          (await response.json()).error || "Package could not be created",
        );
      setPackageForm({
        name: "",
        code: "",
        description: "",
        basePrice: "0",
        durationDays: "1",
      });
      const data = await fetch("/api/ipd/admissions?master=packages").then(
        (item) => item.json(),
      );
      setIpdPackages(data.packages || []);
      setIpdServices(data.services || []);
    } catch (error) {
      window.alert(error.message);
    } finally {
      setMasterSaving(false);
    }
  };

  const mutateMaster = async (payload) => {
    const response = await fetch("/api/ipd/admissions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Master update failed");
    const refreshed = await fetch("/api/ipd/admissions?master=packages").then(
      (item) => item.json(),
    );
    setIpdPackages(refreshed.packages || []);
    setIpdServices(refreshed.services || []);
    setPackageServices(refreshed.packageServices || []);
  };

  const addPackageService = async (event) => {
    event.preventDefault();
    try {
      await mutateMaster({
        master: "package-services",
        action: "create",
        ...packageServiceForm,
      });
      setPackageServiceForm({ ...packageServiceForm, serviceId: "" });
    } catch (error) {
      window.alert(error.message);
    }
  };
  const addPostingRule = async (event) => {
    event.preventDefault();
    try {
      await mutateMaster({
        master: "posting-rules",
        action: "create",
        ...ruleForm,
      });
      setRuleForm({ ...ruleForm, serviceId: "" });
    } catch (error) {
      window.alert(error.message);
    }
  };
  const deleteMaster = async (master, id) => {
    if (!window.confirm("Delete this HMS master record?")) return;
    try {
      await mutateMaster({ master, action: "delete", id });
    } catch (error) {
      window.alert(error.message);
    }
  };
  const createIpdTariff = async (event) => {
    event.preventDefault();
    setMasterSaving(true);
    try {
      const response = await fetch("/api/admin/services-tariffs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(tariffForm),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Tariff could not be created");
      setTariffForm({
        name: "",
        code: "",
        category: "BED_CHARGE",
        basePrice: "0",
      });
      const refreshed = await fetch("/api/admin/services-tariffs").then(
        (item) => item.json(),
      );
      setCatalogServices(refreshed.services || []);
      setCatalogTariffs(refreshed.tariffs || []);
    } catch (error) {
      window.alert(error.message);
    } finally {
      setMasterSaving(false);
    }
  };

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [admRes, wardRes, masterRes] = await Promise.all([
        fetch("/api/ipd/admissions?status=ALL"),
        fetch("/api/admin/wards-beds"),
        fetch("/api/opd/masters/legacy"),
      ]);

      const admData = await admRes.json();
      const wardData = await wardRes.json();
      const masterData = await masterRes.json();

      if (admData.success) setAdmissions(admData.admissions || []);
      if (wardData.wards) {
        setWards(wardData.wards || []);
        // Extract all beds
        const allBeds = (wardData.wards || []).flatMap((w) => w.beds || []);
        const resolvedBeds = allBeds.length ? allBeds : wardData.beds || [];
        setBeds(resolvedBeds);
      }
      const hisDoctors = (masterData.doctors || []).map((doctor) => ({
        id: doctor.legacyId ?? doctor.legacy_id ?? doctor.id,
        firstName: doctor.name || "Unnamed doctor",
        lastName: "",
        specialization:
          doctor.designation || doctor.qualification || "HIS doctor master",
        departmentName: doctor.departmentName || "",
      }));
      setDoctors(hisDoctors);
    } catch (err) {
      console.error("Failed to load IPD data:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const saveNursingNote = async (event) => {
    event.preventDefault();
    if (!detailTarget?.id || String(detailTarget.id).startsWith("his-")) {
      window.alert(
        "Imported HIS admissions are read-only. Select a local active admission.",
      );
      return;
    }
    setNursingSaving(true);
    try {
      const response = await fetch("/api/ipd/nursing-notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          admissionId: detailTarget.id,
          encounterId: detailTarget.encounterId,
          patientId: detailTarget.patientId,
          ...nursingForm,
          intakeOralMl: nursingForm.intakeOralMl || 0,
          intakeIvMl: nursingForm.intakeIvMl || 0,
          outputUrineMl: nursingForm.outputUrineMl || 0,
          outputDrainMl: nursingForm.outputDrainMl || 0,
          painScore: nursingForm.painScore || 0,
          fallRiskScore: nursingForm.fallRiskScore || 0,
        }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Nursing note could not be saved");
      setNursingForm({
        shift: "DAY",
        nursingSummary: "",
        intakeOralMl: "",
        intakeIvMl: "",
        outputUrineMl: "",
        outputDrainMl: "",
        painScore: "",
        fallRiskScore: "",
        cannulaSite: "",
        sbarHandover: "",
      });
      window.alert("Nursing note saved successfully.");
    } catch (error) {
      window.alert(error.message);
    } finally {
      setNursingSaving(false);
    }
  };

  const scheduleEmarDose = async (event) => {
    event.preventDefault();
    if (!detailTarget?.id || !emarForm.medicationName || !emarForm.dosage)
      return;
    setEmarSaving(true);
    try {
      const response = await fetch("/api/ipd/emar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_SCHEDULE",
          admissionId: detailTarget.id,
          encounterId: detailTarget.encounterId,
          patientId: detailTarget.patientId,
          ...emarForm,
        }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Medication schedule could not be saved");
      setEmarForm({
        medicationName: "",
        dosage: "",
        route: "ORAL",
        scheduledTime: "",
        clinicalNotes: "",
      });
      window.alert("eMAR dose scheduled successfully.");
    } catch (error) {
      window.alert(error.message);
    } finally {
      setEmarSaving(false);
    }
  };

  // Filter beds when ward changes in Admit modal
  const handleWardChange = (wId) => {
    setAdmitForm((prev) => ({ ...prev, wardId: wId, bedId: "" }));
    const wardObj = wards.find((w) => w.id === parseInt(wId));
    const avail = (wardObj?.beds || []).filter((b) => b.status === "AVAILABLE");
    setAvailableBeds(avail);
  };

  // Submit Admission
  const handleAdmitSubmit = async () => {
    if (
      !admitForm.patientUhid ||
      !admitForm.wardId ||
      !admitForm.bedId ||
      !admitForm.provisionalDiagnosis ||
      (admitForm.admissionSource === "OPD_REFERRAL" &&
        !admitForm.sourceOpdNumber)
    ) {
      alert(
        "Please fill UHID, originating OPD visit, Ward, Bed, and Diagnosis.",
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/ipd/admissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(admitForm),
      });
      const data = await res.json();
      if (data.success) {
        alert(
          `Inpatient Admitted Successfully!\nAdmission #: ${data.admissionNumber}\nAllocated Bed: ${data.bedNumber}`,
        );
        setAdmitModalOpen(false);
        fetchData();
      } else {
        alert(data.error || "Admission failed");
      }
    } catch (err) {
      alert("Error: " + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Transfer Modal
  const openTransferModal = (adm) => {
    setTransferTarget(adm);
    setTransferType("BED_TRANSFER");
    setToWardId(String(adm.wardId));
    setToBedId("");
    setToDoctorId(String(adm.primaryConsultantId));
    setTransferReason("");
    setHandoverNotes("");

    const wardObj = wards.find((w) => w.id === adm.wardId);
    setAvailableBeds(
      (wardObj?.beds || []).filter((b) => b.status === "AVAILABLE"),
    );
    setTransferModalOpen(true);
  };

  // Submit Transfer
  const handleTransferSubmit = async () => {
    if (!transferReason) {
      alert("Please provide a clinical reason for transfer.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/ipd/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          admissionId: transferTarget.id,
          transferType,
          toWardId: toWardId ? parseInt(toWardId) : null,
          toBedId: toBedId ? parseInt(toBedId) : null,
          toDoctorId: toDoctorId ? parseInt(toDoctorId) : null,
          reason: transferReason,
          handoverNotes,
        }),
      });
      const data = await res.json();
      if (data.success) {
        alert(
          "Transfer executed successfully! Bed occupancy and handover updated.",
        );
        setTransferModalOpen(false);
        fetchData();
      } else {
        alert(data.error || "Transfer failed");
      }
    } catch (err) {
      alert("Error: " + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Discharge Modal
  const openDischargeModal = (adm) => {
    setDischargeTarget(adm);
    setDischargeType("ROUTINE");
    setFinalDiagnosis(adm.provisionalDiagnosis);
    setHospitalCourse(
      "Patient admitted and treated as per standard protocol. Hemodynamically stable. Discharged on oral medications.",
    );
    setConditionAtDischarge("STABLE");
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    setFollowUpDate(nextWeek.toISOString().split("T")[0]);
    setDischargeModalOpen(true);
  };

  // Submit Discharge
  const handleDischargeSubmit = async () => {
    if (!finalDiagnosis || !hospitalCourse) {
      alert("Please complete Final Diagnosis and Hospital Course.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/ipd/discharge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          admissionId: dischargeTarget.id,
          dischargeType,
          finalDiagnosis,
          hospitalCourse,
          conditionAtDischarge,
          followUpDate,
        }),
      });
      const data = await res.json();
      if (data.success) {
        alert(data.message);
        setDischargeModalOpen(false);
        fetchData();
      } else {
        alert(data.error || "Discharge failed");
      }
    } catch (err) {
      alert("Error: " + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // The discharge desk is the work queue for patients who are still admitted.
  // Discharged history remains available through the admissions history tab;
  // filtering this desk to already-discharged rows made the desk appear empty
  // and prevented users from preparing the final bill/discharge workflow.
  const listTab = view === "discharge" ? "admitted" : activeTab;
  const filteredAdmissions = admissions.filter((adm) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      adm.patientName?.toLowerCase().includes(q) ||
      adm.patientUhid?.toLowerCase().includes(q) ||
      adm.admissionNumber?.toLowerCase().includes(q) ||
      adm.bedNumber?.toLowerCase().includes(q) ||
      adm.primaryConsultantName?.toLowerCase().includes(q) ||
      adm.admittingDoctorName?.toLowerCase().includes(q);

    const matchesWard =
      selectedWard === "ALL" || adm.wardId === parseInt(selectedWard);
    const matchesDoctor =
      selectedDoctor === "ALL" ||
      String(adm.primaryConsultantId) === String(selectedDoctor);

    if (listTab === "all") {
      return matchesSearch && matchesWard && matchesDoctor;
    }
    if (listTab === "admitted") {
      return (
        matchesSearch &&
        matchesWard &&
        matchesDoctor &&
        adm.status === "ADMITTED"
      );
    }
    return (
      matchesSearch && matchesWard && matchesDoctor && adm.status !== "ADMITTED"
    );
  });
  const visibleAdmissions = filteredAdmissions.slice(
    (page - 1) * pageSize,
    page * pageSize,
  );
  const unallocatedAdmissions = admissions.filter(
    (admission) => admission.status === "ADMITTED" && !admission.bedId,
  ).length;
  useEffect(
    () => setPage(1),
    [view, activeTab, searchTerm, selectedWard, selectedDoctor, pageSize],
  );

  const ipdReportMenus = [
    [
      "admission-register",
      "Admission register",
      "All IPD admissions with patient, consultant, ward and admission date",
      "h_addh",
    ],
    [
      "admission-details",
      "Admission details",
      "Admission diagnoses, consultant and supporting admission records",
      "h_addha / h_AddhDet",
    ],
    [
      "ward-census",
      "Ward & bed census",
      "Ward, bed, bed type, tariff and current bed state",
      "h_ward / h_bed",
    ],
    [
      "bed-allocation",
      "Bed allocation report",
      "Historical bed allocation and patient-bed linkage",
      "h_IPDBedAllocation",
    ],
    [
      "transfer-register",
      "Transfer register",
      "Patient case and consultant transfer transactions",
      "h_CaseTransfer",
    ],
    [
      "discharge-register",
      "Discharge register",
      "Discharge advice and discharge dates",
      "h_PtdischargeAdv",
    ],
    [
      "discharge-summary",
      "Discharge summaries",
      "Diagnosis, course, diet and discharge summary details",
      "h_PtDischargeData",
    ],
    [
      "discharge-reasons",
      "Discharge reason master",
      "Discharge reason and discharge type reference data",
      "h_dischargereason / h_DischargeType",
    ],
    [
      "ipd-billing",
      "IPD billing report",
      "IPD bill headers, services and billing totals",
      "h_TrmipdBill",
    ],
    [
      "ipd-receipts",
      "IPD receipts report",
      "IPD collection and receipt transactions",
      "h_ipdrecpt",
    ],
    [
      "ipd-tariffs",
      "IPD tariff report",
      "Imported IPD tariff and billing configuration",
      "h_tarif1",
    ],
    [
      "patient-file",
      "IPD patient file register",
      "Historical inpatient file and registration records",
      "h_IpdPtFileRec",
    ],
  ];
  const selectedReportMeta = ipdReportMenus.find(
    ([key]) => key === selectedReport,
  );
  const mappedReportRows =
    selectedReport === "discharge-register" ||
    selectedReport === "discharge-summary"
      ? admissions
          .filter((admission) => admission.status !== "ADMITTED")
          .slice(0, 50)
      : selectedReport === "admission-register" ||
          selectedReport === "admission-details"
        ? admissions.slice(0, 50)
        : selectedReport === "ward-census" ||
            selectedReport === "bed-allocation"
          ? beds.slice(0, 50)
          : [];
  const selectedReportRows = reportRows.length ? reportRows : mappedReportRows;

  const operationalView =
    view === "billing" ? (
      <div className="space-y-5">
        <div className="rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-white p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                IPD Billing Desk
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Select a local admission to create bills, add charges and
                collect receipts.
              </p>
            </div>
            <div className="rounded-xl bg-white px-4 py-3 text-right shadow-sm">
              <p className="text-xs text-slate-500">Active admissions</p>
              <p className="text-2xl font-black text-slate-900">
                {admissions.filter((item) => item.status === "ADMITTED").length}
              </p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <input
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search patient, UHID, admission or bed"
            className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
          />
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          {filteredAdmissions
            .filter((item) => item.status === "ADMITTED")
            .map((adm) => (
              <button
                type="button"
                key={adm.id}
                onClick={() => setDetailTarget(adm)}
                className="rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-amber-400 hover:bg-amber-50/30"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-slate-900">
                      {adm.patientName || "Unnamed patient"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {adm.patientUhid || "UHID unavailable"} ·{" "}
                      {adm.admissionNumber || "Admission"}
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700">
                    {adm.status}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <p className="text-slate-500">Ward</p>
                    <p className="font-semibold">{adm.wardName || "-"}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Bed</p>
                    <p className="font-semibold">{adm.bedNumber || "-"}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Consultant</p>
                    <p className="font-semibold truncate">
                      {adm.primaryConsultantName || "-"}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-xs font-semibold text-amber-700">
                  Open billing desk →
                </p>
              </button>
            ))}
        </div>
        {!filteredAdmissions.filter((item) => item.status === "ADMITTED")
          .length && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            No local active admissions found. HIS historical admissions are
            read-only for billing.
          </div>
        )}
      </div>
    ) : view === "masters" && selectedMaster === "tariffs" ? (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-base font-bold text-slate-900">
            Create IPD tariff
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Creates an HMS service with a standard tariff.
          </p>
          <form onSubmit={createIpdTariff} className="mt-4 space-y-3">
            <input
              required
              placeholder="Tariff/service name"
              value={tariffForm.name}
              onChange={(e) =>
                setTariffForm({ ...tariffForm, name: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Code"
              value={tariffForm.code}
              onChange={(e) =>
                setTariffForm({ ...tariffForm, code: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={tariffForm.category}
              onChange={(e) =>
                setTariffForm({ ...tariffForm, category: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option>BED_CHARGE</option>
              <option>NURSING</option>
              <option>PROCEDURE</option>
              <option>ROOM_RENT</option>
            </select>
            <input
              required
              type="number"
              min="0"
              value={tariffForm.basePrice}
              onChange={(e) =>
                setTariffForm({ ...tariffForm, basePrice: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="Base price"
            />
            <Button
              type="submit"
              disabled={masterSaving}
              className="w-full bg-teal-700 hover:bg-teal-800 text-white"
            >
              {masterSaving ? "Saving..." : "Create IPD tariff"}
            </Button>
          </form>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 lg:col-span-2">
          <h2 className="text-base font-bold text-slate-900">
            IPD tariff catalog
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {catalogServices.length} services · {catalogTariffs.length} tariff
            rows
          </p>
          <div className="mt-4 space-y-2">
            {catalogServices
              .filter((item) =>
                ["BED_CHARGE", "NURSING", "ROOM_RENT", "PROCEDURE"].includes(
                  item.category,
                ),
              )
              .map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-slate-200 p-3 flex items-center justify-between"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {item.name}{" "}
                      <span className="font-mono text-xs text-slate-500">
                        ({item.code})
                      </span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {item.category} · ₹{item.basePrice}
                    </p>
                  </div>
                  <Badge variant={item.isActive ? "success" : "secondary"}>
                    {item.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>
              ))}
          </div>
        </div>
      </div>
    ) : view === "masters" && selectedMaster === "packages" ? (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 lg:col-span-1">
          <h2 className="text-base font-bold text-slate-900">
            Create IPD package
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            HMS package master for bundled inpatient services.
          </p>
          <form onSubmit={createPackage} className="mt-4 space-y-3">
            <input
              required
              placeholder="Package name"
              value={packageForm.name}
              onChange={(e) =>
                setPackageForm({ ...packageForm, name: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Package code"
              value={packageForm.code}
              onChange={(e) =>
                setPackageForm({ ...packageForm, code: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              placeholder="Description"
              value={packageForm.description}
              onChange={(e) =>
                setPackageForm({ ...packageForm, description: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min="0"
                placeholder="Base price"
                value={packageForm.basePrice}
                onChange={(e) =>
                  setPackageForm({ ...packageForm, basePrice: e.target.value })
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                min="1"
                placeholder="Days"
                value={packageForm.durationDays}
                onChange={(e) =>
                  setPackageForm({
                    ...packageForm,
                    durationDays: e.target.value,
                  })
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <Button
              disabled={masterSaving}
              type="submit"
              className="w-full bg-teal-700 hover:bg-teal-800 text-white"
            >
              {masterSaving ? "Saving..." : "Create package"}
            </Button>
          </form>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                IPD packages
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {ipdPackages.length} package records
              </p>
            </div>
            <Link
              href="/ipd?view=masters"
              className="text-xs font-semibold text-teal-700"
            >
              Back to IPD masters
            </Link>
          </div>
          <div className="mt-4 space-y-2">
            {ipdPackages.length ? (
              ipdPackages.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-slate-200 p-3 flex items-center justify-between"
                >
                  <div>
                    <p className="font-semibold text-sm text-slate-900">
                      {item.name}{" "}
                      <span className="font-mono text-xs text-slate-500">
                        ({item.code})
                      </span>
                    </p>
                    <p className="text-xs text-slate-500">
                      ₹{item.basePrice} · {item.durationDays} days ·{" "}
                      {item.description || "No description"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={item.isActive ? "success" : "secondary"}>
                      {item.isActive ? "Active" : "Inactive"}
                    </Badge>
                    <button
                      type="button"
                      onClick={() => deleteMaster("packages", item.id)}
                      className="text-xs font-semibold text-red-600 hover:underline"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                No IPD packages created yet.
              </div>
            )}
          </div>
          <form
            onSubmit={addPackageService}
            className="mt-5 border-t border-slate-100 pt-4 grid grid-cols-1 sm:grid-cols-4 gap-2"
          >
            <select
              required
              value={packageServiceForm.packageId}
              onChange={(e) =>
                setPackageServiceForm({
                  ...packageServiceForm,
                  packageId: e.target.value,
                })
              }
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="">Package</option>
              {ipdPackages.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            <select
              required
              value={packageServiceForm.serviceId}
              onChange={(e) =>
                setPackageServiceForm({
                  ...packageServiceForm,
                  serviceId: e.target.value,
                })
              }
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="">Service</option>
              {ipdServices.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="1"
              value={packageServiceForm.quantity}
              onChange={(e) =>
                setPackageServiceForm({
                  ...packageServiceForm,
                  quantity: e.target.value,
                })
              }
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              placeholder="Quantity"
            />
            <Button
              type="submit"
              className="bg-teal-700 hover:bg-teal-800 text-white text-xs"
            >
              Add service
            </Button>
          </form>
          {packageServices.length > 0 && (
            <div className="mt-3 text-xs text-slate-500">
              {packageServices.length} package-service links configured.
            </div>
          )}
        </div>
      </div>
    ) : view === "masters" &&
      ["posting-rules", "services"].includes(selectedMaster) ? (
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              IPD services & auto-posting
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Service posting rules loaded from HMS. Configure service events
              after services are created.
            </p>
          </div>
          <Link
            href="/admin/services-tariffs"
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
          >
            Open service catalog
          </Link>
        </div>
        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-lg bg-teal-50 p-4">
            <p className="text-xs text-teal-700">Services</p>
            <p className="text-2xl font-black text-slate-900">
              {ipdServices.length}
            </p>
          </div>
          <div className="rounded-lg bg-indigo-50 p-4">
            <p className="text-xs text-indigo-700">Auto-posting rules</p>
            <p className="text-2xl font-black text-slate-900">
              {postingRules.length}
            </p>
          </div>
          <div className="rounded-lg bg-amber-50 p-4">
            <p className="text-xs text-amber-700">Status</p>
            <p className="text-sm font-bold text-slate-900 mt-2">
              HMS workflow ready
            </p>
          </div>
        </div>
        <form
          onSubmit={addPostingRule}
          className="mt-5 grid grid-cols-1 sm:grid-cols-4 gap-2 border-t border-slate-100 pt-4"
        >
          <select
            required
            value={ruleForm.serviceId}
            onChange={(e) =>
              setRuleForm({ ...ruleForm, serviceId: e.target.value })
            }
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
          >
            <option value="">Select service</option>
            {ipdServices.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <select
            value={ruleForm.eventType}
            onChange={(e) =>
              setRuleForm({ ...ruleForm, eventType: e.target.value })
            }
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
          >
            <option>ON_ADMISSION</option>
            <option>DAILY</option>
            <option>ON_TRANSFER</option>
            <option>ON_DISCHARGE</option>
          </select>
          <input
            type="number"
            min="1"
            value={ruleForm.quantity}
            onChange={(e) =>
              setRuleForm({ ...ruleForm, quantity: e.target.value })
            }
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            placeholder="Quantity"
          />
          <Button
            type="submit"
            className="bg-teal-700 hover:bg-teal-800 text-white text-xs"
          >
            Add rule
          </Button>
        </form>
        <div className="mt-5 space-y-2">
          {postingRules.length ? (
            postingRules.map((rule) => (
              <div
                key={rule.id}
                className="rounded-lg border border-slate-200 p-3 flex justify-between"
              >
                <span className="text-sm font-semibold">
                  {rule.serviceName || `Service ${rule.serviceId}`}
                </span>
                <span className="text-xs text-slate-500">
                  {rule.eventType} · Qty {rule.quantity}
                </span>
              </div>
            ))
          ) : (
            <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
              No auto-posting rules configured yet.
            </div>
          )}
        </div>
      </div>
    ) : view === "masters" ? (
      <div className="space-y-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-base font-bold text-slate-900">
            IPD master overview
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            HIS-backed inpatient masters used by admissions, bed management,
            billing and discharge workflows.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            [
              "wards",
              "Locations & wards",
              `${wards.length} imported wards`,
              "/admin/wards-beds",
            ],
            [
              "beds",
              "Beds & bed types",
              `${beds.length} imported beds`,
              "/admin/wards-beds",
            ],
            [
              "tariffs",
              "IPD tariffs",
              "Bed and inpatient billing tariff master",
              "/ipd?view=masters&master=tariffs",
            ],
            [
              "packages",
              "Packages",
              "IPD package and bundled service configuration",
              "/ipd?view=masters&master=packages",
            ],
            [
              "services",
              "IPD services & auto-posting",
              "Ward services, service orders and billing links",
              "/ipd?view=masters&master=services",
            ],
          ].map(([key, title, summary, href]) => (
            <Link
              key={key}
              href={href}
              className={`bg-white rounded-xl border p-5 hover:border-teal-300 hover:bg-teal-50/40 transition-colors ${selectedMaster === key ? "border-teal-400 bg-teal-50/40" : "border-slate-200"}`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">{title}</h3>
                <FileText className="w-4 h-4 text-teal-700" />
              </div>
              <p className="text-sm text-slate-600 mt-3">{summary}</p>
              <p className="text-xs font-semibold text-teal-700 mt-4">
                Open master →
              </p>
            </Link>
          ))}
        </div>
        <div className="rounded-xl border border-teal-100 bg-teal-50 p-4 text-sm text-teal-900">
          IPD master data is kept separate from OPD master navigation. Imported
          HIS values are shown read-only where the source does not support HMS
          editing.
        </div>
      </div>
    ) : view === "clinical" ? (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 lg:col-span-2">
          <h2 className="text-base font-bold text-slate-900">
            Nursing & eMAR workstation
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Clinical worklist for current inpatients. Imported HIS records
            remain read-only.
          </p>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-5">
            <div className="rounded-lg bg-teal-50 border border-teal-100 p-4">
              <p className="text-[11px] text-teal-700">Patients for rounds</p>
              <p className="text-2xl font-black text-slate-900">
                {admissions.filter((a) => a.status === "ADMITTED").length}
              </p>
            </div>
            <div className="rounded-lg bg-amber-50 border border-amber-100 p-4">
              <p className="text-[11px] text-amber-700">Vitals pending</p>
              <p className="text-2xl font-black text-slate-900">0</p>
            </div>
            <div className="rounded-lg bg-indigo-50 border border-indigo-100 p-4">
              <p className="text-[11px] text-indigo-700">Medication tasks</p>
              <p className="text-2xl font-black text-slate-900">0</p>
            </div>
          </div>
          <div className="mt-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900">
                Current inpatient rounds
              </h3>
              <Link
                href="/ipd?view=admissions"
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                View all patients →
              </Link>
            </div>
            {admissions.filter((a) => a.status === "ADMITTED").length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
                No active inpatient records are available.
              </div>
            ) : (
              <div className="space-y-2">
                {admissions
                  .filter((a) => a.status === "ADMITTED")
                  .slice(0, 10)
                  .map((adm) => (
                    <button
                      type="button"
                      key={adm.id}
                      onClick={() => setDetailTarget(adm)}
                      className="w-full text-left rounded-lg border border-slate-200 p-3 hover:border-teal-300 hover:bg-teal-50/40 transition-colors"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                        <span className="font-semibold text-sm text-slate-900">
                          {adm.patientName || "Unnamed patient"}
                        </span>
                        <span className="font-mono text-xs text-slate-500">
                          {adm.patientUhid || "UHID unavailable"}
                        </span>
                      </div>
                      <div className="mt-1 grid grid-cols-1 sm:grid-cols-3 gap-1 text-xs text-slate-500">
                        <span>
                          {adm.wardName || "Ward not mapped"} · Bed{" "}
                          {adm.bedNumber || "Not allocated"}
                        </span>
                        <span>
                          Consultant:{" "}
                          {adm.primaryConsultantName ||
                            adm.admittingDoctorName ||
                            "Not mapped"}
                        </span>
                        <span>
                          Diagnosis:{" "}
                          {adm.provisionalDiagnosis || "Not recorded"}
                        </span>
                      </div>
                    </button>
                  ))}
              </div>
            )}
            {detailTarget?.status === "ADMITTED" && (
              <form
                onSubmit={saveNursingNote}
                className="mt-5 rounded-xl border border-teal-100 bg-teal-50/40 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Record nursing round
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      {detailTarget.patientName} ·{" "}
                      {detailTarget.wardName || "Ward not mapped"} · Bed{" "}
                      {detailTarget.bedNumber || "-"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDetailTarget(null)}
                    className="text-xs text-slate-500 hover:text-slate-900"
                  >
                    Close
                  </button>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  <select
                    value={nursingForm.shift}
                    onChange={(event) =>
                      setNursingForm({
                        ...nursingForm,
                        shift: event.target.value,
                      })
                    }
                    className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
                  >
                    <option>DAY</option>
                    <option>EVENING</option>
                    <option>NIGHT</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    placeholder="Oral intake ml"
                    value={nursingForm.intakeOralMl}
                    onChange={(event) =>
                      setNursingForm({
                        ...nursingForm,
                        intakeOralMl: event.target.value,
                      })
                    }
                    className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Urine output ml"
                    value={nursingForm.outputUrineMl}
                    onChange={(event) =>
                      setNursingForm({
                        ...nursingForm,
                        outputUrineMl: event.target.value,
                      })
                    }
                    className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
                  />
                  <input
                    type="number"
                    min="0"
                    max="10"
                    placeholder="Pain score 0-10"
                    value={nursingForm.painScore}
                    onChange={(event) =>
                      setNursingForm({
                        ...nursingForm,
                        painScore: event.target.value,
                      })
                    }
                    className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
                  />
                </div>
                <textarea
                  required
                  placeholder="Nursing summary / observations"
                  value={nursingForm.nursingSummary}
                  onChange={(event) =>
                    setNursingForm({
                      ...nursingForm,
                      nursingSummary: event.target.value,
                    })
                  }
                  className="min-h-20 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <input
                    placeholder="Cannula / IV site"
                    value={nursingForm.cannulaSite}
                    onChange={(event) =>
                      setNursingForm({
                        ...nursingForm,
                        cannulaSite: event.target.value,
                      })
                    }
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <textarea
                    placeholder="SBAR handover"
                    value={nursingForm.sbarHandover}
                    onChange={(event) =>
                      setNursingForm({
                        ...nursingForm,
                        sbarHandover: event.target.value,
                      })
                    }
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={nursingSaving}
                  className="bg-teal-700 hover:bg-teal-800 text-white"
                >
                  {nursingSaving ? "Saving..." : "Save nursing note"}
                </Button>
                <div className="border-t border-teal-100 pt-3">
                  <h4 className="text-xs font-bold text-slate-900 mb-2">
                    Schedule eMAR dose
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                    <input
                      required
                      placeholder="Medication"
                      value={emarForm.medicationName}
                      onChange={(event) =>
                        setEmarForm({
                          ...emarForm,
                          medicationName: event.target.value,
                        })
                      }
                      className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
                    />
                    <input
                      required
                      placeholder="Dosage"
                      value={emarForm.dosage}
                      onChange={(event) =>
                        setEmarForm({ ...emarForm, dosage: event.target.value })
                      }
                      className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
                    />
                    <select
                      value={emarForm.route}
                      onChange={(event) =>
                        setEmarForm({ ...emarForm, route: event.target.value })
                      }
                      className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
                    >
                      <option>ORAL</option>
                      <option>IV</option>
                      <option>IM</option>
                      <option>SC</option>
                      <option>TOPICAL</option>
                    </select>
                    <input
                      type="datetime-local"
                      value={emarForm.scheduledTime}
                      onChange={(event) =>
                        setEmarForm({
                          ...emarForm,
                          scheduledTime: event.target.value,
                        })
                      }
                      className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
                    />
                  </div>
                  <Button
                    type="button"
                    disabled={emarSaving}
                    onClick={scheduleEmarDose}
                    className="mt-2 bg-indigo-700 hover:bg-indigo-800 text-white"
                  >
                    {emarSaving ? "Scheduling..." : "Schedule dose"}
                  </Button>
                </div>
              </form>
            )}
            <p className="mt-3 text-[11px] text-slate-500">
              Nursing notes and eMAR tasks are separate HMS workflows; HIS did
              not provide those clinical transaction rows in the imported
              source.
            </p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-base font-bold text-slate-900">Next actions</h2>
          <div className="mt-4 space-y-2">
            <Link
              href="/vitals"
              className="block rounded-lg border border-slate-200 p-3 text-sm font-semibold text-teal-700 hover:bg-teal-50"
            >
              Open vitals worklist →
            </Link>
            <Link
              href="/ipd?view=admissions"
              className="block rounded-lg border border-slate-200 p-3 text-sm font-semibold text-teal-700 hover:bg-teal-50"
            >
              Open active inpatient census →
            </Link>
          </div>
        </div>
      </div>
    ) : view === "transfers" ? (
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              IPD transfer desk
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Review active patients and move them between wards or consultants.
            </p>
          </div>
          <Badge variant="secondary">
            {admissions.filter((a) => a.status === "ADMITTED").length} active
          </Badge>
        </div>
        <div className="mt-5 rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          No historical transfer transactions were imported from HIS. Transfers
          can be initiated from an active inpatient record.
        </div>
        <Link
          href="/ipd?view=admissions"
          className="inline-block mt-4 text-sm font-semibold text-teal-700 hover:underline"
        >
          Open active inpatient census →
        </Link>
      </div>
    ) : view === "reports" ? (
      <div className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <p className="text-xs font-semibold text-slate-500">
              Admission records
            </p>
            <p className="text-3xl font-black text-slate-900 mt-2">
              {admissions.length}
            </p>
            <p className="text-xs text-slate-500 mt-2">
              Imported HIS admissions
            </p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <p className="text-xs font-semibold text-slate-500">
              Discharged records
            </p>
            <p className="text-3xl font-black text-slate-900 mt-2">
              {admissions.filter((a) => a.status !== "ADMITTED").length}
            </p>
            <p className="text-xs text-slate-500 mt-2">Discharge register</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <p className="text-xs font-semibold text-slate-500">Wards</p>
            <p className="text-3xl font-black text-slate-900 mt-2">
              {wards.length}
            </p>
            <p className="text-xs text-slate-500 mt-2">Imported ward master</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <p className="text-xs font-semibold text-slate-500">Beds</p>
            <p className="text-3xl font-black text-slate-900 mt-2">
              {beds.length}
            </p>
            <p className="text-xs text-slate-500 mt-2">Imported bed master</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-base font-bold text-slate-900">
            IPD report menu
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            All report areas imported from the HIS IPD source are listed here.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">
            {ipdReportMenus.map(([key, title, description, source]) => (
              <Link
                key={key}
                href={`/ipd?view=reports&report=${key}`}
                className={`rounded-xl border p-4 hover:border-teal-300 hover:bg-teal-50/40 transition-colors ${selectedReport === key ? "border-teal-400 bg-teal-50/40" : "border-slate-200"}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">{title}</h3>
                  <FileText className="w-4 h-4 text-teal-700 shrink-0" />
                </div>
                <p className="text-xs text-slate-500 mt-2 leading-5">
                  {description}
                </p>
                <p className="text-[11px] font-mono text-slate-400 mt-3">
                  HIS source: {source}
                </p>
                <p className="text-[11px] font-semibold text-teal-700 mt-3">
                  Open report →
                </p>
              </Link>
            ))}
          </div>
        </div>
        {selectedReportMeta && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-5xl w-full max-h-[88vh] overflow-y-auto">
              <div className="sticky top-0 bg-white p-5 border-b border-slate-100 flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {selectedReportMeta[1]}
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">
                    {selectedReportMeta[2]}
                  </p>
                  <p className="text-xs font-mono text-slate-400 mt-2">
                    HIS source: {selectedReportMeta[3]}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={exportReportCsv}
                    className="rounded-lg bg-teal-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-teal-800"
                  >
                    Export CSV
                  </button>
                  <Link
                    href="/ipd?view=reports"
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Close
                  </Link>
                </div>
              </div>
              <div className="p-5">
                <div className="mb-4 grid grid-cols-1 gap-2 md:grid-cols-3">
                  <input
                    value={reportFilters.q}
                    onChange={(event) => {
                      setReportFilters({
                        ...reportFilters,
                        q: event.target.value,
                      });
                      setReportPage(1);
                    }}
                    placeholder="Search report records"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="date"
                    value={reportFilters.from}
                    onChange={(event) => {
                      setReportFilters({
                        ...reportFilters,
                        from: event.target.value,
                      });
                      setReportPage(1);
                    }}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="date"
                    value={reportFilters.to}
                    onChange={(event) => {
                      setReportFilters({
                        ...reportFilters,
                        to: event.target.value,
                      });
                      setReportPage(1);
                    }}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                {reportLoading ? (
                  <div className="p-10 text-center text-sm text-slate-500">
                    Loading report details...
                  </div>
                ) : selectedReportRows.length > 0 ? (
                  <div>
                    <div className="space-y-3">
                      {selectedReportRows.slice(0, 50).map((row) => {
                        const payload = row.payload || row;
                        return (
                          <div
                            key={row.id}
                            className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                          >
                            <div className="flex items-center justify-between gap-3 mb-3">
                              <span className="text-xs font-mono text-teal-700">
                                {row.source_key ||
                                  row.patientUhid ||
                                  row.bedNumber ||
                                  "HIS record"}
                              </span>
                              <span className="text-xs text-slate-500">
                                {row.report_date
                                  ? new Date(row.report_date).toLocaleString(
                                      "en-IN",
                                    )
                                  : row.admissionDate
                                    ? new Date(
                                        row.admissionDate,
                                      ).toLocaleString("en-IN")
                                    : ""}
                              </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                              {Object.entries(payload)
                                .filter(
                                  ([, value]) => value !== null && value !== "",
                                )
                                .slice(0, 18)
                                .map(([label, value]) => (
                                  <div
                                    key={label}
                                    className="rounded-lg bg-white border border-slate-200 p-2.5"
                                  >
                                    <p className="text-[10px] uppercase tracking-wide text-slate-500">
                                      {label.replaceAll("_", " ")}
                                    </p>
                                    <p className="mt-1 text-sm font-semibold text-slate-800 break-words">
                                      {typeof value === "object"
                                        ? JSON.stringify(value)
                                        : String(value)}
                                    </p>
                                  </div>
                                ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                      <p className="text-xs text-slate-500">
                        Showing {(reportPage - 1) * reportPageSize + 1}–
                        {Math.min(
                          reportPage * reportPageSize,
                          reportTotal || selectedReportRows.length,
                        )}{" "}
                        of {reportTotal || selectedReportRows.length} records
                      </p>
                      <div className="flex items-center gap-2">
                        <select
                          value={reportPageSize}
                          onChange={(event) => {
                            setReportPageSize(Number(event.target.value));
                            setReportPage(1);
                          }}
                          className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                        >
                          {[10, 25, 50, 100].map((size) => (
                            <option key={size} value={size}>
                              {size} rows
                            </option>
                          ))}
                        </select>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={reportPage <= 1}
                          onClick={() =>
                            setReportPage((current) => current - 1)
                          }
                        >
                          Previous
                        </Button>
                        <span className="text-xs text-slate-500">
                          Page {reportPage} of{" "}
                          {Math.max(
                            1,
                            Math.ceil(
                              (reportTotal || selectedReportRows.length) /
                                reportPageSize,
                            ),
                          )}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={
                            reportPage >=
                            Math.max(
                              1,
                              Math.ceil(
                                (reportTotal || selectedReportRows.length) /
                                  reportPageSize,
                              ),
                            )
                          }
                          onClick={() =>
                            setReportPage((current) => current + 1)
                          }
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                    No rows found for this HIS report.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    ) : null;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-teal-100 rounded-lg text-teal-800">
              <BedDouble className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {view === "masters"
                  ? "IPD Masters"
                  : view === "discharge"
                    ? "IPD Discharge Desk"
                    : view === "clinical"
                      ? "Nursing & eMAR Workstation"
                      : view === "transfers"
                        ? "IPD Transfer Desk"
                        : view === "reports"
                          ? "IPD Reports"
                          : view === "billing"
                            ? "IPD Billing Desk"
                            : "Inpatient Department & Ward Management (IPD)"}
              </h1>
              <p className="text-xs text-slate-500">
                Admission Desk • Live Bed Census • Inpatient Rounds • eMAR •
                Transfers & Discharge Summaries
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            onClick={() => setAdmitModalOpen(true)}
            className="bg-teal-700 hover:bg-teal-800 text-white flex items-center gap-1.5 shadow-sm"
          >
            <UserPlus className="w-4 h-4" />
            Admit Inpatient
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchData}
            className="flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Ward Occupancy Snapshot */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium">
            Active Inpatients
          </span>
          <div className="text-2xl font-black text-slate-900 mt-1">
            {admissions.filter((a) => a.status === "ADMITTED").length}
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium">
            Beds Occupied
          </span>
          <div className="text-2xl font-black text-teal-700 mt-1">
            {beds.filter((b) => b.status === "OCCUPIED").length}
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium">
            Beds Available
          </span>
          <div className="text-2xl font-black text-emerald-600 mt-1">
            {beds.filter((b) => b.status === "AVAILABLE").length}
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium">
            Beds In Cleaning
          </span>
          <div className="text-2xl font-black text-amber-600 mt-1">
            {beds.filter((b) => b.status === "CLEANING").length}
          </div>
        </div>
      </div>

      {view === "dashboard" ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  IPD command overview
                </h2>
                <p className="text-xs text-slate-500">
                  Current census, admission flow and imported HIS history.
                </p>
              </div>
              <Link
                href="/ipd?view=admissions"
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                Open admissions & census →
              </Link>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="rounded-lg bg-teal-50 border border-teal-100 p-3">
                <p className="text-[11px] text-teal-700">All IPD records</p>
                <p className="text-xl font-black text-slate-900">
                  {admissions.length}
                </p>
              </div>
              <div className="rounded-lg bg-emerald-50 border border-emerald-100 p-3">
                <p className="text-[11px] text-emerald-700">Admitted</p>
                <p className="text-xl font-black text-slate-900">
                  {admissions.filter((a) => a.status === "ADMITTED").length}
                </p>
              </div>
              <div className="rounded-lg bg-amber-50 border border-amber-100 p-3">
                <p className="text-[11px] text-amber-700">Discharged</p>
                <p className="text-xl font-black text-slate-900">
                  {admissions.filter((a) => a.status !== "ADMITTED").length}
                </p>
              </div>
              <div className="rounded-lg bg-indigo-50 border border-indigo-100 p-3">
                <p className="text-[11px] text-indigo-700">Wards</p>
                <p className="text-xl font-black text-slate-900">
                  {wards.length}
                </p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="text-base font-bold text-slate-900">Bed board</h2>
            <p className="text-xs text-slate-500 mt-1">
              Imported and live bed availability.
            </p>
            <div className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span>Occupied</span>
                <strong className="text-teal-700">
                  {beds.filter((b) => b.status === "OCCUPIED").length}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Available</span>
                <strong className="text-emerald-700">
                  {beds.filter((b) => b.status === "AVAILABLE").length}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Cleaning / blocked</span>
                <strong className="text-amber-700">
                  {
                    beds.filter((b) =>
                      ["CLEANING", "BLOCKED"].includes(b.status),
                    ).length
                  }
                </strong>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2">
                <span>Admitted without bed</span>
                <strong className="text-rose-700">
                  {unallocatedAdmissions}
                </strong>
              </div>
            </div>
            <Link
              href="/ipd?view=wards"
              className="inline-block mt-4 text-xs font-semibold text-teal-700 hover:underline"
            >
              Open ward & bed board →
            </Link>
          </div>
        </div>
      ) : operationalView ? (
        operationalView
      ) : (
        <>
          {/* Tabs */}
          {view !== "discharge" && (
            <div className="flex items-center gap-2 border-b border-slate-200">
              <button
                onClick={() => setActiveTab("all")}
                className={`pb-3 px-4 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
                  activeTab === "all"
                    ? "border-teal-700 text-teal-800"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <FileText className="w-4 h-4" />
                All IPD History ({admissions.length})
              </button>
              <button
                onClick={() => setActiveTab("admitted")}
                className={`pb-3 px-4 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
                  activeTab === "admitted"
                    ? "border-teal-700 text-teal-800"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <BedDouble className="w-4 h-4" />
                Active Inpatients (
                {admissions.filter((a) => a.status === "ADMITTED").length})
              </button>
              <button
                onClick={() => setActiveTab("discharged")}
                className={`pb-3 px-4 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
                  activeTab === "discharged"
                    ? "border-teal-700 text-teal-800"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <LogOut className="w-4 h-4" />
                Discharged Patients (
                {admissions.filter((a) => a.status !== "ADMITTED").length})
              </button>
            </div>
          )}

          {/* Search & Filters */}
          <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-col md:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                placeholder="Search by Patient Name, UHID, Doctor/Consultant, IPD #, or Bed Number"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              <select
                value={selectedDoctor}
                onChange={(e) => setSelectedDoctor(e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
              >
                <option value="ALL">
                  All Attending Doctors ({doctors.length})
                </option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    Dr. {d.firstName} {d.lastName}
                  </option>
                ))}
              </select>

              <select
                value={selectedWard}
                onChange={(e) => setSelectedWard(e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
              >
                <option value="ALL">All Wards / ICUs</option>
                {wards.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Inpatients List */}
          {isLoading ? (
            <div className="p-12 text-center text-slate-400">
              Loading inpatient census...
            </div>
          ) : filteredAdmissions.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500">
              No inpatient records found matching criteria.
            </div>
          ) : (
            <div className="space-y-3">
              {visibleAdmissions.map((adm) => (
                <div
                  key={adm.id}
                  onClick={() => setDetailTarget(adm)}
                  className="bg-white rounded-xl border border-slate-200/90 shadow-xs p-5 hover:border-teal-300 transition-all cursor-pointer"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-200 flex flex-col items-center justify-center text-teal-800 font-bold shrink-0">
                        <span className="text-[10px] font-mono leading-none">
                          BED
                        </span>
                        <span className="text-base font-black leading-tight">
                          {adm.bedNumber}
                        </span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-base text-slate-900">
                            {adm.patientName}
                          </span>
                          <span className="font-mono text-xs px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md">
                            {adm.patientUhid}
                          </span>
                          <span className="font-mono text-xs px-2 py-0.5 bg-teal-50 text-teal-800 border border-teal-200 rounded-md">
                            {adm.admissionNumber}
                          </span>
                          {adm.sourceOpdNumber && (
                            <span className="font-mono text-xs px-2 py-0.5 bg-indigo-50 text-indigo-800 border border-indigo-200 rounded-md">
                              {adm.sourceOpdNumber}
                            </span>
                          )}
                          <Badge
                            variant={
                              adm.status === "ADMITTED"
                                ? "success"
                                : "secondary"
                            }
                          >
                            {adm.status}
                          </Badge>
                        </div>
                        <div className="text-xs text-slate-500 mt-1">
                          {adm.wardName} ({adm.wardCode}) • Attending:{" "}
                          <strong>
                            {adm.primaryConsultantName ||
                              adm.admittingDoctorName}
                          </strong>{" "}
                          ({adm.departmentName}) • Length of Stay:{" "}
                          <strong>{adm.daysOfStay} days</strong>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {!adm.sourceReadOnly ? (
                        <Link href={`/ipd/${adm.id}`}>
                          <Button
                            size="sm"
                            className="bg-teal-700 hover:bg-teal-800 text-white text-xs flex items-center gap-1.5"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Inpatient Workspace
                          </Button>
                        </Link>
                      ) : null}

                      {adm.status === "ADMITTED" && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={(event) => {
                              event.stopPropagation();
                              openTransferModal(adm);
                            }}
                            className="text-xs flex items-center gap-1"
                          >
                            <ArrowRightLeft className="w-3.5 h-3.5" />
                            Transfer
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={(event) => {
                              event.stopPropagation();
                              openDischargeModal(adm);
                            }}
                            className="text-xs text-red-600 border-red-200 hover:bg-red-50 flex items-center gap-1"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            Discharge
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Clinical Overview Bar */}
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                      <span className="text-slate-500 block mb-0.5">
                        Provisional Diagnosis:
                      </span>
                      <span className="font-semibold text-slate-800">
                        {adm.provisionalDiagnosis}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                      <span className="text-slate-500 block mb-0.5">
                        Planned Procedures / Management:
                      </span>
                      <span className="font-semibold text-slate-800">
                        {adm.plannedProcedures || "Standard Medical Management"}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between">
                      <div>
                        <span className="text-slate-500 block mb-0.5">
                          Diet Plan:
                        </span>
                        <span className="font-semibold text-teal-800">
                          {adm.dietType} DIET
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block mb-0.5">
                          Source:
                        </span>
                        <span className="font-mono text-slate-700">
                          {adm.admissionSource}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <Pagination
            page={page}
            pageSize={pageSize}
            total={filteredAdmissions.length}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </>
      )}

      {detailTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          onClick={() => setDetailTarget(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full max-h-[90vh] overflow-y-auto"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-lg text-slate-900">
                  IPD admission details
                </h3>
                <p className="text-xs text-slate-500">
                  Complete admission and bed context
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              {[
                ["Patient", detailTarget.patientName],
                ["UHID", detailTarget.patientUhid],
                ["Admission number", detailTarget.admissionNumber],
                ["Status", detailTarget.status],
                [
                  "Admission date",
                  detailTarget.admissionDate
                    ? new Date(detailTarget.admissionDate).toLocaleString(
                        "en-IN",
                      )
                    : "-",
                ],
                [
                  "Discharge date",
                  detailTarget.dischargeDate
                    ? new Date(detailTarget.dischargeDate).toLocaleString(
                        "en-IN",
                      )
                    : "-",
                ],
                [
                  "Consultant",
                  detailTarget.primaryConsultantName ||
                    detailTarget.admittingDoctorName ||
                    "-",
                ],
                ["Department", detailTarget.departmentName || "-"],
                ["Ward", detailTarget.wardName || "-"],
                ["Bed", detailTarget.bedNumber || "Not allocated"],
                ["Diagnosis", detailTarget.provisionalDiagnosis || "-"],
                ["Admission source", detailTarget.admissionSource || "-"],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3"
                >
                  <p className="text-[11px] uppercase tracking-wide text-slate-500">
                    {label}
                  </p>
                  <p className="mt-1 font-semibold text-slate-900 break-words">
                    {value || "-"}
                  </p>
                </div>
              ))}
            </div>
            <div className="mx-5 mb-5 rounded-xl border border-amber-200 bg-amber-50/40 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    IPD billing desk
                  </h4>
                  <p className="text-xs text-slate-500 mt-1">
                    HMS tariff calculation, bill lines and receipts
                  </p>
                </div>
                {!String(detailTarget.id).startsWith("his-") &&
                  !billingBills.length && (
                    <Button
                      type="button"
                      disabled={billingSaving}
                      onClick={createBillingBill}
                      className="bg-amber-600 hover:bg-amber-700 text-white text-xs"
                    >
                      Create bill
                    </Button>
                  )}
              </div>
              {String(detailTarget.id).startsWith("his-") ? (
                <div className="mt-3 flex flex-col gap-3 rounded-lg border border-indigo-100 bg-indigo-50/60 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-slate-600">
                    This HIS record is preserved as source history. Restore it
                    into HMS to enable billing, transfer, nursing, eMAR and
                    discharge actions.
                  </p>
                  <Button
                    type="button"
                    disabled={restoringHis}
                    onClick={restoreHisAdmission}
                    className="shrink-0 bg-indigo-700 hover:bg-indigo-800 text-white text-xs"
                  >
                    {restoringHis ? "Restoring..." : "Restore into HMS"}
                  </Button>
                </div>
              ) : billingBills.length ? (
                <div className="mt-4 space-y-3">
                  {billingBills.slice(0, 1).map((bill) => (
                    <div key={bill.id}>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                        <div>
                          <span className="text-slate-500">Bill</span>
                          <p className="font-semibold">{bill.billNumber}</p>
                        </div>
                        <div>
                          <span className="text-slate-500">Total</span>
                          <p className="font-semibold">₹{bill.total}</p>
                        </div>
                        <div>
                          <span className="text-slate-500">Paid</span>
                          <p className="font-semibold text-emerald-700">
                            ₹{bill.paid}
                          </p>
                        </div>
                        <div>
                          <span className="text-slate-500">Due</span>
                          <p className="font-semibold text-red-700">
                            ₹{bill.due}
                          </p>
                        </div>
                        <div>
                          <span className="text-slate-500">Status</span>
                          <p className="font-semibold">{bill.status}</p>
                        </div>
                      </div>
                      <div className="mt-3 space-y-1">
                        {(bill.items || []).map((item) => (
                          <div
                            key={item.id}
                            className="flex justify-between text-xs text-slate-600"
                          >
                            <span>
                              {item.description} × {item.quantity}
                            </span>
                            <span>₹{item.amount}</span>
                          </div>
                        ))}
                      </div>
                      {bill.status !== "PAID" && (
                        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                          <form
                            onSubmit={addBillingItem}
                            className="flex gap-2 flex-wrap"
                          >
                            <input
                              required
                              placeholder="Charge description"
                              value={billingForm.description}
                              onChange={(event) =>
                                setBillingForm({
                                  ...billingForm,
                                  description: event.target.value,
                                })
                              }
                              className="min-w-36 flex-1 rounded-lg border border-slate-300 px-2 py-2 text-xs"
                            />
                            <input
                              required
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="Qty"
                              value={billingForm.quantity}
                              onChange={(event) =>
                                setBillingForm({
                                  ...billingForm,
                                  quantity: event.target.value,
                                })
                              }
                              className="w-16 rounded-lg border border-slate-300 px-2 py-2 text-xs"
                            />
                            <input
                              required
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="Rate"
                              value={billingForm.unitPrice}
                              onChange={(event) =>
                                setBillingForm({
                                  ...billingForm,
                                  unitPrice: event.target.value,
                                })
                              }
                              className="w-20 rounded-lg border border-slate-300 px-2 py-2 text-xs"
                            />
                            <Button
                              type="submit"
                              disabled={billingSaving}
                              className="bg-teal-700 hover:bg-teal-800 text-white text-xs"
                            >
                              Add charge
                            </Button>
                          </form>
                          <form
                            onSubmit={collectReceipt}
                            className="flex gap-2 flex-wrap"
                          >
                            <input
                              required
                              type="number"
                              min="0.01"
                              step="0.01"
                              placeholder="Receipt amount"
                              value={receiptForm.amount}
                              onChange={(event) =>
                                setReceiptForm({
                                  ...receiptForm,
                                  amount: event.target.value,
                                })
                              }
                              className="w-28 rounded-lg border border-slate-300 px-2 py-2 text-xs"
                            />
                            <select
                              value={receiptForm.paymentMode}
                              onChange={(event) =>
                                setReceiptForm({
                                  ...receiptForm,
                                  paymentMode: event.target.value,
                                })
                              }
                              className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
                            >
                              <option>CASH</option>
                              <option>CARD</option>
                              <option>UPI</option>
                              <option>INSURANCE</option>
                            </select>
                            <Button
                              type="submit"
                              disabled={billingSaving}
                              className="bg-indigo-700 hover:bg-indigo-800 text-white text-xs"
                            >
                              Collect receipt
                            </Button>
                          </form>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-xs text-slate-500">
                  No HMS bill created for this admission.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ADMIT INPATIENT MODAL */}
      {admitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
            <div className="p-5 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-slate-900">
                  New Inpatient Admission Desk
                </h3>
                <p className="text-xs text-slate-500">
                  Lock bed allocation and initiate inpatient clinical file
                </p>
              </div>
              <button
                onClick={() => setAdmitModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Patient UHID *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. JGY-2026-00001"
                    value={admitForm.patientUhid}
                    onChange={(e) =>
                      setAdmitForm({
                        ...admitForm,
                        patientUhid: e.target.value,
                      })
                    }
                    className="w-full p-2.5 border border-slate-300 rounded-lg text-sm text-slate-900 font-semibold"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Admission Source
                  </label>
                  <select
                    value={admitForm.admissionSource}
                    onChange={(e) =>
                      setAdmitForm({
                        ...admitForm,
                        admissionSource: e.target.value,
                      })
                    }
                    className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    <option value="OPD_REFERRAL">
                      OPD Consultation Referral
                    </option>
                    <option value="EMERGENCY">
                      Emergency Department Transfer
                    </option>
                    <option value="DIRECT_PLANNED">
                      Direct Planned Admission
                    </option>
                    <option value="EXTERNAL_TRANSFER">
                      External Hospital Transfer
                    </option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Originating OPD Visit ID{" "}
                  {admitForm.admissionSource === "OPD_REFERRAL" ? "*" : ""}
                </label>
                <input
                  type="text"
                  placeholder="e.g. ENC-2026-00001"
                  value={admitForm.sourceOpdNumber}
                  onChange={(e) =>
                    setAdmitForm({
                      ...admitForm,
                      sourceOpdNumber: e.target.value,
                    })
                  }
                  className="w-full p-2.5 border border-slate-300 rounded-lg text-sm text-slate-900"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  This links the admission back to the patient’s OPD
                  consultation. The UHID remains permanent; a new IPD ID is
                  generated for this admission.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Select Inpatient Ward / ICU
                  </label>
                  <select
                    value={admitForm.wardId}
                    onChange={(e) => handleWardChange(e.target.value)}
                    className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-white font-semibold"
                  >
                    <option value="">-- Choose Ward --</option>
                    {wards.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Select Available Bed
                  </label>
                  <select
                    value={admitForm.bedId}
                    onChange={(e) =>
                      setAdmitForm({ ...admitForm, bedId: e.target.value })
                    }
                    className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-white font-semibold text-teal-800"
                    disabled={!admitForm.wardId}
                  >
                    <option value="">-- Choose Bed --</option>
                    {availableBeds.map((b) => (
                      <option key={b.id} value={b.id}>
                        Bed {b.bedNumber} ({b.type} • ₹{b.dailyCharge}/day)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Provisional Admission Diagnosis
                </label>
                <input
                  type="text"
                  placeholder="e.g. Acute Decompensated Heart Failure, Angina Pectoris..."
                  value={admitForm.provisionalDiagnosis}
                  onChange={(e) =>
                    setAdmitForm({
                      ...admitForm,
                      provisionalDiagnosis: e.target.value,
                    })
                  }
                  className="w-full p-2.5 border border-slate-300 rounded-lg text-sm text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Diet Prescription
                  </label>
                  <select
                    value={admitForm.dietType}
                    onChange={(e) =>
                      setAdmitForm({ ...admitForm, dietType: e.target.value })
                    }
                    className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    <option value="NORMAL">
                      Standard Normal Hospital Diet
                    </option>
                    <option value="DIABETIC">Diabetic Low Glycemic Diet</option>
                    <option value="RENAL">
                      Renal Low Potassium/Protein Diet
                    </option>
                    <option value="LIQUID">Clear Liquids Only</option>
                    <option value="NPO">
                      NPO (Nil Per Os - Fasting for Surgery)
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Planned Procedures
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Echocardiogram, Coronary Angiogram..."
                    value={admitForm.plannedProcedures}
                    onChange={(e) =>
                      setAdmitForm({
                        ...admitForm,
                        plannedProcedures: e.target.value,
                      })
                    }
                    className="w-full p-2.5 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setAdmitModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={handleAdmitSubmit}
                disabled={isSubmitting}
                className="bg-teal-700 hover:bg-teal-800 text-white"
              >
                {isSubmitting ? "Admitting..." : "Confirm Inpatient Admission"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* TRANSFER MODAL */}
      {transferModalOpen && transferTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-5 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-base text-slate-900">
                  Execute Clinical Transfer
                </h3>
                <p className="text-xs text-slate-500">
                  {transferTarget.patientName} ({transferTarget.patientUhid}) •
                  Current Bed: {transferTarget.bedNumber}
                </p>
              </div>
              <button
                onClick={() => setTransferModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Transfer Type
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTransferType("BED_TRANSFER")}
                    className={`p-2 rounded-lg border text-center font-semibold ${
                      transferType === "BED_TRANSFER"
                        ? "border-teal-600 bg-teal-50 text-teal-800"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    Bed / Ward Transfer
                  </button>
                  <button
                    type="button"
                    onClick={() => setTransferType("CONSULTANT_TRANSFER")}
                    className={`p-2 rounded-lg border text-center font-semibold ${
                      transferType === "CONSULTANT_TRANSFER"
                        ? "border-teal-600 bg-teal-50 text-teal-800"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    Consultant Handover
                  </button>
                </div>
              </div>

              {transferType === "BED_TRANSFER" && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Target Ward
                    </label>
                    <select
                      value={toWardId}
                      onChange={(e) => {
                        setToWardId(e.target.value);
                        const wardObj = wards.find(
                          (w) => w.id === parseInt(e.target.value),
                        );
                        setAvailableBeds(
                          (wardObj?.beds || []).filter(
                            (b) => b.status === "AVAILABLE",
                          ),
                        );
                      }}
                      className="w-full p-2 border border-slate-300 rounded bg-white"
                    >
                      {wards.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Target Bed
                    </label>
                    <select
                      value={toBedId}
                      onChange={(e) => setToBedId(e.target.value)}
                      className="w-full p-2 border border-slate-300 rounded bg-white font-bold text-teal-800"
                    >
                      <option value="">-- Select Bed --</option>
                      {availableBeds.map((b) => (
                        <option key={b.id} value={b.id}>
                          Bed {b.bedNumber} ({b.type})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {transferType === "CONSULTANT_TRANSFER" && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Receiving Consultant Doctor
                  </label>
                  <select
                    value={toDoctorId}
                    onChange={(e) => setToDoctorId(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded bg-white font-semibold"
                  >
                    {doctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        Dr. {d.firstName} {d.lastName} (
                        {d.departmentName || "Clinician"})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Clinical Justification & Reason
                </label>
                <input
                  type="text"
                  placeholder="e.g. Clinical step-down from ICU to General Ward, Hemodynamically stable"
                  value={transferReason}
                  onChange={(e) => setTransferReason(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Handover Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="SBAR Handover notes to receiving ward nursing..."
                  value={handoverNotes}
                  onChange={(e) => setHandoverNotes(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                variant="outline"
                onClick={() => setTransferModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={handleTransferSubmit}
                disabled={isSubmitting}
                className="bg-teal-700 hover:bg-teal-800 text-white"
              >
                {isSubmitting ? "Transferring..." : "Execute Transfer"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* DISCHARGE MODAL */}
      {dischargeModalOpen && dischargeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-5 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-base text-slate-900">
                  Inpatient Discharge Summary
                </h3>
                <p className="text-xs text-slate-500">
                  {dischargeTarget.patientName} ({dischargeTarget.patientUhid})
                  • Bed: {dischargeTarget.bedNumber}
                </p>
              </div>
              <button
                onClick={() => setDischargeModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Discharge Type
                  </label>
                  <select
                    value={dischargeType}
                    onChange={(e) => setDischargeType(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded bg-white"
                  >
                    <option value="ROUTINE">Routine Planned Discharge</option>
                    <option value="LAMA">
                      LAMA (Left Against Medical Advice)
                    </option>
                    <option value="TRANSFER">
                      Transfer Out to Higher Center
                    </option>
                    <option value="DECEASED">Deceased (Clinical Death)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Condition at Discharge
                  </label>
                  <select
                    value={conditionAtDischarge}
                    onChange={(e) => setConditionAtDischarge(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded bg-white font-semibold text-teal-800"
                  >
                    <option value="STABLE">
                      Stable & Hemodynamically Intact
                    </option>
                    <option value="IMPROVED">Clinically Improved</option>
                    <option value="CRITICAL">
                      Critical / Guarded Prognosis
                    </option>
                    <option value="EXPIRED">Expired</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Final Discharge Diagnosis
                </label>
                <input
                  type="text"
                  value={finalDiagnosis}
                  onChange={(e) => setFinalDiagnosis(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Hospital Course Summary
                </label>
                <textarea
                  rows={3}
                  value={hospitalCourse}
                  onChange={(e) => setHospitalCourse(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Follow-up Consultation Date
                </label>
                <input
                  type="date"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded font-mono"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                variant="outline"
                onClick={() => setDischargeModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={handleDischargeSubmit}
                disabled={isSubmitting}
                className="bg-red-700 hover:bg-red-800 text-white"
              >
                {isSubmitting ? "Discharging..." : "Sign Summary & Release Bed"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
