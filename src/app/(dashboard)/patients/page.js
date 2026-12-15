"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import {
  Users,
  UserPlus,
  Search,
  AlertTriangle,
  ShieldCheck,
  Calendar,
  FileText,
  Phone,
  ArrowRight,
  Plus,
  Trash2,
  Pencil,
  Eye,
} from "lucide-react";
import { formatDate } from "@/lib/utils";
import { ProfilePreviewModal } from "@/components/shared/profile-preview-modal";

export default function PatientsDirectoryPage() {
  const cleanName = (value) => value.replace(/[^A-Za-z .'-]/g, "");
  const cleanDigits = (value, max) => value.replace(/\D/g, "").slice(0, max);
  const [patientsList, setPatientsList] = useState([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, totalRecords: 0, totalPages: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [opdCategories, setOpdCategories] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);

  // Form State
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    dateOfBirth: "",
    gender: "MALE",
    bloodGroup: "",
    phone: "",
    email: "",
    nationalIdNumber: "",
    title: "Mr.", fatherHusbandName: "", motherName: "", anniversaryYear: "", anniversaryDate: "",
    religion: "", patientCategory: "GENERAL", proName: "", referredBy: "SELF", maritalStatus: "",
    department: "", consultantDoctor: "", houseNoStreet: "", areaColony: "", landmark: "",
    country: "INDIA", state: "Uttar Pradesh", pincode: "", phoneNumber: "", registrationCharges: "0",
    consultationCharges: "0", discountPercent: "0", discountAmount: "0", netAmount: "0", paidAmount: "0",
    balanceAmount: "0", patientType: "", complaint: "", remarks: "", tidNumber: "", paymentType: "CASH",
    redirectTo: "NONE", isNonOpd: false,
    address: "",
    city: "Noida",
    emergencyContactName: "",
    emergencyContactPhone: "",
    emergencyContactRelation: "Spouse",
    allergies: [{ allergen: "", severity: "MODERATE", reaction: "" }],
    conditions: [{ name: "", icdCode: "" }],
  });

  const fetchPatients = async (query = search, requestedPage = page, requestedLimit = pageSize) => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({ page: String(requestedPage), limit: String(requestedLimit) });
      if (query.trim()) params.set("q", query.trim());
      const url = `/api/patients?${params.toString()}`;
      const res = await fetch(url);
      const data = await res.json();
      setPatientsList(data.patients || []);
      setPagination(data.pagination || { page: requestedPage, limit: requestedLimit, totalRecords: 0, totalPages: 0 });
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPatients(search, page, pageSize);
    fetch("/api/opd/masters/legacy").then((res) => res.json()).then((data) => setOpdCategories((data.categories || []).map((item) => item.name))).catch(() => undefined);
  }, [page, pageSize]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (page !== 1) setPage(1);
      else fetchPatients(search, 1, pageSize);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchPatients(search, 1, pageSize);
  };

  // Real-time Duplicate Check when phone or name changes
  const checkDuplicates = async () => {
    if (!form.phone && (!form.firstName || !form.lastName)) return;
    try {
      const res = await fetch("/api/patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: form.firstName,
          lastName: form.lastName,
          phone: form.phone,
          dateOfBirth: form.dateOfBirth || "1990-01-01",
          gender: form.gender,
          nationalIdNumber: form.nationalIdNumber,
          checkDuplicatesOnly: true,
        }),
      });
      const data = await res.json();
      if (data.duplicates && data.duplicates.length > 0) {
        setDuplicateWarning(data.duplicates);
      } else {
        setDuplicateWarning(null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreatePatient = async (e, forceCreate = false) => {
    if (e) e.preventDefault();
    const fail = (field, message) => {
      setFormErrors({ [field]: message });
      return;
    };
    setFormErrors({});
    const nameFields = [
      ["First Name", form.firstName],
      ["Last Name", form.lastName],
      ["Father / Husband Name", form.fatherHusbandName],
      ["Mother Name", form.motherName],
    ];
    const invalidName = nameFields.find(([, value]) => value && !/^[A-Za-z][A-Za-z .'-]*$/.test(value.trim()));
    if (invalidName) {
      const field = { "First Name": "firstName", "Last Name": "lastName", "Father / Husband Name": "fatherHusbandName", "Mother Name": "motherName" }[invalidName[0]] || "form";
      return fail(field, `${invalidName[0]} can contain letters, spaces, apostrophe, dot, or hyphen only.`);
    }
    if (!/^[6-9]\d{9}$/.test(form.phone)) {
      return fail("phone", "Enter a valid 10-digit mobile number starting with 6, 7, 8, or 9.");
    }
    if (form.emergencyContactPhone && !/^[6-9]\d{9}$/.test(form.emergencyContactPhone)) {
      return fail("emergencyContactPhone", "Enter a valid 10-digit contact number starting with 6, 7, 8, or 9.");
    }
    if (form.phoneNumber && !/^[6-9]\d{9}$/.test(form.phoneNumber)) {
      return fail("phoneNumber", "Enter a valid 10-digit phone number starting with 6, 7, 8, or 9.");
    }
    if (form.nationalIdNumber && !/^\d{12}$/.test(form.nationalIdNumber)) {
      return fail("nationalIdNumber", "Aadhaar must contain exactly 12 digits.");
    }
    setIsSubmitting(true);
    try {
      const payload = {
        ...form,
        allergies: form.allergies.filter((a) => a.allergen.trim()),
        conditions: form.conditions.filter((c) => c.name.trim()),
        forceCreate,
      };

      const res = await fetch("/api/patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (res.status === 409 && data.duplicateWarning) {
        setDuplicateWarning(data.duplicates);
        setIsSubmitting(false);
        return;
      }

      if (!res.ok) {
        throw new Error(data.error || "Failed to register patient");
      }

      alert(`Patient successfully registered!\nAssigned UHID: ${data.patient.uhid}`);
      setIsModalOpen(false);
      setDuplicateWarning(null);
      setForm({
        firstName: "",
        lastName: "",
        dateOfBirth: "",
        gender: "MALE",
        bloodGroup: "B+",
        phone: "",
        email: "",
        nationalIdNumber: "",
        title: "Mr.", fatherHusbandName: "", motherName: "", anniversaryYear: "", anniversaryDate: "",
        religion: "", patientCategory: "GENERAL", proName: "", referredBy: "SELF", maritalStatus: "",
        department: "", consultantDoctor: "", houseNoStreet: "", areaColony: "", landmark: "",
        country: "INDIA", state: "Uttar Pradesh", pincode: "", phoneNumber: "", registrationCharges: "0",
        consultationCharges: "0", discountPercent: "0", discountAmount: "0", netAmount: "0", paidAmount: "0",
        balanceAmount: "0", patientType: "", complaint: "", remarks: "", tidNumber: "", paymentType: "CASH",
        redirectTo: "NONE", isNonOpd: false,
        address: "",
        city: "Noida",
        emergencyContactName: "",
        emergencyContactPhone: "",
        emergencyContactRelation: "Spouse",
        allergies: [{ allergen: "", severity: "MODERATE", reaction: "" }],
        conditions: [{ name: "", icdCode: "" }],
      });
      fetchPatients(search, page, pageSize);
    } catch (err) {
      const message = err.message === "Unauthorized"
        ? "Your session has expired. Please sign in again before registering a patient."
        : (err.message || "Unable to register patient. Please review the form and try again.");
      setFormErrors({ form: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const addAllergyRow = () => {
    setForm({
      ...form,
      allergies: [...form.allergies, { allergen: "", severity: "MODERATE", reaction: "" }],
    });
  };

  const removeAllergyRow = (idx) => {
    setForm({
      ...form,
      allergies: form.allergies.filter((_, i) => i !== idx),
    });
  };

  const addConditionRow = () => {
    setForm({
      ...form,
      conditions: [...form.conditions, { name: "", icdCode: "" }],
    });
  };

  const removeConditionRow = (idx) => {
    setForm({
      ...form,
      conditions: form.conditions.filter((_, i) => i !== idx),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Patients
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Module 2: One Patient → One Medical Identity (UHID) → Longitudinal Lifetime Electronic Health Record
          </p>
        </div>

        <Button size="sm" onClick={() => setIsModalOpen(true)} className="gap-1.5">
          <UserPlus className="w-4 h-4" /> Register Patient
        </Button>
      </div>

      {/* Search Header */}
      <Card>
        <CardContent className="p-4">
          <form onSubmit={handleSearchSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Input
                placeholder="Search by patient name, UHID, or mobile number"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Button type="submit" size="sm" className="gap-1.5">
              <Search className="w-4 h-4" /> Search MPI
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Patients Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>UHID</TableHead>
                <TableHead>Patient Name</TableHead>
                <TableHead>Gender / Age</TableHead>
                <TableHead>Blood Group</TableHead>
                <TableHead>Contact Phone</TableHead>
                <TableHead>Emergency Contact</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {patientsList.map((p) => {
                const birthYear = p.dateOfBirth ? new Date(p.dateOfBirth).getFullYear() : null;
                const age = birthYear ? new Date().getFullYear() - birthYear : "-";

                return (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono font-bold text-xs text-teal-800">
                      {p.uhid}
                    </TableCell>
                    <TableCell>
                      <div className="font-bold text-slate-900 text-sm">
                        {p.firstName} {p.lastName}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {p.city || "Noida"} • Reg: {formatDate(p.createdAt)}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-slate-700">
                      {p.gender} / {age} yrs
                    </TableCell>
                    <TableCell>
                      {p.bloodGroup ? (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200">
                          {p.bloodGroup}
                        </span>
                      ) : (
                        <span className="text-slate-400 text-xs">-</span>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-slate-700">
                      {p.phone}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {p.emergencyContactName ? (
                        <div>
                          <span className="font-medium">{p.emergencyContactName}</span>
                          <span className="text-slate-400 ml-1 font-mono">
                            ({p.emergencyContactRelation || "Kin"})
                          </span>
                        </div>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="success">Active</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button type="button" onClick={() => setSelectedPatient(p)} className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800">
                          <Eye className="h-3 w-3" /> View
                        </button>
                        <Link
                          href={`/patients/${p.id}`}
                          className="px-2.5 py-1 text-xs font-semibold text-teal-700 hover:text-teal-900 bg-teal-50 hover:bg-teal-100 rounded-md border border-teal-200 transition-colors"
                        >
                          View EHR →
                        </Link>
                        <Link
                          href={`/patients/${p.id}?edit=1`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 transition-colors hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800"
                        >
                          <Pencil className="h-3 w-3" /> Edit
                        </Link>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
              {!isLoading && patientsList.length === 0 && (
                <TableRow><TableCell colSpan={8} className="py-12 text-center text-sm text-slate-500">
                  {search ? "No patients match this search." : "No patients registered yet."}
                </TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
        <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>Showing {pagination.totalRecords ? ((pagination.page - 1) * pagination.limit) + 1 : 0}–{Math.min(pagination.page * pagination.limit, pagination.totalRecords)} of {pagination.totalRecords} patients</span>
          <div className="flex items-center gap-2">
            <label htmlFor="patient-page-size">Rows</label>
            <select id="patient-page-size" value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} className="h-8 rounded-md border border-slate-300 bg-white px-2">
              {[10, 25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
            </select>
            <button type="button" disabled={page <= 1} onClick={() => setPage(1)} className="rounded-md border border-slate-200 px-2 py-1 disabled:opacity-40">First</button>
            <button type="button" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} className="rounded-md border border-slate-200 px-2 py-1 disabled:opacity-40">Prev</button>
            <span className="min-w-16 text-center">{pagination.totalPages ? `${page} / ${pagination.totalPages}` : "0 / 0"}</span>
            <button type="button" disabled={!pagination.hasNextPage} onClick={() => setPage((value) => value + 1)} className="rounded-md border border-slate-200 px-2 py-1 disabled:opacity-40">Next</button>
            <button type="button" disabled={!pagination.totalPages || page >= pagination.totalPages} onClick={() => setPage(pagination.totalPages)} className="rounded-md border border-slate-200 px-2 py-1 disabled:opacity-40">Last</button>
          </div>
        </div>
      </Card>

      {/* Registration Modal with Duplicate Prevention */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="New Patient Registration & UHID Generation"
        description="Jigyasa Super Speciality Hospital Central Demographics Registry"
        maxWidth="max-w-3xl"
      >
        <form onSubmit={(e) => handleCreatePatient(e, false)} className="space-y-4">
          {Object.keys(formErrors).length > 0 && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800" role="alert">
              <div className="font-bold">
                {Object.keys(formErrors).some((key) => key !== "form")
                  ? `Please correct the highlighted field${Object.keys(formErrors).length > 2 ? "s" : ""}.`
                  : "Unable to continue"}
              </div>
              {formErrors.form && <div className="mt-0.5">{formErrors.form}</div>}
            </div>
          )}
          {/* Duplicate Detection Warning Banner */}
          {duplicateWarning && duplicateWarning.length > 0 && (
            <div className="p-3 bg-amber-50 border-2 border-amber-300 rounded-xl space-y-2 text-xs text-amber-950">
              <div className="flex items-center gap-2 font-bold text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>POTENTIAL DUPLICATE IDENTITY DETECTED</span>
              </div>
              <p>
                A patient with matching mobile number, name, or Aadhaar identity already exists in Jigyasa HMS.
                Hospital policy forbids creating duplicate patient records silently:
              </p>
              <div className="space-y-1 bg-white p-2.5 rounded-lg border border-amber-200">
                {duplicateWarning.map((d) => (
                  <div key={d.id} className="flex items-center justify-between text-xs font-medium">
                    <span>
                      {d.firstName} {d.lastName} (Phone: {d.phone})
                    </span>
                    <Link
                      href={`/patients/${d.id}`}
                      target="_blank"
                      className="font-mono text-teal-700 underline font-bold"
                    >
                      Use Existing: {d.uhid} ↗
                    </Link>
                  </div>
                ))}
              </div>
              <div className="pt-1 flex items-center justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setIsModalOpen(false)}
                >
                  Cancel Registration
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="warning"
                  onClick={() => handleCreatePatient(null, true)}
                >
                  Confirm Verified Separate Identity
                </Button>
              </div>
            </div>
          )}

          {/* Demographics Section */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              1. Basic Demographics
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              <Input
                label="First Name *"
                placeholder="e.g. Ramesh"
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: cleanName(e.target.value) })}
                pattern="[A-Za-z][A-Za-z .'-]*"
                error={formErrors.firstName}
                onBlur={checkDuplicates}
                required
              />
              <Input
                label="Last Name *"
                placeholder="e.g. Gupta"
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: cleanName(e.target.value) })}
                pattern="[A-Za-z][A-Za-z .'-]*"
                error={formErrors.lastName}
                onBlur={checkDuplicates}
                required
              />
              <Input
                label="Date of Birth *"
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                required
              />
              <Select
                label="Gender *"
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
              >
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </Select>
              <Select
                label="Blood Group"
                value={form.bloodGroup}
                onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
              >
                <option value="A+">A+</option>
                <option value="B+">B+</option>
                <option value="AB+">AB+</option>
                <option value="O+">O+</option>
                <option value="A-">A-</option>
                <option value="B-">B-</option>
                <option value="AB-">AB-</option>
                <option value="O-">O-</option>
              </Select>
              <Input
                label="Mobile Phone *"
                placeholder="10-digit mobile"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: cleanDigits(e.target.value, 10) })}
                onBlur={checkDuplicates}
                inputMode="numeric"
                maxLength={10}
                pattern="[6-9][0-9]{9}"
                error={formErrors.phone}
                required
              />
              <Input
                label="Email Address"
                type="email"
                placeholder="patient@example.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
              <Input
                label="National ID / Aadhaar Number"
                placeholder="12-digit Aadhaar / ID"
                value={form.nationalIdNumber}
                onChange={(e) => setForm({ ...form, nationalIdNumber: cleanDigits(e.target.value, 12) })}
                onBlur={checkDuplicates}
                inputMode="numeric"
                maxLength={12}
                pattern="[0-9]{12}"
                error={formErrors.nationalIdNumber}
              />
              <Input
                label="City / District"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
            </div>
            <Input
              label="Full Residential Address"
              placeholder="House, Street, Sector, Landmark"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>

          {/* Registration details from legacy registration desk */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">2. Registration & Personal Details</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <Select label="Name Prefix" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}>
                <option>Mr.</option><option>Mrs.</option><option>Ms.</option><option>Master</option><option>Baby</option>
              </Select>
              <Input label="Father / Husband Name" value={form.fatherHusbandName} onChange={(e) => setForm({ ...form, fatherHusbandName: cleanName(e.target.value) })} pattern="[A-Za-z][A-Za-z .'-]*" error={formErrors.fatherHusbandName} />
              <Input label="Mother Name" value={form.motherName} onChange={(e) => setForm({ ...form, motherName: cleanName(e.target.value) })} pattern="[A-Za-z][A-Za-z .'-]*" error={formErrors.motherName} />
              <Select label="Patient Category" value={form.patientCategory} onChange={(e) => setForm({ ...form, patientCategory: e.target.value })}>
                {(opdCategories.length ? opdCategories : ["GENERAL", "CGHS", "ECHS", "TPA", "PRIVATE"]).map((category) => <option key={category}>{category}</option>)}
              </Select>
              <Select label="Marital Status" value={form.maritalStatus} onChange={(e) => setForm({ ...form, maritalStatus: e.target.value, ...(e.target.value === "Married" ? {} : { anniversaryYear: "", anniversaryDate: "" }) })}>
                <option value="">--Select--</option><option>Single</option><option>Married</option><option>Widowed</option><option>Divorced</option>
              </Select>
              <Select label="Religion" value={form.religion} onChange={(e) => setForm({ ...form, religion: e.target.value })}>
                <option value="">--Select Religion--</option>
                <option value="HINDU">Hindu</option>
                <option value="MUSLIM">Muslim</option>
                <option value="CHRISTIAN">Christian</option>
                <option value="SIKH">Sikh</option>
                <option value="BUDDHIST">Buddhist</option>
                <option value="JAIN">Jain</option>
                <option value="PARSI">Parsi</option>
                <option value="OTHER">Other</option>
                <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
              </Select>
              <Input label="Anniversary Year" value={form.anniversaryYear} onChange={(e) => setForm({ ...form, anniversaryYear: e.target.value })} disabled={form.maritalStatus !== "Married"} placeholder={form.maritalStatus === "Married" ? "YYYY" : "Only for married patients"} />
              <Input label="Anniversary Date" type="date" value={form.anniversaryDate} onChange={(e) => setForm({ ...form, anniversaryDate: e.target.value })} disabled={form.maritalStatus !== "Married"} />
              <Input label="Aadhaar No." value={form.nationalIdNumber} onChange={(e) => setForm({ ...form, nationalIdNumber: cleanDigits(e.target.value, 12) })} inputMode="numeric" maxLength={12} pattern="[0-9]{12}" error={formErrors.nationalIdNumber} />
              <Input label="PRO Name" value={form.proName} onChange={(e) => setForm({ ...form, proName: cleanName(e.target.value) })} pattern="[A-Za-z][A-Za-z .'-]*" />
              <Select label="Referred By" value={form.referredBy} onChange={(e) => setForm({ ...form, referredBy: e.target.value })}>
                <option>SELF</option><option>DOCTOR</option><option>HOSPITAL</option><option>OTHER</option>
              </Select>
              <Input label="Ref. by Doctor" value={form.consultantDoctor} onChange={(e) => setForm({ ...form, consultantDoctor: e.target.value })} />
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-100">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">3. Address & Care Assignment</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <Input label="House No. / Street" value={form.houseNoStreet} onChange={(e) => setForm({ ...form, houseNoStreet: e.target.value })} />
              <Input label="Area / Colony" value={form.areaColony} onChange={(e) => setForm({ ...form, areaColony: e.target.value })} />
              <Input label="Landmark" value={form.landmark} onChange={(e) => setForm({ ...form, landmark: e.target.value })} />
              <Input label="Country" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
              <Input label="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
              <Input label="Pincode" value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} />
              <Input label="Phone No." value={form.phoneNumber} onChange={(e) => setForm({ ...form, phoneNumber: cleanDigits(e.target.value, 10) })} inputMode="numeric" maxLength={10} pattern="[6-9][0-9]{9}" error={formErrors.phoneNumber} />
              <Input label="Department" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
              <Input label="Consultant Dr." value={form.consultantDoctor} onChange={(e) => setForm({ ...form, consultantDoctor: e.target.value })} />
            </div>
          </div>

          {/* Emergency Contact */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              4. Emergency Contact & Next of Kin
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                label="Contact Name"
                placeholder="Relative / Guardian Name"
                value={form.emergencyContactName}
                onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })}
              />
              <Input
                label="Contact Phone"
                placeholder="Emergency phone number"
                value={form.emergencyContactPhone}
                onChange={(e) => setForm({ ...form, emergencyContactPhone: cleanDigits(e.target.value, 10) })}
                inputMode="numeric"
                maxLength={10}
                pattern="[6-9][0-9]{9}"
                error={formErrors.emergencyContactPhone}
              />
              <Select
                label="Relationship"
                value={form.emergencyContactRelation}
                onChange={(e) => setForm({ ...form, emergencyContactRelation: e.target.value })}
              >
                <option value="Spouse">Spouse</option>
                <option value="Parent">Parent</option>
                <option value="Child">Child</option>
                <option value="Sibling">Sibling</option>
                <option value="Friend / Colleague">Friend / Colleague</option>
              </Select>
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">5. Visit, Billing & Payment</h4>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input type="checkbox" checked={form.isNonOpd} onChange={(e) => setForm({ ...form, isNonOpd: e.target.checked })} /> Non-OPD
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <Input label="Patient Type" value={form.patientType} onChange={(e) => setForm({ ...form, patientType: e.target.value })} placeholder="New / Follow-up" />
              <Input label="Complaint" value={form.complaint} onChange={(e) => setForm({ ...form, complaint: e.target.value })} placeholder="Select complaint" />
              <Input label="Reg. Charges" type="number" value={form.registrationCharges} onChange={(e) => setForm({ ...form, registrationCharges: e.target.value })} />
              <Input label="Cons. Charges" type="number" value={form.consultationCharges} onChange={(e) => setForm({ ...form, consultationCharges: e.target.value })} />
              <Input label="Discount %" type="number" value={form.discountPercent} onChange={(e) => setForm({ ...form, discountPercent: e.target.value })} />
              <Input label="Discount Amount" type="number" value={form.discountAmount} onChange={(e) => setForm({ ...form, discountAmount: e.target.value })} />
              <Input label="Net Amount" type="number" value={form.netAmount} onChange={(e) => setForm({ ...form, netAmount: e.target.value })} />
              <Input label="Paid Amount" type="number" value={form.paidAmount} onChange={(e) => setForm({ ...form, paidAmount: e.target.value })} />
              <Input label="Balance Amount" type="number" value={form.balanceAmount} onChange={(e) => setForm({ ...form, balanceAmount: e.target.value })} />
              <Select label="Payment Type" value={form.paymentType} onChange={(e) => setForm({ ...form, paymentType: e.target.value })}>
                <option value="CASH">Cash</option><option value="CHEQUE_DD">Cheque / DD</option><option value="CREDIT_CARD">Credit Card</option><option value="DEBIT_CARD">Debit Card</option><option value="NEFT">NEFT</option><option value="OTHERS">Others</option>
              </Select>
              <Input label="TID No." value={form.tidNumber} onChange={(e) => setForm({ ...form, tidNumber: e.target.value })} />
              <Select label="Redirect To" value={form.redirectTo} onChange={(e) => setForm({ ...form, redirectTo: e.target.value })}>
                <option value="NONE">None</option><option value="RECEIPT">Receipt</option><option value="ADMISSION">Admission</option><option value="DAY_CARE">Day Care</option><option value="APPOINTMENT">Appointment</option><option value="CONSULTATION">Consultation</option><option value="PHARMACY_SALE">Pharmacy Sale</option>
              </Select>
            </div>
            <Input label="Remarks" value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} />
          </div>

          {/* Clinical Allergies */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                6. Clinical Drug / Food Allergies
              </h4>
              <button
                type="button"
                onClick={addAllergyRow}
                className="text-xs text-teal-700 hover:text-teal-900 font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Allergy
              </button>
            </div>
            {form.allergies.map((al, idx) => (
              <div key={idx} className="flex gap-2 items-center">
                <input
                  type="text"
                  placeholder="Allergen (e.g. Penicillin, Peanuts)"
                  value={al.allergen}
                  onChange={(e) => {
                    const copy = [...form.allergies];
                    copy[idx].allergen = e.target.value;
                    setForm({ ...form, allergies: copy });
                  }}
                  className="flex-1 rounded-lg border border-slate-300 p-2 text-xs"
                />
                <select
                  value={al.severity}
                  onChange={(e) => {
                    const copy = [...form.allergies];
                    copy[idx].severity = e.target.value;
                    setForm({ ...form, allergies: copy });
                  }}
                  className="w-36 rounded-lg border border-slate-300 p-2 text-xs"
                >
                  <option value="MILD">Mild</option>
                  <option value="MODERATE">Moderate</option>
                  <option value="SEVERE">Severe</option>
                  <option value="LIFE_THREATENING">Life Threatening</option>
                </select>
                <input
                  type="text"
                  placeholder="Reaction (e.g. Urticaria)"
                  value={al.reaction}
                  onChange={(e) => {
                    const copy = [...form.allergies];
                    copy[idx].reaction = e.target.value;
                    setForm({ ...form, allergies: copy });
                  }}
                  className="flex-1 rounded-lg border border-slate-300 p-2 text-xs"
                />
                {form.allergies.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeAllergyRow(idx)}
                    className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
            <Button variant="outline" size="sm" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={isSubmitting}>
              Generate UHID & Save Patient
            </Button>
          </div>
        </form>
      </Modal>
      <ProfilePreviewModal
        open={!!selectedPatient}
        onClose={() => setSelectedPatient(null)}
        title={selectedPatient ? `${selectedPatient.firstName} ${selectedPatient.lastName}` : ""}
        subtitle={selectedPatient?.uhid ? `UHID ${selectedPatient.uhid}` : "Patient profile"}
        initials={selectedPatient ? `${selectedPatient.firstName?.[0] || ""}${selectedPatient.lastName?.[0] || ""}` : ""}
        badge={{ label: selectedPatient?.status || "ACTIVE", variant: "success" }}
        fields={selectedPatient ? [
          { label: "Gender / age", value: `${selectedPatient.gender || "-"} / ${selectedPatient.dateOfBirth ? `${new Date().getFullYear() - new Date(selectedPatient.dateOfBirth).getFullYear()} yrs` : "-"}` },
          { label: "Blood group", value: selectedPatient.bloodGroup || "Not recorded" },
          { label: "Mobile", value: selectedPatient.phone },
          { label: "Email", value: selectedPatient.email },
          { label: "City", value: selectedPatient.city },
          { label: "Emergency contact", value: selectedPatient.emergencyContactName ? `${selectedPatient.emergencyContactName} (${selectedPatient.emergencyContactRelation || "Kin"})` : "Not recorded" },
        ] : []}
        actions={selectedPatient && <><Link href={`/patients/${selectedPatient.id}`} className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white">Open EHR</Link><Link href={`/patients/${selectedPatient.id}?edit=1`} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700">Edit patient</Link></>}
      />
    </div>
  );
}

